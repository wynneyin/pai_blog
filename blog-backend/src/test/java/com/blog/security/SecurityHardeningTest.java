package com.blog.security;

import com.blog.controller.ArticleController;
import com.blog.relay.RelayAdminController;
import com.blog.relay.RelayException;
import com.blog.relay.RelayExceptionHandler;
import com.blog.relay.RelayProxyController;
import com.blog.relay.RelayService;
import com.blog.service.ArticleService;
import com.blog.shop.ShopAdminController;
import com.blog.shop.ShopExceptionHandler;
import com.blog.shop.ShopRateLimitFilter;
import com.blog.shop.ShopService;
import com.blog.util.MarkdownParserService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class SecurityHardeningTest {

    @TempDir
    Path tempDir;

    private final ObjectMapper objectMapper = new ObjectMapper();
    private Path relayCatalogPath;
    private Path relayStorePath;
    private Path shopCatalogPath;
    private Path shopOrdersPath;
    private RelayService relayService;
    private ShopService shopService;
    private HttpServer slowUpstream;

    @BeforeEach
    void setUp() throws IOException {
        relayCatalogPath = tempDir.resolve("shop").resolve("relay.json");
        relayStorePath = tempDir.resolve("data").resolve("relay-store.json");
        shopCatalogPath = tempDir.resolve("shop").resolve("catalog.json");
        shopOrdersPath = tempDir.resolve("data").resolve("shop-orders.json");
        Files.createDirectories(relayCatalogPath.getParent());

        Files.writeString(relayCatalogPath, """
                {
                  "models": [{"name": "gpt-4o-mini", "vendor": "OpenAI", "input": 1.0, "output": 2.0}],
                  "plans": [{"id": "p50", "name": "标准充值", "price": 50, "credit": 55}]
                }
                """, StandardCharsets.UTF_8);

        Files.writeString(shopCatalogPath, """
                {
                  "products": [{"id": "relay-50", "categoryId": "relay", "name": "额度50", "price": 50, "stock": 20, "relayPlanId": "p50"}],
                  "notices": []
                }
                """, StandardCharsets.UTF_8);

        relayService = new RelayService(objectMapper, relayCatalogPath.toString(), relayStorePath.toString());
        shopService = new ShopService(objectMapper, relayService, shopCatalogPath.toString(), shopOrdersPath.toString());
    }

    @AfterEach
    void tearDown() {
        if (slowUpstream != null) {
            slowUpstream.stop(0);
            slowUpstream = null;
        }
    }

    @Test
    void adminEndpointsFailClosedWhenTokenIsBlank() throws Exception {
        ShopAdminController shopAdmin = new ShopAdminController(shopService);
        ReflectionTestUtils.setField(shopAdmin, "adminToken", "");
        RelayAdminController relayAdmin = new RelayAdminController(relayService);
        ReflectionTestUtils.setField(relayAdmin, "adminToken", "   ");
        ArticleController articleController = new ArticleController(null);
        ReflectionTestUtils.setField(articleController, "adminToken", "");

        MockMvc mvc = MockMvcBuilders.standaloneSetup(shopAdmin, relayAdmin, articleController)
                .setControllerAdvice(new ShopExceptionHandler(), new RelayExceptionHandler())
                .build();

        mvc.perform(get("/api/admin/shop/orders"))
                .andExpect(status().isServiceUnavailable());

        mvc.perform(get("/api/admin/relay/users"))
                .andExpect(status().isServiceUnavailable());

        mvc.perform(post("/api/admin/cache/refresh"))
                .andExpect(status().isServiceUnavailable());
    }

    @Test
    void markdownParserStripsExecutableHtmlAndDangerousSchemes() {
        MarkdownParserService parser = new MarkdownParserService();
        String md = String.join("\n\n",
                "## Title",
                "<script>alert('xss')</script>",
                "<img src=\"https://example.com/a.png\" onerror=\"alert(1)\" />",
                "[evil](javascript:alert(1))",
                "<iframe src=\"https://evil.example\"></iframe>",
                "```js\nconst s = '<script>safe in code</script>';\n```");

        String html = parser.parseMarkdown(md);
        assertFalse(html.toLowerCase().contains("<script"));
        assertFalse(html.toLowerCase().contains("<iframe"));
        assertFalse(html.toLowerCase().contains("onerror="));
        assertFalse(html.toLowerCase().contains("javascript:"));
        assertTrue(html.contains("Title"));
        assertTrue(html.contains("&lt;script&gt;safe in code&lt;/script&gt;"));
    }

    @Test
    void disabledRelayUserCannotLoginAccessMeOrUseApiKey() throws IOException {
        Map<String, Object> reg = relayService.register("disabled@example.com", "Strong-Pass-123", "198.51.100.10");
        String token = (String) reg.get("token");
        Map<String, Object> createdKey = relayService.createKey("Bearer " + token, "k1", false);
        String apiKey = (String) createdKey.get("key");

        String rawStore = Files.readString(relayStorePath, StandardCharsets.UTF_8);
        String disabledStore = rawStore.replace("\"disabled\" : false", "\"disabled\" : true")
                .replace("\"disabled\":false", "\"disabled\":true");
        Files.writeString(relayStorePath, disabledStore, StandardCharsets.UTF_8);

        RelayException meEx = assertThrows(RelayException.class, () -> relayService.me("Bearer " + token));
        assertEquals(HttpStatus.FORBIDDEN, meEx.getStatus());

        RelayException loginEx = assertThrows(RelayException.class,
                () -> relayService.login("disabled@example.com", "Strong-Pass-123", "198.51.100.10"));
        assertEquals(HttpStatus.FORBIDDEN, loginEx.getStatus());

        assertNull(relayService.findActiveApiKey("Bearer " + apiKey));
    }

    @Test
    void relayProxyLimitsConcurrentInFlightRequestsPerUser() throws Exception {
        slowUpstream = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        slowUpstream.setExecutor(Executors.newCachedThreadPool());
        slowUpstream.createContext("/v1/chat/completions", exchange -> {
            try {
                Thread.sleep(180);
            } catch (InterruptedException ignored) {
                Thread.currentThread().interrupt();
            }
            byte[] resp = """
                    {"id":"chatcmpl-1","object":"chat.completion","choices":[],"usage":{"prompt_tokens":5,"completion_tokens":5}}
                    """.getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().set("Content-Type", "application/json");
            exchange.sendResponseHeaders(200, resp.length);
            try (OutputStream os = exchange.getResponseBody()) {
                os.write(resp);
            }
        });
        slowUpstream.start();

        String upstreamUrl = "http://127.0.0.1:" + slowUpstream.getAddress().getPort() + "/v1";
        Map<String, Object> reg = relayService.register("burst@example.com", "Strong-Pass-123", "198.51.100.20");
        String token = (String) reg.get("token");
        var topup = relayService.createTopup("Bearer " + token, "p50");
        relayService.adminUpdateTopupStatus(topup.getOrderNo(), "paid");
        String apiKey = (String) relayService.createKey("Bearer " + token, "burst", false).get("key");

        RelayProxyController proxy = new RelayProxyController(relayService, objectMapper, upstreamUrl, "");
        byte[] body = "{\"model\":\"gpt-4o-mini\",\"messages\":[{\"role\":\"user\",\"content\":\"hi\"}]}"
                .getBytes(StandardCharsets.UTF_8);

        ExecutorService pool = Executors.newFixedThreadPool(8);
        List<Callable<Integer>> tasks = new ArrayList<>();
        for (int i = 0; i < 8; i++) {
            tasks.add(() -> {
                MockHttpServletResponse res = new MockHttpServletResponse();
                proxy.chatCompletions("Bearer " + apiKey, body, res);
                return res.getStatus();
            });
        }
        List<Future<Integer>> results = pool.invokeAll(tasks);
        pool.shutdown();

        int okCount = 0;
        int throttledCount = 0;
        for (Future<Integer> future : results) {
            int code = future.get();
            if (code == 200) okCount++;
            if (code == 429) throttledCount++;
        }
        assertEquals(5, okCount);
        assertEquals(3, throttledCount);

        MockHttpServletResponse afterRes = new MockHttpServletResponse();
        proxy.chatCompletions("Bearer " + apiKey, body, afterRes);
        assertEquals(200, afterRes.getStatus());
    }

    @Test
    void rateLimitFilterProtectsRelayAdminAndCacheRefresh() throws Exception {
        ShopRateLimitFilter filter = new ShopRateLimitFilter(objectMapper);
        for (int i = 0; i < 60; i++) {
            MockHttpServletRequest req = new MockHttpServletRequest("GET", "/api/admin/relay/users");
            req.setRemoteAddr("198.51.100.77");
            MockHttpServletResponse res = new MockHttpServletResponse();
            filter.doFilter(req, res, new MockFilterChain());
            assertEquals(200, res.getStatus());
        }
        MockHttpServletRequest blocked = new MockHttpServletRequest("GET", "/api/admin/relay/users");
        blocked.setRemoteAddr("198.51.100.77");
        MockHttpServletResponse blockedRes = new MockHttpServletResponse();
        filter.doFilter(blocked, blockedRes, new MockFilterChain());
        assertEquals(429, blockedRes.getStatus());
    }
}
