import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Star,
  Clock,
  CheckCircle2,
  AlertCircle,
  XCircle,
  ShieldCheck,
  ThumbsUp,
  ThumbsDown,
  MessageSquare,
  UserCheck,
  RefreshCw,
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { listFeedback, listEditorialReviews } from "@/services/feedbackServices";

const outcomeConfig = {
  approved: {
    label: "Approved for Publish",
    type: "success",
    icon: CheckCircle2,
    cls: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  },
  rejected: {
    label: "Rejected",
    type: "error",
    icon: XCircle,
    cls: "bg-rose-500/10 text-rose-600 dark:text-rose-400",
  },
  changes_requested: {
    label: "Changes Requested",
    type: "warning",
    icon: AlertCircle,
    cls: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
  },
};

const bgColors = [
  "bg-indigo-500/15 text-indigo-600 dark:text-indigo-400",
  "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
  "bg-amber-500/15 text-amber-600 dark:text-amber-400",
  "bg-rose-500/15 text-rose-600 dark:text-rose-400",
  "bg-cyan-500/15 text-cyan-600 dark:text-cyan-400",
  "bg-purple-500/15 text-purple-600 dark:text-purple-400",
];

const getAvatarBg = (name = "") => {
  const code = name?.charCodeAt(0) || 0;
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

const RecentReviews = () => {
  const [activeTab, setActiveTab] = useState("admin");

  const [adminReviews, setAdminReviews] = useState([]);
  const [viewerFeedback, setViewerFeedback] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [reviewsData, feedbackData] = await Promise.all([
        listEditorialReviews({ limit: 5 }),
        listFeedback({ limit: 5 }),
      ]);
      setAdminReviews(reviewsData.reviews ?? []);
      setViewerFeedback(feedbackData.feedback ?? []);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, []);

  const currentItems = activeTab === "admin" ? adminReviews : viewerFeedback;
  const viewMoreUrl =
    activeTab === "admin"
      ? "/admin-dash/reviews&feedback"
      : "/admin-dash/reviews&feedback";

  return (
    <div className="bg-card text-card-foreground border border-border rounded-xl p-5 shadow-sm w-full">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border mb-4">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="font-semibold text-base tracking-tight text-foreground">
              Reviews &amp; Reader Feedback
            </h3>
            {!loading && (
              <span className="text-xs px-2 py-0.5 rounded-full bg-primary/10 text-primary font-medium">
                {currentItems.length} recent
              </span>
            )}
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            Live from your knowledge base — admin editorial reviews and viewer ratings.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={loadData}
            title="Refresh"
            className="p-1.5 rounded-md text-muted-foreground hover:bg-muted transition-colors"
          >
            <RefreshCw className="size-3.5" />
          </button>
          <Link
            to={viewMoreUrl}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:text-primary/80 transition-colors group"
          >
            <span>View all</span>
            <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>
      </div>

      {/* Tab selector */}
      <div className="flex items-center gap-2 mb-4 bg-muted p-1 rounded-lg w-fit">
        <button
          onClick={() => setActiveTab("admin")}
          className={`inline-flex items-center gap-2 text-xs px-3 py-1.5 rounded-md font-medium transition-all ${
            activeTab === "admin"
              ? "bg-background text-foreground shadow-xs"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <ShieldCheck className="size-3.5" />
          <span>Admin Editorial</span>
          {!loading && (
            <span className="ml-1 text-[10px] px-1.5 py-0.5 rounded-full bg-primary/15 text-primary">
              {adminReviews.length}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab("viewer")}
          className={`inline-flex items-center gap-2 text-xs px-3 py-1.5 rounded-md font-medium transition-all ${
            activeTab === "viewer"
              ? "bg-background text-foreground shadow-xs"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <MessageSquare className="size-3.5" />
          <span>Viewer Ratings</span>
          {!loading && (
            <span className="ml-1 text-[10px] px-1.5 py-0.5 rounded-full bg-secondary text-secondary-foreground">
              {viewerFeedback.length}
            </span>
          )}
        </button>
      </div>

      {/* Loading */}
      {loading && (
          <div className="flex flex-col gap-4 py-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="w-full h-[72px] rounded-xl" />
            ))}
          </div>
      )}

      {/* Error */}
      {error && !loading && (
        <div className="p-3 bg-rose-500/10 border border-rose-500/20 rounded-lg text-rose-600 text-xs text-center">
          {error}
        </div>
      )}

      {/* Content */}
      {!loading && !error && (
        <div className="space-y-3">
          {currentItems.length === 0 && (
            <div className="text-center py-8">
              <p className="text-sm text-muted-foreground">
                {activeTab === "admin"
                  ? "No editorial reviews yet."
                  : "No viewer feedback yet."}
              </p>
            </div>
          )}

          {activeTab === "admin" &&
            adminReviews.map((review) => {
              const cfg = outcomeConfig[review.outcome] || outcomeConfig.approved;
              const OutcomeIcon = cfg.icon;
              const name = review.reviewer?.full_name || "Unknown Admin";
              return (
                <div
                  key={review.id}
                  className="p-3.5 rounded-lg border border-border/60 bg-background/50 hover:bg-muted/40 transition-all duration-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  {/* Left */}
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={`size-9 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${getAvatarBg(name)}`}
                    >
                      {name
                        .split(" ")
                        .slice(0, 2)
                        .map((n) => n[0])
                        .join("")
                        .toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-xs text-foreground truncate">
                          {name}
                        </span>
                        <span className="text-[10px] text-muted-foreground px-1.5 py-0.5 bg-muted rounded font-medium inline-flex items-center gap-1">
                          <UserCheck className="size-3" />
                          {review.reviewer?.role || "admin"}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground line-clamp-1">
                        Article:{" "}
                        <span className="font-medium text-foreground">
                          "{review.article_title || "Unknown"}"
                        </span>
                      </p>
                      {review.review_note && (
                        <p className="text-xs text-foreground/90 italic line-clamp-2">
                          "{review.review_note}"
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Right */}
                  <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-1.5 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-border/40">
                    {review.rating && <StarRow rating={review.rating} />}
                    <div className="flex items-center gap-2">
                      <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full inline-flex items-center gap-1 ${cfg.cls}`}>
                        <OutcomeIcon className="size-2.5" />
                        {cfg.label}
                      </span>
                      <span className="text-[11px] text-muted-foreground flex items-center gap-1">
                        <Clock className="size-3" />
                        {formatTimeAgo(review.created_at)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}

          {activeTab === "viewer" &&
            viewerFeedback.map((feedback) => {
              const name = feedback.viewer_name || "Anonymous Reader";
              return (
                <div
                  key={feedback.id}
                  className="p-3.5 rounded-lg border border-border/60 bg-background/50 hover:bg-muted/40 transition-all duration-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  {/* Left */}
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={`size-9 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${getAvatarBg(name)}`}
                    >
                      {name
                        .split(" ")
                        .slice(0, 2)
                        .map((n) => n[0])
                        .join("")
                        .toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-xs text-foreground truncate">
                          {name}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground line-clamp-1">
                        On article:{" "}
                        <span className="font-medium text-foreground">
                          "{feedback.article_title || "Unknown"}"
                        </span>
                      </p>
                      {feedback.feedback_text && (
                        <p className="text-xs text-foreground/90 italic line-clamp-2">
                          "{feedback.feedback_text}"
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Right */}
                  <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-1.5 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-border/40">
                    {feedback.rating && <StarRow rating={feedback.rating} />}
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-[10px] font-semibold px-2.5 py-0.5 rounded-full inline-flex items-center gap-1 ${
                          feedback.is_helpful
                            ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                            : "bg-rose-500/10 text-rose-600 dark:text-rose-400"
                        }`}
                      >
                        {feedback.is_helpful ? (
                          <>
                            <ThumbsUp className="size-2.5" /> Helpful
                          </>
                        ) : (
                          <>
                            <ThumbsDown className="size-2.5" /> Needs Improvement
                          </>
                        )}
                      </span>
                      <span className="text-[11px] text-muted-foreground flex items-center gap-1">
                        <Clock className="size-3" />
                        {formatTimeAgo(feedback.created_at)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
        </div>
      )}
    </div>
  );
};

export default RecentReviews;
