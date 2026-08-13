import { useState, useEffect, useCallback } from "react";
import {
  ShieldCheck,
  MessageSquare,
  Star,
  ThumbsUp,
  ThumbsDown,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Loader2,
  Search,
  Filter,
  BarChart3,
  TrendingUp,
  UserCheck,
  User,
  Trash2,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import {
  listFeedback,
  listEditorialReviews,
  deleteFeedback,
  getMetricsFeedback,
} from "@/services/feedbackServices";

// ── Shared helpers ──────────────────────────────────────────────────────────

const bgColors = [
  "bg-indigo-500/15 text-indigo-600 dark:text-indigo-400",
  "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
  "bg-amber-500/15 text-amber-600 dark:text-amber-400",
  "bg-rose-500/15 text-rose-600 dark:text-rose-400",
  "bg-cyan-500/15 text-cyan-600 dark:text-cyan-400",
  "bg-purple-500/15 text-purple-600 dark:text-purple-400",
];

const getAvatarBg = (name = "") => {
  const code = name.charCodeAt(0) || 0;
  return bgColors[code % bgColors.length];
};

const formatTimeAgo = (dateString) => {
  if (!dateString) return "—";
  const diff = Math.floor((Date.now() - new Date(dateString)) / 1000);
  if (diff < 60) return "Just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 604800) return `${Math.floor(diff / 86400)}d ago`;
  return new Date(dateString).toLocaleDateString();
};

const StarRow = ({ rating, size = "size-3" }) => (
  <div className="flex items-center gap-0.5">
    {[1, 2, 3, 4, 5].map((i) => (
      <Star
        key={i}
        className={`${size} ${
          i <= (rating || 0)
            ? "fill-amber-400 text-amber-400"
            : "text-muted-foreground/25"
        }`}
      />
    ))}
  </div>
);

const outcomeConfig = {
  approved: {
    label: "Approved",
    icon: CheckCircle2,
    cls: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  },
  rejected: {
    label: "Rejected",
    icon: XCircle,
    cls: "bg-rose-500/10 text-rose-600 dark:text-rose-400",
  },
  changes_requested: {
    label: "Changes Requested",
    icon: AlertCircle,
    cls: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
  },
};

// ── Metric summary cards (top row) ─────────────────────────────────────────

const MetricStrip = ({ metrics }) => {
  if (!metrics) return null;
  const cards = [
    {
      label: "Total Feedback",
      value: metrics.total_feedback ?? 0,
      sub: `${metrics.helpful_pct ?? 0}% helpful`,
      icon: MessageSquare,
      color: "text-indigo-500",
      bg: "bg-indigo-500/10",
    },
    {
      label: "Helpful",
      value: metrics.helpful_count ?? 0,
      sub: "thumbs up",
      icon: ThumbsUp,
      color: "text-emerald-500",
      bg: "bg-emerald-500/10",
    },
    {
      label: "Needs Improvement",
      value: metrics.unhelpful_count ?? 0,
      sub: "thumbs down",
      icon: ThumbsDown,
      color: "text-rose-500",
      bg: "bg-rose-500/10",
    },
    {
      label: "Avg Rating",
      value: metrics.avg_rating ? `${metrics.avg_rating} / 5` : "—",
      sub: "across all articles",
      icon: Star,
      color: "text-amber-500",
      bg: "bg-amber-500/10",
    },
    {
      label: "Editorial Reviews",
      value: metrics.editorial_reviews ?? 0,
      sub: `${metrics.approval_count ?? 0} approvals`,
      icon: ShieldCheck,
      color: "text-purple-500",
      bg: "bg-purple-500/10",
    },
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-4">
      {cards.map(({ label, value, sub, icon: Icon, color, bg }) => (
        <div
          key={label}
          className="bg-card border border-border rounded-xl p-4 shadow-sm hover:shadow-md transition-all duration-200"
        >
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-muted-foreground truncate pr-2">
              {label}
            </span>
            <div className={`p-2 rounded-lg ${bg} shrink-0`}>
              <Icon className={`size-3.5 ${color}`} />
            </div>
          </div>
          <p className="text-2xl font-bold tracking-tight text-foreground">
            {typeof value === "number" ? value.toLocaleString() : value}
          </p>
          <p className="text-xs text-muted-foreground mt-1 truncate">{sub}</p>
        </div>
      ))}
    </div>
  );
};

// ── Viewer Feedback tab ─────────────────────────────────────────────────────

const ViewerFeedbackTab = () => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState("");
  const [filterHelpful, setFilterHelpful] = useState(""); // "" | "true" | "false"
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ pages: 1, total: 0 });
  const [deleting, setDeleting] = useState(null);

  const fetch_ = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = { page, limit: 15 };
      if (filterHelpful !== "") params.is_helpful = filterHelpful === "true";
      const data = await listFeedback(params);
      setItems(data.feedback ?? []);
      setPagination({ pages: data.pages ?? 1, total: data.total ?? 0 });
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [page, filterHelpful]);

  useEffect(() => { fetch_(); }, [fetch_]);

  const handleDelete = async (id) => {
    if (!confirm("Delete this feedback entry?")) return;
    setDeleting(id);
    try {
      await deleteFeedback(id);
      fetch_();
    } catch (e) {
      alert(e.message);
    } finally {
      setDeleting(null);
    }
  };

  // Client-side search on article title / viewer name
  const visible = items.filter((f) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      (f.article_title || "").toLowerCase().includes(q) ||
      (f.viewer_name || "").toLowerCase().includes(q) ||
      (f.feedback_text || "").toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="bg-card border border-border rounded-xl p-4 shadow-sm flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search by article, viewer, or comment…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-background border border-input rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
          />
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <SlidersHorizontal className="size-4 text-muted-foreground shrink-0" />
          <select
            value={filterHelpful}
            onChange={(e) => { setFilterHelpful(e.target.value); setPage(1); }}
            className="text-sm bg-background border border-input rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary/20 w-full sm:w-auto"
          >
            <option value="">All Feedback</option>
            <option value="true">Helpful Only</option>
            <option value="false">Needs Improvement Only</option>
          </select>
          <button
            onClick={fetch_}
            className="p-2 rounded-lg bg-background border border-input hover:bg-muted transition-colors"
            title="Refresh"
          >
            <RefreshCw className="size-4 text-muted-foreground" />
          </button>
        </div>
      </div>

      {loading && (
        <div className="flex flex-col gap-3 py-6">
          <Skeleton className="h-[140px] w-full rounded-xl" />
          <Skeleton className="h-[140px] w-full rounded-xl" />
          <Skeleton className="h-[140px] w-full rounded-xl" />
        </div>
      )}
      {error && !loading && (
        <div className="p-4 bg-rose-500/10 border border-rose-500/20 rounded-xl text-rose-600 text-sm text-center">
          {error}
        </div>
      )}

      {/* Feedback cards */}
      {!loading && !error && (
        <>
          {visible.length === 0 ? (
            <div className="text-center py-16 bg-card border border-border border-dashed rounded-xl">
              <div className="size-12 rounded-full bg-muted flex items-center justify-center mx-auto mb-3">
                <MessageSquare className="size-6 text-muted-foreground" />
              </div>
              <p className="text-sm font-medium text-foreground">No feedback found</p>
              <p className="text-xs text-muted-foreground mt-1">
                {search || filterHelpful
                  ? "Try adjusting your filters."
                  : "Viewers haven't submitted feedback yet."}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {visible.map((f) => (
                <div
                  key={f.id}
                  className="bg-card border border-border rounded-xl p-4 shadow-sm hover:shadow-md hover:border-primary/20 transition-all duration-200"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start gap-3">
                    {/* Avatar */}
                    <div
                      className={`size-10 rounded-full flex items-center justify-center font-bold text-sm shrink-0 ${getAvatarBg(f.viewer_name)}`}
                    >
                      {(f.viewer_name || "A")
                        .split(" ")
                        .slice(0, 2)
                        .map((n) => n[0])
                        .join("")
                        .toUpperCase()}
                    </div>

                    {/* Body */}
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-sm text-foreground">
                          {f.viewer_name || "Anonymous Reader"}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                            f.is_helpful
                              ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                              : "bg-rose-500/10 text-rose-600 dark:text-rose-400"
                          }`}
                        >
                          {f.is_helpful ? (
                            <ThumbsUp className="size-2.5" />
                          ) : (
                            <ThumbsDown className="size-2.5" />
                          )}
                          {f.is_helpful ? "Helpful" : "Needs Improvement"}
                        </span>
                        {f.rating && <StarRow rating={f.rating} />}
                      </div>

                      <p className="text-xs text-muted-foreground">
                        On article:{" "}
                        <span className="font-medium text-foreground">
                          {f.article_title || "Unknown article"}
                        </span>
                      </p>

                      {f.feedback_text && (
                        <p className="text-sm text-foreground/85 italic leading-relaxed line-clamp-3">
                          "{f.feedback_text}"
                        </p>
                      )}
                    </div>

                    {/* Right column */}
                    <div className="flex sm:flex-col items-center sm:items-end gap-3 shrink-0 pt-1 sm:pt-0">
                      <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                        <Clock className="size-3" />
                        {formatTimeAgo(f.created_at)}
                      </span>
                      <button
                        onClick={() => handleDelete(f.id)}
                        disabled={deleting === f.id}
                        className="p-1.5 rounded-md text-muted-foreground hover:text-rose-600 hover:bg-rose-500/10 transition-colors"
                        title="Delete feedback"
                      >
                        {deleting === f.id ? (
                          <Loader2 className="size-4 animate-spin" />
                        ) : (
                          <Trash2 className="size-4" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Pagination */}
          {pagination.pages > 1 && (
            <div className="flex items-center justify-between pt-2">
              <p className="text-xs text-muted-foreground">
                {pagination.total} total entries
              </p>
              <div className="flex items-center gap-2">
                <button
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="p-1.5 rounded-md border border-input bg-background hover:bg-muted transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="size-4" />
                </button>
                <span className="text-xs font-medium text-foreground px-2">
                  {page} / {pagination.pages}
                </span>
                <button
                  disabled={page >= pagination.pages}
                  onClick={() => setPage((p) => p + 1)}
                  className="p-1.5 rounded-md border border-input bg-background hover:bg-muted transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <ChevronRight className="size-4" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};

// ── Editorial Reviews tab ───────────────────────────────────────────────────

const EditorialReviewsTab = () => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState("");
  const [filterOutcome, setFilterOutcome] = useState("");
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ pages: 1, total: 0 });

  const fetch_ = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = { page, limit: 15 };
      if (filterOutcome) params.outcome = filterOutcome;
      const data = await listEditorialReviews(params);
      setItems(data.reviews ?? []);
      setPagination({ pages: data.pages ?? 1, total: data.total ?? 0 });
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [page, filterOutcome]);

  useEffect(() => { fetch_(); }, [fetch_]);

  const visible = items.filter((r) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      (r.article_title || "").toLowerCase().includes(q) ||
      (r.reviewer?.full_name || "").toLowerCase().includes(q) ||
      (r.review_note || "").toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="bg-card border border-border rounded-xl p-4 shadow-sm flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search by article, reviewer, or note…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-background border border-input rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
          />
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <SlidersHorizontal className="size-4 text-muted-foreground shrink-0" />
          <select
            value={filterOutcome}
            onChange={(e) => { setFilterOutcome(e.target.value); setPage(1); }}
            className="text-sm bg-background border border-input rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary/20 w-full sm:w-auto"
          >
            <option value="">All Outcomes</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
            <option value="changes_requested">Changes Requested</option>
          </select>
          <button
            onClick={fetch_}
            className="p-2 rounded-lg bg-background border border-input hover:bg-muted transition-colors"
            title="Refresh"
          >
            <RefreshCw className="size-4 text-muted-foreground" />
          </button>
        </div>
      </div>

      {loading && (
        <div className="flex flex-col gap-3 py-6">
          <Skeleton className="h-[140px] w-full rounded-xl" />
          <Skeleton className="h-[140px] w-full rounded-xl" />
          <Skeleton className="h-[140px] w-full rounded-xl" />
        </div>
      )}
      {error && !loading && (
        <div className="p-4 bg-rose-500/10 border border-rose-500/20 rounded-xl text-rose-600 text-sm text-center">
          {error}
        </div>
      )}

      {!loading && !error && (
        <>
          {visible.length === 0 ? (
            <div className="text-center py-16 bg-card border border-border border-dashed rounded-xl">
              <div className="size-12 rounded-full bg-muted flex items-center justify-center mx-auto mb-3">
                <ShieldCheck className="size-6 text-muted-foreground" />
              </div>
              <p className="text-sm font-medium text-foreground">No editorial reviews found</p>
              <p className="text-xs text-muted-foreground mt-1">
                {search || filterOutcome
                  ? "Try adjusting your filters."
                  : "No articles have been reviewed yet."}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {visible.map((r) => {
                const cfg = outcomeConfig[r.outcome] || outcomeConfig.approved;
                const OutcomeIcon = cfg.icon;
                return (
                  <div
                    key={r.id}
                    className="bg-card border border-border rounded-xl p-4 shadow-sm hover:shadow-md hover:border-primary/20 transition-all duration-200"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start gap-3">
                      {/* Avatar */}
                      <div
                        className={`size-10 rounded-full flex items-center justify-center font-bold text-sm shrink-0 ${getAvatarBg(r.reviewer?.full_name)}`}
                      >
                        {(r.reviewer?.full_name || "?")
                          .split(" ")
                          .slice(0, 2)
                          .map((n) => n[0])
                          .join("")
                          .toUpperCase()}
                      </div>

                      {/* Body */}
                      <div className="flex-1 min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-sm text-foreground">
                            {r.reviewer?.full_name || "Unknown Admin"}
                          </span>
                          <span className="text-[10px] text-muted-foreground px-1.5 py-0.5 bg-muted rounded font-medium inline-flex items-center gap-1">
                            <UserCheck className="size-3" />
                            {r.reviewer?.role || "admin"}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full ${cfg.cls}`}
                          >
                            <OutcomeIcon className="size-2.5" />
                            {cfg.label}
                          </span>
                          {r.rating && <StarRow rating={r.rating} />}
                        </div>

                        <p className="text-xs text-muted-foreground">
                          Article:{" "}
                          <span className="font-medium text-foreground">
                            {r.article_title || "Unknown article"}
                          </span>
                        </p>

                        {r.review_note && (
                          <p className="text-sm text-foreground/85 italic leading-relaxed line-clamp-3">
                            "{r.review_note}"
                          </p>
                        )}
                      </div>

                      {/* Right column */}
                      <div className="flex sm:flex-col items-center sm:items-end gap-3 shrink-0 pt-1 sm:pt-0">
                        <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                          <Clock className="size-3" />
                          {formatTimeAgo(r.created_at)}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {pagination.pages > 1 && (
            <div className="flex items-center justify-between pt-2">
              <p className="text-xs text-muted-foreground">
                {pagination.total} total reviews
              </p>
              <div className="flex items-center gap-2">
                <button
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="p-1.5 rounded-md border border-input bg-background hover:bg-muted transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="size-4" />
                </button>
                <span className="text-xs font-medium text-foreground px-2">
                  {page} / {pagination.pages}
                </span>
                <button
                  disabled={page >= pagination.pages}
                  onClick={() => setPage((p) => p + 1)}
                  className="p-1.5 rounded-md border border-input bg-background hover:bg-muted transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <ChevronRight className="size-4" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};

// ── Rating Distribution mini-chart ─────────────────────────────────────────

const RatingDistributionBar = ({ distribution }) => {
  if (!distribution) return null;
  const max = Math.max(...Object.values(distribution), 1);
  return (
    <div className="space-y-2">
      {[5, 4, 3, 2, 1].map((star) => {
        const count = distribution[String(star)] || 0;
        const pct = Math.round((count / max) * 100);
        return (
          <div key={star} className="flex items-center gap-3">
            <div className="flex items-center gap-1 w-10 shrink-0">
              <Star className="size-3 fill-amber-400 text-amber-400" />
              <span className="text-xs text-muted-foreground font-medium">{star}</span>
            </div>
            <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
              <div
                className="h-full bg-amber-400 rounded-full transition-all duration-500"
                style={{ width: `${pct}%` }}
              />
            </div>
            <span className="text-xs text-muted-foreground font-medium w-6 text-right shrink-0">
              {count}
            </span>
          </div>
        );
      })}
    </div>
  );
};

// ── Top-rated articles strip ─────────────────────────────────────────────────

const TopRatedArticles = ({ articles }) => {
  if (!articles?.length) return (
    <p className="text-xs text-muted-foreground text-center py-4">No rated articles yet.</p>
  );
  return (
    <div className="space-y-2">
      {articles.map((a, idx) => (
        <div
          key={a.article_id}
          className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-muted/50 transition-colors"
        >
          <span className="text-xs font-bold text-muted-foreground w-5 text-center shrink-0">
            #{idx + 1}
          </span>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-foreground truncate">{a.title}</p>
            <p className="text-xs text-muted-foreground">
              {a.feedback_count} review{a.feedback_count !== 1 ? "s" : ""}
            </p>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <Star className="size-3 fill-amber-400 text-amber-400" />
            <span className="text-xs font-bold text-foreground">{a.avg_rating}</span>
          </div>
        </div>
      ))}
    </div>
  );
};

// ── Main Feedback page ──────────────────────────────────────────────────────

const Feedback = () => {
  const [activeTab, setActiveTab] = useState("viewer");
  const [metrics, setMetrics] = useState(null);
  const [metricsLoading, setMetricsLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const data = await getMetricsFeedback();
        setMetrics(data);
      } catch { /* metrics failure is non-fatal */ }
      finally { setMetricsLoading(false); }
    };
    load();
  }, []);

  return (
    <div className="p-6 space-y-6 w-full max-w-[1600px] mx-auto animate-in fade-in duration-500">

      {/* Page header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Reviews &amp; Feedback
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Monitor viewer helpfulness ratings and admin editorial decisions across your knowledge base.
          </p>
        </div>
      </div>

      {/* Metric summary strip */}
      {metricsLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 w-full">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24 w-full rounded-xl" />
          ))}
        </div>
      ) : (
        <MetricStrip metrics={metrics} />
      )}

      {/* Main two-column layout */}
      <div className="grid grid-cols-1 xl:grid-cols-4 gap-6 items-start">

        {/* ── Left: Tab lists ── */}
        <div className="xl:col-span-3 space-y-4">
          {/* Tab switcher */}
          <div className="flex items-center gap-1 bg-muted p-1 rounded-lg w-fit">
            <button
              onClick={() => setActiveTab("viewer")}
              className={`inline-flex items-center gap-2 text-sm px-4 py-2 rounded-md font-medium transition-all ${
                activeTab === "viewer"
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <MessageSquare className="size-4" />
              Viewer Feedback
            </button>
            <button
              onClick={() => setActiveTab("editorial")}
              className={`inline-flex items-center gap-2 text-sm px-4 py-2 rounded-md font-medium transition-all ${
                activeTab === "editorial"
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <ShieldCheck className="size-4" />
              Admin Editorial Reviews
            </button>
          </div>

          {activeTab === "viewer" ? <ViewerFeedbackTab /> : <EditorialReviewsTab />}
        </div>

        {/* ── Right: Sidebar analytics ── */}
        <div className="xl:col-span-1 space-y-5">
          {/* Rating distribution */}
          <div className="bg-card border border-border rounded-xl p-5 shadow-sm">
            <div className="flex items-center gap-2 mb-4">
              <div className="p-2 rounded-lg bg-amber-500/10">
                <BarChart3 className="size-4 text-amber-500" />
              </div>
              <h3 className="font-semibold text-sm text-foreground">Rating Distribution</h3>
            </div>
            {metricsLoading ? (
              <div className="flex justify-center py-4">
                <Loader2 className="size-5 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <RatingDistributionBar distribution={metrics?.rating_distribution} />
            )}
          </div>

          {/* Editorial outcome breakdown */}
          {!metricsLoading && metrics && (
            <div className="bg-card border border-border rounded-xl p-5 shadow-sm">
              <div className="flex items-center gap-2 mb-4">
                <div className="p-2 rounded-lg bg-indigo-500/10">
                  <ShieldCheck className="size-4 text-indigo-500" />
                </div>
                <h3 className="font-semibold text-sm text-foreground">Editorial Outcomes</h3>
              </div>
              <div className="space-y-3">
                {[
                  { label: "Approved", value: metrics.approval_count, cfg: outcomeConfig.approved },
                  { label: "Rejected", value: metrics.rejection_count, cfg: outcomeConfig.rejected },
                  { label: "Changes Requested", value: metrics.changes_requested, cfg: outcomeConfig.changes_requested },
                ].map(({ label, value, cfg }) => {
                  const Icon = cfg.icon;
                  const total = (metrics.approval_count || 0) + (metrics.rejection_count || 0) + (metrics.changes_requested || 0);
                  const pct = total > 0 ? Math.round(((value || 0) / total) * 100) : 0;
                  return (
                    <div key={label} className="flex items-center gap-2">
                      <span className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full ${cfg.cls} w-36 shrink-0`}>
                        <Icon className="size-2.5" />
                        {label}
                      </span>
                      <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
                        <div className="h-full bg-primary/40 rounded-full" style={{ width: `${pct}%` }} />
                      </div>
                      <span className="text-xs font-bold text-foreground w-6 text-right shrink-0">{value ?? 0}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Top rated articles */}
          <div className="bg-card border border-border rounded-xl p-5 shadow-sm">
            <div className="flex items-center gap-2 mb-4">
              <div className="p-2 rounded-lg bg-emerald-500/10">
                <TrendingUp className="size-4 text-emerald-500" />
              </div>
              <h3 className="font-semibold text-sm text-foreground">Top Rated Articles</h3>
            </div>
            {metricsLoading ? (
              <div className="flex justify-center py-4">
                <Loader2 className="size-5 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <TopRatedArticles articles={metrics?.top_rated_articles} />
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Feedback;