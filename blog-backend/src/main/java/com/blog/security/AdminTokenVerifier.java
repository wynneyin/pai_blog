package com.blog.security;

import org.springframework.http.HttpStatus;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public final class AdminTokenVerifier {

    private static final Pattern PRE_BLOCK =
            Pattern.compile("(?is)<pre\\b[^>]*>.*?</pre>");
    private static final Pattern PAIRED_DANGEROUS_TAGS =
            Pattern.compile("(?is)<(script|iframe|object|embed|form|style|svg|math|applet|base|meta|link)\\b[^>]*>.*?</\\1>");
    private static final Pattern SINGLE_DANGEROUS_TAGS =
            Pattern.compile("(?is)</?(script|iframe|object|embed|form|style|svg|math|applet|base|meta|link)\\b[^>]*>");
    private static final Pattern INLINE_EVENT_ATTRS =
            Pattern.compile("(?i)\\s+on[a-z0-9_-]+\\s*=\\s*(?:\"[^\"]*\"|'[^']*'|[^\\s>]+)");
    private static final Pattern QUOTED_DANGEROUS_URI =
            Pattern.compile("(?is)(\\b(?:href|src|xlink:href|action|formaction)\\s*=\\s*)([\"'])\\s*(?:javascript:|vbscript:|data:(?!image/(?:png|jpeg|gif|webp);base64,)).*?\\2");
    private static final Pattern UNQUOTED_DANGEROUS_URI =
            Pattern.compile("(?i)(\\b(?:href|src|xlink:href|action|formaction)\\s*=\\s*)(?:javascript:|vbscript:|data:)[^\\s>]*");

    private AdminTokenVerifier() {
    }

    public record CheckResult(boolean ok, HttpStatus status, String message) {
    }

    public static CheckResult check(String configuredToken, String presentedToken) {
        if (configuredToken == null || configuredToken.isBlank()) {
            return new CheckResult(false, HttpStatus.SERVICE_UNAVAILABLE, "后台管理令牌未配置");
        }
        if (presentedToken == null || presentedToken.isBlank()) {
            return new CheckResult(false, HttpStatus.UNAUTHORIZED, "Invalid admin token");
        }
        byte[] expected = sha256(configuredToken.trim());
        byte[] actual = sha256(presentedToken.trim());
        if (!MessageDigest.isEqual(expected, actual)) {
            return new CheckResult(false, HttpStatus.UNAUTHORIZED, "Invalid admin token");
        }
        return new CheckResult(true, HttpStatus.OK, null);
    }

    private static byte[] sha256(String value) {
        try {
            return MessageDigest.getInstance("SHA-256")
                    .digest(value.getBytes(StandardCharsets.UTF_8));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 unavailable", e);
        }
    }

    public static String sanitizeHtml(String html) {
        if (html == null || html.isEmpty()) {
            return "";
        }

        List<String> preservedPre = new ArrayList<>();
        Matcher preMatcher = PRE_BLOCK.matcher(html);
        StringBuilder protectedBuf = new StringBuilder();
        while (preMatcher.find()) {
            String placeholder = "\u0000CODEBLOCK_" + preservedPre.size() + "\u0000";
            preservedPre.add(preMatcher.group());
            preMatcher.appendReplacement(protectedBuf, Matcher.quoteReplacement(placeholder));
        }
        preMatcher.appendTail(protectedBuf);

        String safe = protectedBuf.toString();
        safe = PAIRED_DANGEROUS_TAGS.matcher(safe).replaceAll("");
        safe = SINGLE_DANGEROUS_TAGS.matcher(safe).replaceAll("");
        safe = INLINE_EVENT_ATTRS.matcher(safe).replaceAll("");
        safe = QUOTED_DANGEROUS_URI.matcher(safe).replaceAll("$1$2#$2");
        safe = UNQUOTED_DANGEROUS_URI.matcher(safe).replaceAll("$1\"#\"");

        for (int i = 0; i < preservedPre.size(); i++) {
            safe = safe.replace("\u0000CODEBLOCK_" + i + "\u0000", preservedPre.get(i));
        }
        return safe;
    }
}
