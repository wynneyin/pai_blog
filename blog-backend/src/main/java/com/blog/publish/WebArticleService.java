package com.blog.publish;

import com.blog.dto.ArticleFrontMatter;
import com.blog.service.ArticleService;
import com.blog.util.MarkdownParserService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.AtomicMoveNotSupportedException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;
import java.util.stream.Stream;

/**
 * Articles written and published from the browser editor.
 *
 * <p>Each one is a Markdown file with front matter in {@code <articles>/web/<slug>.md}, the
 * same format as the files kept in Git, so the regular article loader picks it up on the
 * next request. The directory is git-ignored: these files live only on the server.
 */
@Slf4j
@Service
public class WebArticleService {

    public static final int MAX_TITLE_LENGTH = 200;
    public static final int MAX_FIELD_LENGTH = 500;
    public static final int MAX_TAGS = 20;
    public static final int MAX_BODY_LENGTH = 500_000;
    public static final int MAX_SLUG_LENGTH = 80;

    private static final Pattern SLUG = Pattern.compile("[a-z0-9]+(?:-[a-z0-9]+)*");
    private static final DateTimeFormatter DATE_FORMAT = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss");
    private static final DateTimeFormatter SLUG_TIME = DateTimeFormatter.ofPattern("yyyyMMdd-HHmmss");

    private final MarkdownParserService markdownParser;
    private final ArticleService articleService;
    private final Object writeLock = new Object();

    @Value("${articles.path:${user.dir}/articles}")
    private String articlesPath;

    @Value("${articles.web-dir:web}")
    private String webDir;

    public WebArticleService(MarkdownParserService markdownParser, ArticleService articleService) {
        this.markdownParser = markdownParser;
        this.articleService = articleService;
    }

    public record Draft(String title, String slug, String category, List<String> tags,
                        String summary, String body) {
    }

    public record Summary(String slug, String title, String category, List<String> tags,
                          LocalDateTime date) {
    }

    public record Detail(String slug, String title, String category, List<String> tags,
                         String summary, String body, LocalDateTime date) {
    }

    public List<Summary> list() {
        Path dir = webDirectory();
        if (!Files.isDirectory(dir)) {
            return List.of();
        }
        List<Summary> result = new ArrayList<>();
        try (Stream<Path> files = Files.list(dir)) {
            for (Path file : files.filter(WebArticleService::isMarkdown).toList()) {
                try {
                    ArticleFrontMatter matter = markdownParser.parseFrontMatter(Files.readString(file));
                    String slug = slugOf(file);
                    result.add(new Summary(slug, blankTo(matter.getTitle(), slug), matter.getCategory(),
                            matter.getTags(), matter.getDate()));
                } catch (IOException e) {
                    log.warn("Failed to read web article {}", file, e);
                }
            }
        } catch (IOException e) {
            throw new PublishException(HttpStatus.INTERNAL_SERVER_ERROR, "读取文章目录失败");
        }
        result.sort(Comparator.comparing(Summary::date, Comparator.nullsLast(Comparator.reverseOrder())));
        return result;
    }

    public Detail get(String slug) {
        Path file = existingFile(slug);
        try {
            String markdown = Files.readString(file);
            ArticleFrontMatter matter = markdownParser.parseFrontMatter(markdown);
            String body = stripFrontMatter(markdown);
            return new Detail(slug, matter.getTitle(), matter.getCategory(), matter.getTags(),
                    matter.getSummary(), body, matter.getDate());
        } catch (IOException e) {
            throw new PublishException(HttpStatus.INTERNAL_SERVER_ERROR, "读取文章失败");
        }
    }

    public String create(Draft draft) {
        Draft clean = validate(draft);
        synchronized (writeLock) {
            String slug = clean.slug().isEmpty() ? defaultSlug(clean.title()) : clean.slug();
            if (slugTaken(slug)) {
                throw new PublishException(HttpStatus.CONFLICT, "链接名「" + slug + "」已被其他文章使用，请换一个");
            }
            write(webDirectory().resolve(slug + ".md"), render(clean, slug, LocalDateTime.now()));
            return slug;
        }
    }

    public String update(String slug, Draft draft) {
        Draft clean = validate(draft);
        synchronized (writeLock) {
            Path file = existingFile(slug);
            LocalDateTime date;
            try {
                date = markdownParser.parseFrontMatter(Files.readString(file)).getDate();
            } catch (IOException e) {
                throw new PublishException(HttpStatus.INTERNAL_SERVER_ERROR, "读取文章失败");
            }
            write(file, render(clean, slug, date == null ? LocalDateTime.now() : date));
            return slug;
        }
    }

    public void delete(String slug) {
        synchronized (writeLock) {
            Path file = existingFile(slug);
            try {
                Files.delete(file);
            } catch (IOException e) {
                throw new PublishException(HttpStatus.INTERNAL_SERVER_ERROR, "删除文章失败");
            }
            articleService.clearCache();
        }
    }

    public String preview(String body) {
        String markdown = body == null ? "" : body;
        if (markdown.length() > MAX_BODY_LENGTH) {
            throw new PublishException(HttpStatus.PAYLOAD_TOO_LARGE, "正文太长");
        }
        return markdownParser.parseMarkdown(markdown);
    }

    // ---------------------------------------------------------------------

    private Draft validate(Draft draft) {
        if (draft == null) {
            throw new PublishException(HttpStatus.BAD_REQUEST, "请求内容为空");
        }
        String title = oneLine(draft.title());
        if (title.isEmpty()) {
            throw new PublishException(HttpStatus.BAD_REQUEST, "标题不能为空");
        }
        if (title.length() > MAX_TITLE_LENGTH) {
            throw new PublishException(HttpStatus.BAD_REQUEST, "标题太长");
        }
        String body = draft.body() == null ? "" : draft.body().replace("\r\n", "\n");
        if (body.isBlank()) {
            throw new PublishException(HttpStatus.BAD_REQUEST, "正文不能为空");
        }
        if (body.length() > MAX_BODY_LENGTH) {
            throw new PublishException(HttpStatus.PAYLOAD_TOO_LARGE, "正文太长");
        }
        String slug = draft.slug() == null ? "" : draft.slug().trim().toLowerCase(Locale.ROOT);
        if (!slug.isEmpty() && !isValidSlug(slug)) {
            throw new PublishException(HttpStatus.BAD_REQUEST,
                    "链接名只能用小写字母、数字和连字符，最长 " + MAX_SLUG_LENGTH + " 个字符");
        }
        String category = oneLine(draft.category());
        if (category.length() > MAX_FIELD_LENGTH) {
            throw new PublishException(HttpStatus.BAD_REQUEST, "分类太长");
        }
        String summary = oneLine(draft.summary());
        if (summary.length() > MAX_FIELD_LENGTH) {
            throw new PublishException(HttpStatus.BAD_REQUEST, "摘要太长");
        }
        Set<String> tags = new LinkedHashSet<>();
        if (draft.tags() != null) {
            for (String raw : draft.tags()) {
                // The front matter reader splits tags on commas and drops [ ] and quotes.
                String tag = oneLine(raw).replaceAll("[\\[\\]\",]", "").trim();
                if (!tag.isEmpty() && tag.length() <= 50) {
                    tags.add(tag);
                }
            }
        }
        if (tags.size() > MAX_TAGS) {
            throw new PublishException(HttpStatus.BAD_REQUEST, "标签最多 " + MAX_TAGS + " 个");
        }
        return new Draft(title, slug, category.isEmpty() ? "默认" : category,
                List.copyOf(tags), summary, body);
    }

    private String render(Draft draft, String slug, LocalDateTime date) {
        StringBuilder out = new StringBuilder();
        out.append("---\n");
        out.append("title: \"").append(draft.title()).append("\"\n");
        out.append("slug: ").append(slug).append('\n');
        out.append("category: \"").append(draft.category()).append("\"\n");
        out.append("tags: [");
        for (int i = 0; i < draft.tags().size(); i++) {
            if (i > 0) {
                out.append(", ");
            }
            out.append(draft.tags().get(i));
        }
        out.append("]\n");
        if (!draft.summary().isEmpty()) {
            out.append("summary: \"").append(draft.summary()).append("\"\n");
        }
        out.append("author: Wynne\n");
        out.append("date: ").append(DATE_FORMAT.format(date)).append('\n');
        out.append("published: true\n");
        out.append("---\n\n");
        out.append(draft.body().strip()).append('\n');
        return out.toString();
    }

    private void write(Path target, String content) {
        try {
            Files.createDirectories(target.getParent());
            Path tmp = Files.createTempFile(target.getParent(), ".publish-", ".tmp");
            try {
                Files.writeString(tmp, content, StandardCharsets.UTF_8);
                try {
                    Files.move(tmp, target, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
                } catch (AtomicMoveNotSupportedException e) {
                    Files.move(tmp, target, StandardCopyOption.REPLACE_EXISTING);
                }
            } finally {
                Files.deleteIfExists(tmp);
            }
        } catch (IOException e) {
            log.error("Failed to write web article {}", target, e);
            throw new PublishException(HttpStatus.INTERNAL_SERVER_ERROR, "保存文章失败");
        }
        articleService.clearCache();
    }

    private boolean slugTaken(String slug) {
        if (Files.exists(webDirectory().resolve(slug + ".md"))) {
            return true;
        }
        return articleService.searchArticles("").stream()
                .anyMatch(article -> slug.equalsIgnoreCase(article.getSlug()));
    }

    private String defaultSlug(String title) {
        String fromTitle = markdownParser.generateSlug(title);
        if (fromTitle.length() > MAX_SLUG_LENGTH) {
            fromTitle = fromTitle.substring(0, MAX_SLUG_LENGTH).replaceAll("-+$", "");
        }
        // Chinese titles have no ASCII letters to build a slug from.
        String slug = fromTitle.length() >= 3 ? fromTitle : "post-" + SLUG_TIME.format(LocalDateTime.now());
        String candidate = slug;
        for (int n = 2; slugTaken(candidate); n++) {
            candidate = slug + "-" + n;
        }
        return candidate;
    }

    private Path existingFile(String slug) {
        if (!isValidSlug(slug)) {
            throw new PublishException(HttpStatus.BAD_REQUEST, "无效的链接名");
        }
        Path file = webDirectory().resolve(slug + ".md");
        if (!Files.isRegularFile(file)) {
            throw new PublishException(HttpStatus.NOT_FOUND, "没有找到这篇网页发布的文章");
        }
        return file;
    }

    private Path webDirectory() {
        return Paths.get(articlesPath).resolve(webDir).normalize();
    }

    private static boolean isValidSlug(String slug) {
        return slug != null && slug.length() <= MAX_SLUG_LENGTH && SLUG.matcher(slug).matches();
    }

    private static boolean isMarkdown(Path file) {
        return Files.isRegularFile(file) && file.getFileName().toString().endsWith(".md");
    }

    private static String slugOf(Path file) {
        String name = file.getFileName().toString();
        return name.substring(0, name.length() - 3);
    }

    private static String oneLine(String value) {
        if (value == null) {
            return "";
        }
        // Front matter values are read one line at a time, without escape sequences.
        return value.replaceAll("[\\r\\n\\t]+", " ").trim();
    }

    private static String blankTo(String value, String fallback) {
        return value == null || value.isBlank() ? fallback : value;
    }

    private static String stripFrontMatter(String markdown) {
        String normalized = markdown.replace("\r\n", "\n");
        if (!normalized.startsWith("---\n")) {
            return normalized;
        }
        int end = normalized.indexOf("\n---", 4);
        if (end < 0) {
            return normalized;
        }
        int bodyStart = normalized.indexOf('\n', end + 4);
        return bodyStart < 0 ? "" : normalized.substring(bodyStart + 1).replaceFirst("^\\n+", "");
    }
}
