package com.blog.publish;

import com.blog.exception.GlobalExceptionHandler;
import com.blog.service.impl.MarkdownArticleService;
import com.blog.util.MarkdownParserService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.http.MediaType;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class WriterAuthHttpTest {

    private static final String TOKEN = "test-admin-token-0123456789abcdef0123456789";
    private static final String PASSWORD = "correct horse battery";

    @TempDir
    Path dir;

    private final ObjectMapper json = new ObjectMapper();
    private MockMvc mvc;
    private Path authFile;

    @BeforeEach
    void setUp() throws Exception {
        Path articles = dir.resolve("articles");
        Files.createDirectories(articles);
        authFile = dir.resolve("data/writer-auth.json");
        mvc = build();
    }

    /** A fresh application instance that shares the same files (like a restart). */
    private MockMvc build() {
        Path articles = dir.resolve("articles");
        MarkdownParserService parser = new MarkdownParserService();
        MarkdownArticleService articleService = new MarkdownArticleService(parser);
        ReflectionTestUtils.setField(articleService, "articlesPath", articles.toString());
        WebArticleService webArticles = new WebArticleService(parser, articleService);
        ReflectionTestUtils.setField(webArticles, "articlesPath", articles.toString());
        ReflectionTestUtils.setField(webArticles, "webDir", "web");

        WriterAuthService auth = new WriterAuthService(authFile.toString());
        WriterAuthController authApi = new WriterAuthController(auth);
        ReflectionTestUtils.setField(authApi, "adminToken", TOKEN);
        ArticleAdminController admin = new ArticleAdminController(webArticles, auth);
        ReflectionTestUtils.setField(admin, "adminToken", TOKEN);

        return MockMvcBuilders.standaloneSetup(authApi, admin)
                .setControllerAdvice(new PublishExceptionHandler(), new GlobalExceptionHandler())
                .build();
    }

    private MockHttpServletRequestBuilder postJson(String url, Object body) throws Exception {
        return post(url).contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body));
    }

    private JsonNode body(MvcResult result) throws Exception {
        return json.readTree(result.getResponse().getContentAsString(StandardCharsets.UTF_8));
    }

    private String reset(String password) throws Exception {
        MvcResult result = mvc.perform(postJson("/api/admin/writer/password/reset", Map.of("newPassword", password))
                        .header("X-Admin-Token", TOKEN))
                .andExpect(status().isOk()).andReturn();
        return body(result).at("/data/token").asText();
    }

    private String login(String password) throws Exception {
        MvcResult result = mvc.perform(postJson("/api/admin/writer/login", Map.of("password", password)))
                .andExpect(status().isOk()).andReturn();
        return body(result).at("/data/token").asText();
    }

    @Test
    void firstSetupNeedsAdminTokenThenPasswordUnlocksEditor() throws Exception {
        JsonNode before = body(mvc.perform(get("/api/admin/writer/status")).andReturn());
        assertFalse(before.at("/data/passwordSet").asBoolean());

        mvc.perform(postJson("/api/admin/writer/login", Map.of("password", PASSWORD)))
                .andExpect(status().isConflict());
        mvc.perform(postJson("/api/admin/writer/password/reset", Map.of("newPassword", PASSWORD)))
                .andExpect(status().isUnauthorized());
        mvc.perform(postJson("/api/admin/writer/password/reset", Map.of("newPassword", PASSWORD))
                        .header("X-Admin-Token", "wrong"))
                .andExpect(status().isUnauthorized());
        assertFalse(Files.exists(authFile));

        reset(PASSWORD);
        String stored = Files.readString(authFile);
        assertFalse(stored.contains(PASSWORD), "the password itself must not be stored");
        assertTrue(stored.contains("PBKDF2WithHmacSHA256"));

        String session = login(PASSWORD);
        JsonNode after = body(mvc.perform(get("/api/admin/writer/status").header("X-Writer-Session", session)).andReturn());
        assertTrue(after.at("/data/passwordSet").asBoolean());
        assertTrue(after.at("/data/signedIn").asBoolean());

        mvc.perform(get("/api/admin/articles")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/admin/articles").header("X-Writer-Session", "not-a-session"))
                .andExpect(status().isUnauthorized());
        mvc.perform(get("/api/admin/articles").header("X-Writer-Session", session)).andExpect(status().isOk());
        mvc.perform(postJson("/api/admin/articles", Map.of("title", "密码发布", "body", "正文"))
                        .header("X-Writer-Session", session))
                .andExpect(status().isOk());
        // The admin token still works for scripts.
        mvc.perform(get("/api/admin/articles").header("X-Admin-Token", TOKEN)).andExpect(status().isOk());

        mvc.perform(post("/api/admin/writer/logout").header("X-Writer-Session", session)).andExpect(status().isOk());
        mvc.perform(get("/api/admin/articles").header("X-Writer-Session", session))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void passwordSurvivesRestartButSessionsDoNot() throws Exception {
        reset(PASSWORD);
        String session = login(PASSWORD);

        mvc = build();
        mvc.perform(get("/api/admin/articles").header("X-Writer-Session", session))
                .andExpect(status().isUnauthorized());
        String again = login(PASSWORD);
        mvc.perform(get("/api/admin/articles").header("X-Writer-Session", again)).andExpect(status().isOk());
    }

    @Test
    void shortPasswordsAreRejected() throws Exception {
        mvc.perform(postJson("/api/admin/writer/password/reset", Map.of("newPassword", "short"))
                        .header("X-Admin-Token", TOKEN))
                .andExpect(status().isBadRequest());
        mvc.perform(postJson("/api/admin/writer/password/reset", Map.of())
                        .header("X-Admin-Token", TOKEN))
                .andExpect(status().isBadRequest());
        assertFalse(Files.exists(authFile));
    }

    @Test
    void changingPasswordNeedsCurrentOneAndEndsOtherSessions() throws Exception {
        reset(PASSWORD);
        String laptop = login(PASSWORD);
        String phone = login(PASSWORD);

        mvc.perform(postJson("/api/admin/writer/password",
                        Map.of("currentPassword", "wrong password", "newPassword", "a new password"))
                        .header("X-Writer-Session", laptop))
                .andExpect(status().isUnauthorized());
        mvc.perform(postJson("/api/admin/writer/password",
                        Map.of("currentPassword", PASSWORD, "newPassword", "a new password")))
                .andExpect(status().isUnauthorized());

        MvcResult changed = mvc.perform(postJson("/api/admin/writer/password",
                        Map.of("currentPassword", PASSWORD, "newPassword", "a new password"))
                        .header("X-Writer-Session", laptop))
                .andExpect(status().isOk()).andReturn();
        String fresh = body(changed).at("/data/token").asText();
        assertNotEquals(laptop, fresh);

        mvc.perform(get("/api/admin/articles").header("X-Writer-Session", phone)).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/admin/articles").header("X-Writer-Session", fresh)).andExpect(status().isOk());
        mvc.perform(postJson("/api/admin/writer/login", Map.of("password", PASSWORD)))
                .andExpect(status().isUnauthorized());
        login("a new password");
    }

    @Test
    void repeatedWrongPasswordsLockTheClientButAdminTokenStillRecovers() throws Exception {
        reset(PASSWORD);
        for (int i = 0; i < WriterAuthService.MAX_FAILURES_PER_CLIENT; i++) {
            mvc.perform(postJson("/api/admin/writer/login", Map.of("password", "guess " + i)))
                    .andExpect(status().isUnauthorized());
        }
        // Locked now, even with the right password.
        MvcResult locked = mvc.perform(postJson("/api/admin/writer/login", Map.of("password", PASSWORD)))
                .andExpect(status().isTooManyRequests()).andReturn();
        assertTrue(body(locked).at("/message").asText().contains("分钟"));

        // Another client is not affected by this client's lock.
        mvc.perform(postJson("/api/admin/writer/login", Map.of("password", PASSWORD))
                        .with(request -> {
                            request.setRemoteAddr("203.0.113.9");
                            return request;
                        }))
                .andExpect(status().isOk());

        // The owner can still reset with the admin token, which clears this client's lock.
        reset("recovered password");
        login("recovered password");
    }

    @Test
    void wrongAdminTokensAreLimitedToo() throws Exception {
        for (int i = 0; i < WriterAuthService.MAX_FAILURES_PER_CLIENT; i++) {
            mvc.perform(postJson("/api/admin/writer/password/reset", Map.of("newPassword", PASSWORD))
                            .header("X-Admin-Token", "guess-" + i))
                    .andExpect(status().isUnauthorized());
        }
        mvc.perform(postJson("/api/admin/writer/password/reset", Map.of("newPassword", PASSWORD))
                        .header("X-Admin-Token", TOKEN))
                .andExpect(status().isTooManyRequests());
        assertEquals(false, Files.exists(authFile));
    }

    @Test
    void unreadablePasswordFileFailsClosed() throws Exception {
        Files.createDirectories(authFile.getParent());
        Files.writeString(authFile, "{not json");
        mvc = build();
        mvc.perform(postJson("/api/admin/writer/login", Map.of("password", PASSWORD)))
                .andExpect(status().isInternalServerError());
    }
}
