import api from "./client";

function headers(token) {
  return { headers: { "X-Admin-Token": token } };
}

export async function listWebArticles(token) {
  return (await api.get("/admin/articles", headers(token))).data || [];
}

export async function getWebArticle(token, slug) {
  return (await api.get(`/admin/articles/${encodeURIComponent(slug)}`, headers(token))).data;
}

export async function createWebArticle(token, draft) {
  return (await api.post("/admin/articles", draft, headers(token))).data;
}

export async function updateWebArticle(token, slug, draft) {
  return (await api.put(`/admin/articles/${encodeURIComponent(slug)}`, draft, headers(token))).data;
}

export async function deleteWebArticle(token, slug) {
  return (await api.delete(`/admin/articles/${encodeURIComponent(slug)}`, headers(token))).data;
}

export async function previewMarkdown(token, body) {
  return (await api.post("/admin/articles/preview", { body }, headers(token))).data?.html || "";
}
