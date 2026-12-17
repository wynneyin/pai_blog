package com.blog.publish;

import com.blog.dto.ApiResponse;
import com.blog.security.AdminTokenVerifier;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import java.util.Map;
import java.util.function.Supplier;

/**
 * Write, edit and delete articles from the browser. Every endpoint needs either
 * a password login session (X-Writer-Session, see {@link WriterAuthController})
 * or the site owner's X-Admin-Token (BLOG_ADMIN_TOKEN).
 */
@RestController
@RequestMapping("/api/admin/articles")
public class ArticleAdminController {

    private final WebArticleService webArticles;
    private final WriterAuthService writerAuth;

    @Value("${blog.admin-token:}")
    private String adminToken;

    public ArticleAdminController(WebArticleService webArticles, WriterAuthService writerAuth) {
        this.webArticles = webArticles;
        this.writerAuth = writerAuth;
    }

    public record PreviewRequest(String body) {
    }

    @GetMapping
    public ResponseEntity<ApiResponse<?>> list(@RequestHeader(value = "X-Admin-Token", required = false) String token) {
        return guarded(token, webArticles::list);
    }

    @GetMapping("/{slug}")
    public ResponseEntity<ApiResponse<?>> get(@RequestHeader(value = "X-Admin-Token", required = false) String token,
                                              @PathVariable String slug) {
        return guarded(token, () -> webArticles.get(slug));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<?>> create(@RequestHeader(value = "X-Admin-Token", required = false) String token,
                                                 @RequestBody(required = false) WebArticleService.Draft draft) {
        return guarded(token, () -> Map.of("slug", webArticles.create(draft)));
    }

    @PutMapping("/{slug}")
    public ResponseEntity<ApiResponse<?>> update(@RequestHeader(value = "X-Admin-Token", required = false) String token,
                                                 @PathVariable String slug,
                                                 @RequestBody(required = false) WebArticleService.Draft draft) {
        return guarded(token, () -> Map.of("slug", webArticles.update(slug, draft)));
    }

    @DeleteMapping("/{slug}")
    public ResponseEntity<ApiResponse<?>> delete(@RequestHeader(value = "X-Admin-Token", required = false) String token,
                                                 @PathVariable String slug) {
        return guarded(token, () -> {
            webArticles.delete(slug);
            return Map.of("slug", slug);
        });
    }

    @PostMapping("/preview")
    public ResponseEntity<ApiResponse<?>> preview(@RequestHeader(value = "X-Admin-Token", required = false) String token,
                                                  @RequestBody(required = false) PreviewRequest request) {
        return guarded(token, () -> Map.of("html", webArticles.preview(request == null ? "" : request.body())));
    }

    private ResponseEntity<ApiResponse<?>> guarded(String token, Supplier<Object> action) {
        HttpServletRequest request =
                ((ServletRequestAttributes) RequestContextHolder.currentRequestAttributes()).getRequest();
        if (writerAuth.validSession(request.getHeader(WriterAuthController.SESSION_HEADER))) {
            return ResponseEntity.ok(ApiResponse.success(action.get()));
        }
        AdminTokenVerifier.CheckResult check = AdminTokenVerifier.check(adminToken, token);
        if (!check.ok()) {
            return ResponseEntity.status(check.status())
                    .body(ApiResponse.error(check.status().value(), check.message()));
        }
        return ResponseEntity.ok(ApiResponse.success(action.get()));
    }
}
