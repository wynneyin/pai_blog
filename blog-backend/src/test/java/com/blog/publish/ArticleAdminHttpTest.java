package com.blog.publish;

import com.blog.controller.ArticleController;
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
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class ArticleAdminHttpTest {

    private static final String TOKEN = "test-admin-token-0123456789abcdef0123456789";

    @TempDir
    Path articles;

    private final ObjectMapper json = new ObjectMapper();
    private MockMvc mvc;

    @BeforeEach
    void setUp() throws Exception {
        Files.createDirectories(articles.resolve("technology"));
        Files.writeString(articles.resolve("technology/existing.md"),
                "---\ntitle: Existing\nslug: existing\ncategory: technology\n---\n\nHello\n");

        MarkdownParserService parser = new MarkdownParserService();
        MarkdownArticleService articleService = new MarkdownArticleService(parser);
        ReflectionTestUtils.setField(articleService, "articlesPath", articles.toString());

        WebArticleService webArticles = new WebArticleService(parser, articleService);
        ReflectionTestUtils.setField(webArticles, "articlesPath", articles.toString());
        ReflectionTestUtils.setField(webArticles, "webDir", "web");

        ArticleAdminController admin = new ArticleAdminController(webArticles,
                new WriterAuthService(articles.resolve("writer-auth.json").toString()));
        ReflectionTestUtils.setField(admin, "adminToken", TOKEN);
        ArticleController publicApi = new ArticleController(articleService);
        ReflectionTestUtils.setField(publicApi, "adminToken", TOKEN);

        mvc = MockMvcBuilders.standaloneSetup(admin, publicApi)
                .setControllerAdvice(new PublishExceptionHandler(), new GlobalExceptionHandler())
                .build();
    }

    private String draft(String title, String slug, String body) throws Exception {
        return json.writeValueAsString(Map.of(
                "title", title,
                "slug", slug,
                "category", "随笔",
                "tags", List.of("网页", "测试"),
                "summary", "",
                "body", body));
    }

    private JsonNode body(MvcResult result) throws Exception {
        return json.readTree(result.getResponse().getContentAsString(StandardCharsets.UTF_8));
    }

    @Test
    void everyEndpointRequiresTheAdminToken() throws Exception {
        String payload = draft("Hi", "hi", "text");
        mvc.perform(get("/api/admin/articles")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/admin/articles").header("X-Admin-Token", "wrong")).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/admin/articles").contentType(MediaType.APPLICATION_JSON).content(payload))
                .andExpect(status().isUnauthorized());
        mvc.perform(post("/api/admin/articles/preview").contentType(MediaType.APPLICATION_JSON).content("{\"body\":\"x\"}"))
                .andExpect(status().isUnauthorized());
        assertFalse(Files.exists(articles.resolve("web")));
    }

    @Test
    void publishedArticleAppearsOnTheSiteAndCanBeEditedAndDeleted() throws Exception {
        MvcResult created = mvc.perform(post("/api/admin/articles").header("X-Admin-Token", TOKEN)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(draft("我的第一篇: \"网页\" 文章", "", "# 你好\n\n正文 **加粗**\n")))
                .andExpect(status().isOk()).andReturn();
        String slug = body(created).path("data").path("slug").asText();
        assertTrue(slug.startsWith("post-"), slug);
        assertTrue(Files.isRegularFile(articles.resolve("web/" + slug + ".md")));

        JsonNode article = body(mvc.perform(get("/api/articles/" + slug)).andExpect(status().isOk()).andReturn())
                .path("data");
        assertEquals("我的第一篇: \"网页\" 文章", article.path("title").asText());
        assertEquals("随笔", article.path("category").asText());
        assertEquals("Wynne", article.path("author").asText());
        assertEquals(List.of("网页", "测试"), json.convertValue(article.path("tags"), List.class));
        assertTrue(article.path("content").asText().contains("<strong>加粗</strong>"));

        JsonNode loaded = body(mvc.perform(get("/api/admin/articles/" + slug).header("X-Admin-Token", TOKEN))
                .andExpect(status().isOk()).andReturn()).path("data");
        assertEquals("# 你好\n\n正文 **加粗**\n", loaded.path("body").asText());

        mvc.perform(put("/api/admin/articles/" + slug).header("X-Admin-Token", TOKEN)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(draft("改过的标题", "ignored-on-update", "新的正文")))
                .andExpect(status().isOk());
        JsonNode updated = body(mvc.perform(get("/api/articles/" + slug)).andReturn()).path("data");
        assertEquals("改过的标题", updated.path("title").asText());
        assertEquals(article.path("createdAt").asText(), updated.path("createdAt").asText());

        JsonNode list = body(mvc.perform(get("/api/admin/articles").header("X-Admin-Token", TOKEN))
                .andExpect(status().isOk()).andReturn()).path("data");
        assertEquals(1, list.size());
        assertEquals(slug, list.get(0).path("slug").asText());

        mvc.perform(delete("/api/admin/articles/" + slug).header("X-Admin-Token", TOKEN)).andExpect(status().isOk());
        assertFalse(Files.exists(articles.resolve("web/" + slug + ".md")));
        mvc.perform(get("/api/articles/" + slug)).andExpect(status().isBadRequest());
    }

    @Test
    void customSlugIsUsedAndCollisionsAreRejected() throws Exception {
        mvc.perform(post("/api/admin/articles").header("X-Admin-Token", TOKEN)
                        .contentType(MediaType.APPLICATION_JSON).content(draft("Notes", "my-notes", "body")))
                .andExpect(status().isOk());
        assertTrue(Files.isRegularFile(articles.resolve("web/my-notes.md")));

        mvc.perform(post("/api/admin/articles").header("X-Admin-Token", TOKEN)
                        .contentType(MediaType.APPLICATION_JSON).content(draft("Again", "my-notes", "body")))
                .andExpect(status().isConflict());
        // A slug used by an article kept in Git is taken too.
        mvc.perform(post("/api/admin/articles").header("X-Admin-Token", TOKEN)
                        .contentType(MediaType.APPLICATION_JSON).content(draft("Dup", "existing", "body")))
                .andExpect(status().isConflict());
    }

    @Test
    void onlyFilesInTheWebFolderCanBeChanged() throws Exception {
        mvc.perform(put("/api/admin/articles/existing").header("X-Admin-Token", TOKEN)
                        .contentType(MediaType.APPLICATION_JSON).content(draft("X", "", "body")))
                .andExpect(status().isNotFound());
        mvc.perform(delete("/api/admin/articles/existing").header("X-Admin-Token", TOKEN))
                .andExpect(status().isNotFound());
        mvc.perform(delete("/api/admin/articles/..%2Ftechnology%2Fexisting").header("X-Admin-Token", TOKEN))
                .andExpect(status().isBadRequest());
        mvc.perform(post("/api/admin/articles").header("X-Admin-Token", TOKEN)
                        .contentType(MediaType.APPLICATION_JSON).content(draft("X", "../escape", "body")))
                .andExpect(status().isBadRequest());
        assertTrue(Files.isRegularFile(articles.resolve("technology/existing.md")));
    }

    @Test
    void invalidDraftsAreRejected() throws Exception {
        mvc.perform(post("/api/admin/articles").header("X-Admin-Token", TOKEN)
                        .contentType(MediaType.APPLICATION_JSON).content(draft(" ", "", "body")))
                .andExpect(status().isBadRequest());
        mvc.perform(post("/api/admin/articles").header("X-Admin-Token", TOKEN)
                        .contentType(MediaType.APPLICATION_JSON).content(draft("Title", "", "  ")))
                .andExpect(status().isBadRequest());
        mvc.perform(post("/api/admin/articles").header("X-Admin-Token", TOKEN)
                        .contentType(MediaType.APPLICATION_JSON).content("not json"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void previewRendersSanitizedHtml() throws Exception {
        JsonNode preview = body(mvc.perform(post("/api/admin/articles/preview").header("X-Admin-Token", TOKEN)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"body\":\"## 标题\\n\\n<script>alert(1)</script>\"}"))
                .andExpect(status().isOk()).andReturn()).path("data").path("html");
        assertTrue(preview.asText().contains("<h2>标题</h2>"));
        assertFalse(preview.asText().contains("<script"));
    }
}
