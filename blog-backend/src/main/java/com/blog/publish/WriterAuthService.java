package com.blog.publish;

import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.PBEKeySpec;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.AtomicMoveNotSupportedException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.nio.file.attribute.PosixFilePermissions;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.HashMap;
import java.util.HexFormat;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * The owner's password for the /write page.
 *
 * <p>The password is set in the browser: the first time (or to recover a
 * forgotten one) with the server's BLOG_ADMIN_TOKEN, later with the current
 * password. Only a salted PBKDF2 hash is stored, in the data volume.</p>
 *
 * <p>Logging in returns a random session token that lives in memory for
 * {@link #SESSION_TTL_SECONDS}. A restart or a password change ends every
 * session. Wrong passwords are limited per client address and, to slow a
 * distributed guess, across all clients. Wrong admin tokens have their own
 * per-address counter, so a password lockout never blocks recovery with the
 * admin token.</p>
 */
@Slf4j
@Service
public class WriterAuthService {

    static final int MIN_PASSWORD = 8;
    static final int MAX_PASSWORD = 200;
    static final long SESSION_TTL_SECONDS = 12 * 60 * 60;
    static final int MAX_SESSIONS = 20;
    static final long FAILURE_WINDOW_MS = 15 * 60 * 1000L;
    static final int MAX_FAILURES_PER_CLIENT = 5;
    static final int MAX_FAILURES_GLOBAL = 50;
    static final int MAX_TRACKED_CLIENTS = 10_000;

    private static final String ALGORITHM = "PBKDF2WithHmacSHA256";
    private static final int ITERATIONS = 210_000;
    private static final int KEY_BITS = 256;

    public record Session(String token, long expiresAt) {
    }

    record Stored(String algorithm, int iterations, String salt, String hash, String updatedAt) {
    }

    private final Path authFile;
    private final ObjectMapper json = new ObjectMapper();
    private final SecureRandom random = new SecureRandom();

    /** sha256(session token) -> expiry in epoch seconds, oldest first. */
    private final LinkedHashMap<String, Long> sessions = new LinkedHashMap<>();
    private final Map<String, FailureWindow> passwordFailures = new HashMap<>();
    private final Map<String, FailureWindow> tokenFailures = new HashMap<>();
    private FailureWindow globalFailures = new FailureWindow(0);

    private Stored stored;
    private boolean loaded;

    public WriterAuthService(
            @Value("${blog.writer.auth-path:${user.dir}/data/writer-auth.json}") String authPath) {
        this.authFile = Paths.get(authPath);
    }

    public synchronized boolean passwordSet() {
        return load() != null;
    }

    public synchronized Session login(String password, String clientIp) {
        long now = System.currentTimeMillis();
        checkNotLocked(passwordFailures, clientIp, now, true);
        Stored current = load();
        if (current == null) {
            throw new PublishException(HttpStatus.CONFLICT, "还没有设置写作密码");
        }
        if (!matches(current, password)) {
            recordFailure(passwordFailures, clientIp, now, true);
            throw new PublishException(HttpStatus.UNAUTHORIZED, "密码不对");
        }
        passwordFailures.remove(clientKey(clientIp));
        return newSession();
    }

    /** Sets or replaces the password once the caller has shown the admin token. */
    public synchronized Session resetWithAdminToken(boolean adminTokenOk, String newPassword, String clientIp) {
        long now = System.currentTimeMillis();
        checkNotLocked(tokenFailures, clientIp, now, false);
        if (!adminTokenOk) {
            recordFailure(tokenFailures, clientIp, now, false);
            throw new PublishException(HttpStatus.UNAUTHORIZED, "后台令牌不对");
        }
        save(newPassword);
        tokenFailures.remove(clientKey(clientIp));
        passwordFailures.remove(clientKey(clientIp));
        log.info("Writer password set with the admin token");
        return newSession();
    }

    public synchronized Session change(String session, String currentPassword, String newPassword, String clientIp) {
        long now = System.currentTimeMillis();
        if (!validSession(session)) {
            throw new PublishException(HttpStatus.UNAUTHORIZED, "登录已过期，请重新登录");
        }
        checkNotLocked(passwordFailures, clientIp, now, true);
        Stored current = load();
        if (current == null || !matches(current, currentPassword)) {
            recordFailure(passwordFailures, clientIp, now, true);
            throw new PublishException(HttpStatus.UNAUTHORIZED, "当前密码不对");
        }
        save(newPassword);
        log.info("Writer password changed");
        return newSession();
    }

    public synchronized boolean validSession(String token) {
        if (token == null || token.isBlank() || token.length() > 200) {
            return false;
        }
        purgeExpiredSessions();
        Long expiry = sessions.get(sha256Hex(token.trim()));
        return expiry != null && expiry > Instant.now().getEpochSecond();
    }

    public synchronized void logout(String token) {
        if (token != null && !token.isBlank()) {
            sessions.remove(sha256Hex(token.trim()));
        }
    }

    // ------------------------------------------------------------------

    private Session newSession() {
        purgeExpiredSessions();
        while (sessions.size() >= MAX_SESSIONS) {
            Iterator<String> oldest = sessions.keySet().iterator();
            oldest.next();
            oldest.remove();
        }
        byte[] bytes = new byte[32];
        random.nextBytes(bytes);
        String token = HexFormat.of().formatHex(bytes);
        long expiresAt = Instant.now().getEpochSecond() + SESSION_TTL_SECONDS;
        sessions.put(sha256Hex(token), expiresAt);
        return new Session(token, expiresAt * 1000);
    }

    private void purgeExpiredSessions() {
        long now = Instant.now().getEpochSecond();
        sessions.values().removeIf(expiry -> expiry <= now);
    }

    private void save(String newPassword) {
        validatePassword(newPassword);
        byte[] salt = new byte[16];
        random.nextBytes(salt);
        Stored next = new Stored(ALGORITHM, ITERATIONS,
                HexFormat.of().formatHex(salt),
                HexFormat.of().formatHex(hash(newPassword, salt, ITERATIONS)),
                Instant.now().toString());
        try {
            Path parent = authFile.toAbsolutePath().getParent();
            Files.createDirectories(parent);
            Path temp = Files.createTempFile(parent, ".writer-auth-", ".tmp");
            try {
                restrictPermissions(temp);
                Files.writeString(temp, json.writeValueAsString(next), StandardCharsets.UTF_8);
                try {
                    Files.move(temp, authFile, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
                } catch (AtomicMoveNotSupportedException e) {
                    Files.move(temp, authFile, StandardCopyOption.REPLACE_EXISTING);
                }
            } finally {
                Files.deleteIfExists(temp);
            }
        } catch (IOException e) {
            log.error("Failed to save writer password to {}", authFile, e);
            throw new PublishException(HttpStatus.INTERNAL_SERVER_ERROR, "保存密码失败");
        }
        stored = next;
        loaded = true;
        sessions.clear();
    }

    private Stored load() {
        if (loaded) {
            return stored;
        }
        if (Files.isRegularFile(authFile)) {
            try {
                Stored read = json.readValue(Files.readString(authFile, StandardCharsets.UTF_8), Stored.class);
                if (read.salt() == null || read.hash() == null || read.iterations() <= 0) {
                    throw new IOException("incomplete writer auth file");
                }
                stored = read;
            } catch (IOException e) {
                // Fail closed: an unreadable file must not look like "no password yet".
                log.error("Failed to read writer password from {}", authFile, e);
                throw new PublishException(HttpStatus.INTERNAL_SERVER_ERROR, "读取密码失败");
            }
        }
        loaded = true;
        return stored;
    }

    private static boolean matches(Stored stored, String password) {
        if (password == null || password.isEmpty() || password.length() > MAX_PASSWORD) {
            return false;
        }
        try {
            byte[] salt = HexFormat.of().parseHex(stored.salt());
            byte[] expected = HexFormat.of().parseHex(stored.hash());
            return MessageDigest.isEqual(expected, hash(password, salt, stored.iterations()));
        } catch (IllegalArgumentException e) {
            return false;
        }
    }

    private static void validatePassword(String password) {
        if (password == null || password.isBlank()) {
            throw new PublishException(HttpStatus.BAD_REQUEST, "请输入新密码");
        }
        if (password.length() < MIN_PASSWORD) {
            throw new PublishException(HttpStatus.BAD_REQUEST, "密码至少 " + MIN_PASSWORD + " 位");
        }
        if (password.length() > MAX_PASSWORD) {
            throw new PublishException(HttpStatus.BAD_REQUEST, "密码太长");
        }
    }

    private static byte[] hash(String password, byte[] salt, int iterations) {
        PBEKeySpec spec = new PBEKeySpec(password.toCharArray(), salt, iterations, KEY_BITS);
        try {
            return SecretKeyFactory.getInstance(ALGORITHM).generateSecret(spec).getEncoded();
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("密码哈希失败", e);
        } finally {
            spec.clearPassword();
        }
    }

    private static void restrictPermissions(Path file) {
        try {
            Files.setPosixFilePermissions(file, PosixFilePermissions.fromString("rw-------"));
        } catch (UnsupportedOperationException | IOException ignored) {
            // Not a POSIX file system; the data volume is private to the container anyway.
        }
    }

    // ------------------------------------------------------------------
    // Failed-attempt limits
    // ------------------------------------------------------------------

    private void checkNotLocked(Map<String, FailureWindow> failures, String clientIp, long now,
                                boolean includeGlobal) {
        FailureWindow client = failures.get(clientKey(clientIp));
        if (client != null && client.active(now) && client.count >= MAX_FAILURES_PER_CLIENT) {
            throw tooMany(client, now);
        }
        if (includeGlobal && globalFailures.active(now) && globalFailures.count >= MAX_FAILURES_GLOBAL) {
            throw tooMany(globalFailures, now);
        }
    }

    private void recordFailure(Map<String, FailureWindow> failures, String clientIp, long now,
                               boolean countGlobal) {
        if (failures.size() >= MAX_TRACKED_CLIENTS) {
            failures.values().removeIf(window -> !window.active(now));
            if (failures.size() >= MAX_TRACKED_CLIENTS) {
                failures.clear();
            }
        }
        failures.compute(clientKey(clientIp), (key, window) ->
                window == null || !window.active(now) ? new FailureWindow(now) : window).count++;
        if (countGlobal) {
            if (!globalFailures.active(now)) {
                globalFailures = new FailureWindow(now);
            }
            globalFailures.count++;
        }
    }

    private static PublishException tooMany(FailureWindow window, long now) {
        long minutes = Math.max(1, (window.start + FAILURE_WINDOW_MS - now + 59_999) / 60_000);
        return new PublishException(HttpStatus.TOO_MANY_REQUESTS, "试错次数太多，请 " + minutes + " 分钟后再试");
    }

    private static String clientKey(String clientIp) {
        return clientIp == null || clientIp.isBlank() ? "unknown" : clientIp;
    }

    private static String sha256Hex(String value) {
        try {
            return HexFormat.of().formatHex(
                    MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 unavailable", e);
        }
    }

    private static final class FailureWindow {
        private final long start;
        private int count;

        private FailureWindow(long start) {
            this.start = start;
        }

        private boolean active(long now) {
            return now - start < FAILURE_WINDOW_MS;
        }
    }
}
