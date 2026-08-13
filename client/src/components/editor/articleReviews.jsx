import { useEffect, useState, useCallback } from "react";
import {
  listArticles,
  approveArticle,
  rejectArticle,
} from "@/services/articleServices";
import {
  createEditorialReview,
  getArticleReviews,
} from "@/services/feedbackServices";
import { useAuth } from "@/hooks/authContext";
import {
  CheckCircle2,
  XCircle,
  AlertCircle,
  Clock,
  Star,
  ChevronDown,
  ChevronUp,
  Loader2,
  FileText,
  ShieldCheck,
  MessageSquare,
  RefreshCw,
  ThumbsUp,
  ThumbsDown,
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

// ── Shared helpers ───────────────────────────────────────────────────────────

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

const StarRow = ({ rating }) => (
  <div className="flex items-center gap-0.5">
    {[1, 2, 3, 4, 5].map((i) => (
      <Star
        key={i}
        className={`size-3 ${
          i <= (rating || 0)
            ? "fill-amber-400 text-amber-400"
            : "text-muted-foreground/25"
        }`}
      />
    ))}
  </div>
);

const formatDate = (d) =>
  d ? new Date(d).toLocaleDateString(undefined, { dateStyle: "medium" }) : "—";

// ── ReviewsPanel: shows editorial reviews for a single article ───────────────

const ReviewsPanel = ({ articleId }) => {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const data = await getArticleReviews(articleId);
        setReviews(data.reviews ?? []);
      } catch { /* non-fatal */ }
      finally { setLoading(false); }
    };
    load();
  }, [articleId]);

  if (loading)
    return (
      <div className="flex items-center gap-2 text-xs text-muted-foreground py-2 pl-2">
        <Loader2 className="size-3 animate-spin" /> Loading reviews…
      </div>
    );

  if (reviews.length === 0)
    return (
      <p className="text-xs text-muted-foreground py-2 pl-2">
        No editorial reviews recorded yet.
      </p>
    );

  return (
    <div className="space-y-2 pt-1">
      {reviews.map((r) => {
        const cfg = outcomeConfig[r.outcome] || outcomeConfig.approved;
        const Icon = cfg.icon;
        return (
          <div
            key={r.id}
            className="flex flex-col gap-1.5 p-3 rounded-lg bg-muted/40 border border-border/50"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-foreground">
                {r.reviewer?.full_name || "Admin"}
              </span>
              <span
                className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full ${cfg.cls}`}
              >
                <Icon className="size-2.5" />
                {cfg.label}
              </span>
              {r.rating && <StarRow rating={r.rating} />}
              <span className="text-[10px] text-muted-foreground ml-auto flex items-center gap-1">
                <Clock className="size-3" />
                {formatDate(r.created_at)}
              </span>
            </div>
            {r.review_note && (
              <p className="text-xs text-foreground/80 italic leading-relaxed">
                "{r.review_note}"
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
};

// ── Approve / Reject modal form (admin) ──────────────────────────────────────

const ReviewActionForm = ({ article, onSuccess, onCancel }) => {
  const [outcome, setOutcome] = useState("approved"); // approved | rejected | changes_requested
  const [reviewNote, setReviewNote] = useState("");
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");

    try {
      // 1. Perform the workflow action (approve / reject)
      if (outcome === "approved") {
        await approveArticle(article.id);
      } else if (outcome === "rejected") {
        await rejectArticle(article.id, {
          rejection_note: reviewNote || undefined,
        });
      }
      // For changes_requested we just log the review without changing status
      // (the article stays pending_review so the editor can revise)

      // 2. Record the editorial review entry
      await createEditorialReview({
        article_id: article.id,
        outcome,
        review_note: reviewNote.trim() || undefined,
        rating: rating > 0 ? rating : undefined,
      });

      onSuccess();
    } catch (err) {
      setError(err.message || "Action failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="mt-3 p-4 rounded-xl bg-background border border-border shadow-sm space-y-4 animate-in slide-in-from-top-2 duration-200"
    >
      <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
        <ShieldCheck className="size-4 text-primary" />
        Editorial Review — {article.title}
      </h4>

      {/* Outcome selector */}
      <div className="space-y-1.5">
        <label className="text-xs font-medium text-foreground">Decision</label>
        <div className="flex flex-wrap gap-2">
          {["approved", "rejected", "changes_requested"].map((o) => {
            const cfg = outcomeConfig[o];
            const Icon = cfg.icon;
            return (
              <button
                key={o}
                type="button"
                onClick={() => setOutcome(o)}
                className={`inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg border transition-all ${
                  outcome === o
                    ? `${cfg.cls} border-current`
                    : "bg-card text-muted-foreground border-border hover:bg-muted"
                }`}
              >
                <Icon className="size-3.5" />
                {cfg.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Star rating */}
      <div className="space-y-1.5">
        <label className="text-xs font-medium text-foreground">
          Quality Rating{" "}
          <span className="text-muted-foreground font-normal">(optional)</span>
        </label>
        <div className="flex items-center gap-1">
          {[1, 2, 3, 4, 5].map((star) => (
            <button
              key={star}
              type="button"
              onClick={() => setRating(star === rating ? 0 : star)}
              onMouseEnter={() => setHoverRating(star)}
              onMouseLeave={() => setHoverRating(0)}
              className="transition-transform hover:scale-110 focus:outline-none"
            >
              <Star
                className={`size-5 transition-colors ${
                  star <= (hoverRating || rating)
                    ? "fill-amber-400 text-amber-400"
                    : "text-muted-foreground/30"
                }`}
              />
            </button>
          ))}
          {rating > 0 && (
            <span className="ml-2 text-xs text-muted-foreground">
              {["", "Poor", "Fair", "Good", "Great", "Excellent"][rating]}
            </span>
          )}
        </div>
      </div>

      {/* Review note */}
      <div className="space-y-1.5">
        <label className="text-xs font-medium text-foreground">
          Review Note{" "}
          <span className="text-muted-foreground font-normal">(optional)</span>
        </label>
        <textarea
          rows={3}
          value={reviewNote}
          onChange={(e) => setReviewNote(e.target.value)}
          maxLength={2000}
          placeholder={
            outcome === "approved"
              ? "Anything the editor should know about this approval…"
              : outcome === "rejected"
              ? "Explain why this article was rejected…"
              : "Describe what changes are needed before approval…"
          }
          className="w-full px-3 py-2 bg-muted/30 border border-input rounded-xl text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all placeholder:text-muted-foreground/60"
        />
      </div>

      {error && (
        <p className="text-xs text-rose-600 dark:text-rose-400 bg-rose-500/10 px-3 py-2 rounded-lg">
          {error}
        </p>
      )}

      <div className="flex items-center justify-end gap-2 pt-1">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-muted rounded-lg transition-colors"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={submitting}
          className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
            outcome === "approved"
              ? "bg-emerald-600 text-white hover:bg-emerald-700"
              : outcome === "rejected"
              ? "bg-destructive text-destructive-foreground hover:bg-destructive/90"
              : "bg-amber-500 text-white hover:bg-amber-600"
          }`}
        >
          {submitting ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <CheckCircle2 className="size-4" />
          )}
          {submitting
            ? "Processing…"
            : outcome === "approved"
            ? "Approve & Publish"
            : outcome === "rejected"
            ? "Reject Article"
            : "Request Changes"}
        </button>
      </div>
    </form>
  );
};

// ── Main ArticleReviews component ─────────────────────────────────────────────

const ArticleReviews = () => {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";

  const [articles, setArticles] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionId, setActionId] = useState(null); // article being actioned
  const [expandedReviews, setExpandedReviews] = useState({}); // { [id]: bool }

  const fetchPending = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await listArticles({ status: "pending_review" });
      setArticles(data.articles ?? []);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => { fetchPending(); }, [fetchPending]);

  const toggleReviews = (id) =>
    setExpandedReviews((prev) => ({ ...prev, [id]: !prev[id] }));

  const handleActionSuccess = () => {
    setActionId(null);
    fetchPending();
  };

  if (isLoading)
    return (
        <div className="flex flex-col gap-2 p-6">
          <Skeleton className="h-10 w-full rounded-md" />
          <Skeleton className="h-10 w-full rounded-md" />
          <Skeleton className="h-10 w-full rounded-md" />
          <Skeleton className="h-10 w-full rounded-md" />
          <Skeleton className="h-10 w-full rounded-md" />
        </div>
    );

  if (error)
    return (
      <div className="p-6">
        <div className="p-4 bg-rose-500/10 border border-rose-500/20 rounded-xl text-rose-600 text-sm text-center">
          {error}
        </div>
      </div>
    );

  return (
    <div className="p-6 space-y-5 w-full max-w-[1600px] mx-auto animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {isAdmin ? "Articles Pending Review" : "Pending Reviews"}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            {isAdmin
              ? "Approve, reject or request changes on submitted articles."
              : "Articles awaiting admin review before publishing."}
          </p>
        </div>
        <button
          onClick={fetchPending}
          className="inline-flex items-center gap-2 px-3 py-2 bg-background border border-input rounded-lg text-sm font-medium hover:bg-muted transition-colors self-start sm:self-auto"
        >
          <RefreshCw className="size-4" />
          Refresh
        </button>
      </div>

      {articles.length === 0 ? (
        <div className="text-center py-16 bg-card border border-border border-dashed rounded-xl">
          <div className="size-12 rounded-full bg-muted flex items-center justify-center mx-auto mb-3">
            <FileText className="size-6 text-muted-foreground" />
          </div>
          <p className="text-sm font-medium text-foreground">No articles awaiting review</p>
          <p className="text-xs text-muted-foreground mt-1">
            All submissions have been processed.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {articles.map((article) => (
            <div
              key={article.id}
              className="bg-card border border-border rounded-xl p-5 shadow-sm hover:shadow-md hover:border-primary/20 transition-all duration-200"
            >
              {/* Article header */}
              <div className="flex items-start justify-between gap-4 mb-3">
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1.5">
                    <span className="px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 text-[10px] font-semibold uppercase tracking-wide flex items-center gap-1">
                      <Clock className="size-3" />
                      Pending Review
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-secondary text-secondary-foreground text-[10px] font-medium capitalize">
                      {article.article_type}
                    </span>
                  </div>
                  <h3 className="font-semibold text-foreground text-base truncate">
                    {article.title}
                  </h3>
                  <p className="text-xs text-muted-foreground mt-1">
                    By{" "}
                    <span className="font-medium text-foreground">
                      {article.author?.full_name || "Unknown"}
                    </span>{" "}
                    · Submitted {formatDate(article.updated_at)}
                  </p>
                  {article.summary && (
                    <p className="text-sm text-muted-foreground mt-2 line-clamp-2">
                      {article.summary}
                    </p>
                  )}
                </div>

                {/* Admin action button */}
                {isAdmin && actionId !== article.id && (
                  <button
                    onClick={() => setActionId(article.id)}
                    className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground text-sm font-medium rounded-lg hover:bg-primary/90 transition-colors shadow-sm shrink-0"
                  >
                    <ShieldCheck className="size-4" />
                    Review
                  </button>
                )}
              </div>

              {/* Admin review form (expands inline) */}
              {isAdmin && actionId === article.id && (
                <ReviewActionForm
                  article={article}
                  onSuccess={handleActionSuccess}
                  onCancel={() => setActionId(null)}
                />
              )}

              {/* Toggle past editorial reviews */}
              <div className="mt-3 pt-3 border-t border-border/50">
                <button
                  onClick={() => toggleReviews(article.id)}
                  className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors font-medium"
                >
                  <MessageSquare className="size-3.5" />
                  {expandedReviews[article.id] ? "Hide" : "Show"} past reviews
                  {expandedReviews[article.id] ? (
                    <ChevronUp className="size-3.5" />
                  ) : (
                    <ChevronDown className="size-3.5" />
                  )}
                </button>

                {expandedReviews[article.id] && (
                  <div className="mt-2">
                    <ReviewsPanel articleId={article.id} />
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default ArticleReviews;