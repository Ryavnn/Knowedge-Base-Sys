import { getToken } from "@/utils/auth";

const BASE_URL = "http://127.0.0.1:5000";

const authHeaders = (optional = false) => {
  const token = getToken();
  const headers = { "Content-Type": "application/json" };
  if (token) headers["Authorization"] = `Bearer ${token}`;
  else if (!optional) {
    // no-op: let request proceed without auth header
  }
  return headers;
};

async function handleResponse(res) {
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      message = data.message || data.error || message;
    } catch { /* ignore */ }
    throw new Error(message);
  }
  if (res.status === 204) return null;
  return res.json();
}

// ── Viewer Feedback ───────────────────────────────────────────────────────────

/** Submit helpfulness feedback for a published article. */
export const submitFeedback = async (articleId, body) => {
  const res = await fetch(`${BASE_URL}/api/v1/feedback/articles/${articleId}`, {
    method: "POST",
    headers: authHeaders(true),
    body: JSON.stringify(body),
  });
  return handleResponse(res);
};

/** Get aggregated feedback (stats + item list) for a single article. */
export const getArticleFeedback = async (articleId) => {
  const res = await fetch(`${BASE_URL}/api/v1/feedback/articles/${articleId}`, {
    method: "GET",
    headers: authHeaders(true),
  });
  return handleResponse(res);
};

/** List all viewer feedback (admin / editor, with optional filters). */
export const listFeedback = async (params = {}) => {
  const qs = new URLSearchParams();
  if (params.article_id) qs.set("article_id", params.article_id);
  if (params.is_helpful !== undefined && params.is_helpful !== null)
    qs.set("is_helpful", params.is_helpful);
  if (params.page) qs.set("page", params.page);
  if (params.limit) qs.set("limit", params.limit);

  const res = await fetch(
    `${BASE_URL}/api/v1/feedback${qs.toString() ? `?${qs}` : ""}`,
    { method: "GET", headers: authHeaders() }
  );
  return handleResponse(res);
};

/** Delete a viewer feedback entry (admin or owner). */
export const deleteFeedback = async (feedbackId) => {
  const res = await fetch(`${BASE_URL}/api/v1/feedback/${feedbackId}`, {
    method: "DELETE",
    headers: authHeaders(),
  });
  return handleResponse(res);
};

// ── Admin Editorial Reviews ────────────────────────────────────────────────────

/** Create an admin editorial review for an article. */
export const createEditorialReview = async (body) => {
  const res = await fetch(`${BASE_URL}/api/v1/feedback/reviews`, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify(body),
  });
  return handleResponse(res);
};

/** List editorial reviews with optional filters. */
export const listEditorialReviews = async (params = {}) => {
  const qs = new URLSearchParams();
  if (params.article_id) qs.set("article_id", params.article_id);
  if (params.outcome) qs.set("outcome", params.outcome);
  if (params.page) qs.set("page", params.page);
  if (params.limit) qs.set("limit", params.limit);

  const res = await fetch(
    `${BASE_URL}/api/v1/feedback/reviews${qs.toString() ? `?${qs}` : ""}`,
    { method: "GET", headers: authHeaders() }
  );
  return handleResponse(res);
};

/** Get all editorial reviews for a specific article. */
export const getArticleReviews = async (articleId) => {
  const res = await fetch(
    `${BASE_URL}/api/v1/feedback/articles/${articleId}/reviews`,
    { method: "GET", headers: authHeaders() }
  );
  return handleResponse(res);
};

// ── Admin Metrics ─────────────────────────────────────────────────────────────

/** Get system-wide overview metrics. */
export const getMetricsOverview = async () => {
  const res = await fetch(`${BASE_URL}/api/v1/admin/metrics/overview`, {
    method: "GET",
    headers: authHeaders(),
  });
  return handleResponse(res);
};

/** Get feedback-specific metrics (ratings, distributions, top articles). */
export const getMetricsFeedback = async () => {
  const res = await fetch(`${BASE_URL}/api/v1/admin/metrics/feedback`, {
    method: "GET",
    headers: authHeaders(),
  });
  return handleResponse(res);
};

/** Get list of stale articles. */
export const getMetricsStale = async (days = 180) => {
  const res = await fetch(`${BASE_URL}/api/v1/admin/metrics/stale?days=${days}`, {
    method: "GET",
    headers: authHeaders(),
  });
  return handleResponse(res);
};

/**
 * Get article pipeline activity over time.
 * Returns array: [ { month: "YYYY-MM", published: N, pending: N, drafts: N }, ... ]
 */
export const getMetricsActivity = async (months = 6) => {
  const res = await fetch(
    `${BASE_URL}/api/v1/admin/metrics/activity?months=${months}`,
    { method: "GET", headers: authHeaders() }
  );
  return handleResponse(res);
};

/**
 * Get content health distribution for the donut chart.
 * Returns: { total, distribution: [{status, count, percentage}], stale_articles }
 */
export const getMetricsContentHealth = async () => {
  const res = await fetch(`${BASE_URL}/api/v1/admin/metrics/content-health`, {
    method: "GET",
    headers: authHeaders(),
  });
  return handleResponse(res);
};

/**
 * Get all-editor metrics leaderboard.
 * Returns: [ { editor_id, full_name, email, total_articles, published_count,
 *              total_feedback, helpful_pct, avg_rating }, ... ]
 */
export const getMetricsEditors = async () => {
  const res = await fetch(`${BASE_URL}/api/v1/admin/metrics/editors`, {
    method: "GET",
    headers: authHeaders(),
  });
  return handleResponse(res);
};
