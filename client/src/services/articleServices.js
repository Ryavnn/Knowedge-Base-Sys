import { getToken } from "@/utils/auth";
import { BASE_URL } from "@/config";

const authHeaders = () => ({
  "Content-Type": "application/json",
  Authorization: `Bearer ${getToken()}`,
});

async function handleResponse(response) {
  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const data = await response.json();
      message = data.message || data.error || message;
    } catch {
      // ignore parse errors
    }
    throw new Error(message);
  }
  if (response.status === 204) return null;
  return response.json();
}

// ── List articles (with optional filters) ────────────────────────────────────
// params: { status, type, q, page, limit }
export const listArticles = async (params = {}) => {
  const query = new URLSearchParams();
  if (params.status) query.set("status", params.status);
  if (params.type) query.set("type", params.type);
  if (params.q) query.set("q", params.q);
  if (params.page) query.set("page", params.page);
  if (params.limit) query.set("limit", params.limit);
  if (params.mine) query.set("mine", params.mine);

  const qs = query.toString();
  const response = await fetch(
    `${BASE_URL}/api/v1/articles${qs ? `?${qs}` : ""}`,
    { method: "GET", headers: authHeaders() }
  );
  return handleResponse(response);
};

// ── Get single article by slug ────────────────────────────────────────────────
export const getArticle = async (slug) => {
  const response = await fetch(`${BASE_URL}/api/v1/articles/${slug}`, {
    method: "GET",
    headers: authHeaders(),
  });
  return handleResponse(response);
};

// ── Create article (editor / admin) ──────────────────────────────────────────
// body: { title, content, article_type, summary? }
export const createArticle = async (body) => {
  const response = await fetch(`${BASE_URL}/api/v1/articles`, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify(body),
  });
  return handleResponse(response);
};

// ── Update article (owner / admin) ───────────────────────────────────────────
// body: { title?, summary?, content?, change_summary? }
export const updateArticle = async (articleId, body) => {
  const response = await fetch(`${BASE_URL}/api/v1/articles/${articleId}`, {
    method: "PATCH",
    headers: authHeaders(),
    body: JSON.stringify(body),
  });
  return handleResponse(response);
};

// ── Submit article for review (draft → pending_review) ───────────────────────
export const submitArticle = async (articleId) => {
  const response = await fetch(
    `${BASE_URL}/api/v1/articles/${articleId}/submit`,
    { method: "POST", headers: authHeaders() }
  );
  return handleResponse(response);
};

// ── Approve / publish article (admin only) ───────────────────────────────────
export const approveArticle = async (articleId) => {
  const response = await fetch(
    `${BASE_URL}/api/v1/articles/${articleId}/approve`,
    { method: "POST", headers: authHeaders() }
  );
  return handleResponse(response);
};

// ── Reject article (admin only) ──────────────────────────────────────────────
// body: { rejection_note? }
export const rejectArticle = async (articleId, body = {}) => {
  const response = await fetch(
    `${BASE_URL}/api/v1/articles/${articleId}/reject`,
    {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify(body),
    }
  );
  return handleResponse(response);
};

// ── Request Changes (admin only) ─────────────────────────────────────────────
// body: { review_note? }
export const requestChanges = async (articleId, body = {}) => {
  const response = await fetch(
    `${BASE_URL}/api/v1/articles/${articleId}/request_changes`,
    {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify(body),
    }
  );
  return handleResponse(response);
};

// ── Archive article (admin only) ─────────────────────────────────────────────
export const archiveArticle = async (articleId) => {
  const response = await fetch(
    `${BASE_URL}/api/v1/articles/${articleId}/archive`,
    { method: "POST", headers: authHeaders() }
  );
  return handleResponse(response);
};

// ── Upload media file ─────────────────────────────────────────────────────────
// file: File object, altText: string
export const uploadMedia = async (file, altText = "") => {
  const token = getToken();
  const formData = new FormData();
  formData.append("file", file);
  if (altText) formData.append("alt_text", altText);

  const response = await fetch(`${BASE_URL}/api/v1/articles/media/upload`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` }, // no Content-Type — let browser set multipart boundary
    body: formData,
  });
  return handleResponse(response);
};

// ── Get article version history ───────────────────────────────────────────────
export const getArticleVersions = async (articleId) => {
  const response = await fetch(
    `${BASE_URL}/api/v1/articles/${articleId}/versions`,
    { method: "GET", headers: authHeaders() }
  );
  return handleResponse(response);
};

// ── Editor Dashboard Metrics ─────────────────────────────────────────────────
export const getEditorDashboard = async () => {
  const response = await fetch(`${BASE_URL}/api/v1/editor/dashboard`, {
    method: "GET",
    headers: authHeaders(),
  });
  return handleResponse(response);
};

