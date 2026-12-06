const ALLOWED_TAGS = new Set([
  "p",
  "br",
  "hr",
  "div",
  "span",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "s",
  "del",
  "ins",
  "mark",
  "small",
  "sub",
  "sup",
  "code",
  "pre",
  "kbd",
  "samp",
  "blockquote",
  "ul",
  "ol",
  "li",
  "dl",
  "dt",
  "dd",
  "table",
  "thead",
  "tbody",
  "tfoot",
  "tr",
  "th",
  "td",
  "caption",
  "figure",
  "figcaption",
  "details",
  "summary",
  "a",
  "img",
  "input"
]);

const DROP_ENTIRELY_TAGS = new Set([
  "script",
  "style",
  "iframe",
  "object",
  "embed",
  "applet",
  "svg",
  "math",
  "form",
  "base",
  "meta",
  "link",
  "template",
  "noscript"
]);

const GLOBAL_ATTRS = new Set([
  "id",
  "class",
  "title",
  "lang",
  "dir",
  "role",
  "aria-label",
  "aria-hidden"
]);

const TAG_ATTRS = {
  a: new Set(["href", "target", "rel"]),
  img: new Set(["src", "alt", "width", "height", "loading"]),
  th: new Set(["colspan", "rowspan", "align"]),
  td: new Set(["colspan", "rowspan", "align"]),
  ol: new Set(["start"]),
  li: new Set(["value"]),
  details: new Set(["open"]),
  input: new Set(["type", "checked", "disabled"])
};

const SAFE_HREF_RE = /^(?:#|\/(?!\/)|\.\/|\.\.\/|https?:\/\/|mailto:)/i;
const SAFE_IMG_SRC_RE =
  /^(?:\/(?!\/)|\.\/|\.\.\/|https?:\/\/|data:image\/(?:png|jpeg|gif|webp);base64,)/i;

function sanitizeNode(node, doc) {
  const children = Array.from(node.childNodes);
  for (const child of children) {
    if (child.nodeType === 8) {
      // Remove HTML comments
      child.remove();
      continue;
    }
    if (child.nodeType !== 1) {
      continue;
    }

    const tag = child.tagName.toLowerCase();
    if (DROP_ENTIRELY_TAGS.has(tag)) {
      child.remove();
      continue;
    }

    if (!ALLOWED_TAGS.has(tag)) {
      sanitizeNode(child, doc);
      const frag = doc.createDocumentFragment();
      while (child.firstChild) {
        frag.appendChild(child.firstChild);
      }
      child.replaceWith(frag);
      continue;
    }

    if (tag === "input") {
      const type = (child.getAttribute("type") || "").toLowerCase();
      if (type !== "checkbox") {
        child.remove();
        continue;
      }
      child.setAttribute("disabled", "");
    }

    const allowedForTag = TAG_ATTRS[tag];
    for (const attr of Array.from(child.attributes)) {
      const name = attr.name.toLowerCase();
      if (name.startsWith("on") || name === "style") {
        child.removeAttribute(attr.name);
        continue;
      }
      if (!GLOBAL_ATTRS.has(name) && !(allowedForTag && allowedForTag.has(name))) {
        child.removeAttribute(attr.name);
        continue;
      }
      if (tag === "a" && name === "href") {
        const val = attr.value.trim();
        if (!SAFE_HREF_RE.test(val)) {
          child.setAttribute("href", "#");
        }
      }
      if (tag === "img" && name === "src") {
        const val = attr.value.trim();
        if (!SAFE_IMG_SRC_RE.test(val)) {
          child.removeAttribute("src");
        }
      }
    }

    if (tag === "a") {
      const href = (child.getAttribute("href") || "").trim();
      if (/^https?:\/\//i.test(href) || child.getAttribute("target") === "_blank") {
        child.setAttribute("rel", "noopener noreferrer");
      }
    }
    if (tag === "img" && !child.getAttribute("loading")) {
      child.setAttribute("loading", "lazy");
    }

    sanitizeNode(child, doc);
  }
}

export function sanitizeHtmlDocument(rawHtml) {
  const parser = new DOMParser();
  const doc = parser.parseFromString(String(rawHtml || ""), "text/html");
  sanitizeNode(doc.body, doc);
  return doc;
}
