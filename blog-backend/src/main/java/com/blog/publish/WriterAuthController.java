package com.blog.publish;

import com.blog.dto.ApiResponse;
import com.blog.security.AdminTokenVerifier;
import com.blog.web.ClientIp;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

/**
 * Password login for the /write page. The password itself is set in the
 * browser with BLOG_ADMIN_TOKEN the first time; after that only the password
 * is needed. See {@link WriterAuthService}.
 */
@RestController
@RequestMapping("/api/admin/writer")
public class WriterAuthController {

    static final String SESSION_HEADER = "X-Writer-Session";

    private final WriterAuthService auth;

    @Value("${blog.admin-token:}")
    private String adminToken;

    public WriterAuthController(WriterAuthService auth) {
        this.auth = auth;
    }

    public record LoginRequest(String password) {
    }

    public record ResetRequest(String newPassword) {
    }

    public record ChangeRequest(String currentPassword, String newPassword) {
    }

    @GetMapping("/status")
    public ApiResponse<?> status(@RequestHeader(value = SESSION_HEADER, required = false) String session) {
        return ApiResponse.success(Map.of(
                "passwordSet", auth.passwordSet(),
                "signedIn", auth.validSession(session)));
    }

    @PostMapping("/login")
    public ApiResponse<?> login(@RequestBody(required = false) LoginRequest request, HttpServletRequest http) {
        return ApiResponse.success(auth.login(request == null ? null : request.password(), ClientIp.resolve(http)));
    }

    @PostMapping("/logout")
    public ApiResponse<?> logout(@RequestHeader(value = SESSION_HEADER, required = false) String session) {
        auth.logout(session);
        return ApiResponse.success(Map.of());
    }

    /** First-time setup, or recovery of a forgotten password, with the server's admin token. */
    @PostMapping("/password/reset")
    public ResponseEntity<ApiResponse<?>> reset(@RequestHeader(value = "X-Admin-Token", required = false) String token,
                                                @RequestBody(required = false) ResetRequest request,
                                                HttpServletRequest http) {
        AdminTokenVerifier.CheckResult check = AdminTokenVerifier.check(adminToken, token);
        if (check.status() == HttpStatus.SERVICE_UNAVAILABLE) {
            return ResponseEntity.status(check.status())
                    .body(ApiResponse.error(check.status().value(), check.message()));
        }
        return ResponseEntity.ok(ApiResponse.success(auth.resetWithAdminToken(
                check.ok(), request == null ? null : request.newPassword(), ClientIp.resolve(http))));
    }

    @PostMapping("/password")
    public ApiResponse<?> change(@RequestHeader(value = SESSION_HEADER, required = false) String session,
                                 @RequestBody(required = false) ChangeRequest request,
                                 HttpServletRequest http) {
        return ApiResponse.success(auth.change(session,
                request == null ? null : request.currentPassword(),
                request == null ? null : request.newPassword(),
                ClientIp.resolve(http)));
    }
}
