import api from "./client";

// Every editor call carries the password-login session from /api/admin/writer/login.
function headers(session) {
  return { headers: { "X-Writer-Session": session } };
}

export async function writerStatus(session) {
  return (await api.get("/admin/writer/status", session ? headers(session) : undefined)).data;
}

export async function writerLogin(password) {
  return (await api.post("/admin/writer/login", { password })).data;
}

export async function writerLogout(session) {
  return (await api.post("/admin/writer/logout", {}, headers(session))).data;
}

export async function writerResetPassword(adminToken, newPassword) {
  return (
    await api.post(
      "/admin/writer/password/reset",
      { newPassword },
      { headers: { "X-Admin-Token": adminToken } }
    )
  ).data;
}

export async function writerChangePassword(session, currentPassword, newPassword) {
  return (await api.post("/admin/writer/password", { currentPassword, newPassword }, headers(session))).data;
}

export async function listWebArticles(session) {
  return (await api.get("/admin/articles", headers(session))).data || [];
}

export async function getWebArticle(session, slug) {
  return (await api.get(`/admin/articles/${encodeURIComponent(slug)}`, headers(session))).data;
}

export async function createWebArticle(session, draft) {
  return (await api.post("/admin/articles", draft, headers(session))).data;
}

export async function updateWebArticle(session, slug, draft) {
  return (await api.put(`/admin/articles/${encodeURIComponent(slug)}`, draft, headers(session))).data;
}

export async function deleteWebArticle(session, slug) {
  return (await api.delete(`/admin/articles/${encodeURIComponent(slug)}`, headers(session))).data;
}

export async function previewMarkdown(session, body) {
  return (await api.post("/admin/articles/preview", { body }, headers(session))).data?.html || "";
}
