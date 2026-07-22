import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Star,
  Clock,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  ThumbsUp,
  ThumbsDown,
  MessageSquare,
  UserCheck,
  User,
} from "lucide-react";

const adminEditorialReviews = [
  {
    id: "admin-1",
    reviewer: "Sarah Jenkins",
    role: "Super Admin",
    avatarBg: "bg-indigo-500/15 text-indigo-600 dark:text-indigo-400",
    articleTitle: "Getting Started with API Authentication",
    status: "Approved for Publish",
    statusType: "success",
    rating: 5,
    comment:
      "Verified OAuth2 token refresh flows and security standards. Article is technically sound and ready for publishing.",
    timeAgo: "25m ago",
  },
  {
    id: "admin-2",
    reviewer: "Alex Rivera",
    role: "Content Admin",
    avatarBg: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
    articleTitle: "Deploying Microservices on Kubernetes",
    status: "Changes Requested",
    statusType: "warning",
    rating: 3,
    comment:
      "Great step-by-step guide, but section 3 must update Helm chart syntax to v1.28 before approval.",
    timeAgo: "2h ago",
  },
  {
    id: "admin-3",
    reviewer: "Marcus Vance",
    role: "Editor Admin",
    avatarBg: "bg-amber-500/15 text-amber-600 dark:text-amber-400",
    articleTitle: "Database Migration Best Practices",
    status: "Approved for Publish",
    statusType: "success",
    rating: 5,
    comment:
      "Zero-downtime migration strategy is thorough and well-explained. Approved.",
    timeAgo: "5h ago",
  },
];

const viewerHelpfulnessFeedback = [
  {
    id: "viewer-1",
    viewer: "John D.",
    viewerType: "Verified Viewer",
    avatarBg: "bg-purple-500/15 text-purple-600 dark:text-purple-400",
    articleTitle: "Troubleshooting SSO Login Timeouts",
    isHelpful: true,
    rating: 5,
    feedbackText:
      "This step-by-step fix resolved our production timeout issue in under 10 minutes. Extremely helpful!",
    timeAgo: "15m ago",
  },
  {
    id: "viewer-2",
    viewer: "Anonymous Reader",
    viewerType: "Guest Reader",
    avatarBg: "bg-slate-500/15 text-slate-600 dark:text-slate-400",
    articleTitle: "Setting up Webhooks Signature Verification",
    isHelpful: false,
    rating: 2,
    feedbackText:
      "The explanation is clear, but it lacks a complete Node.js code snippet for verifying payload signatures.",
    timeAgo: "1h ago",
  },
  {
    id: "viewer-3",
    viewer: "Claire M.",
    viewerType: "DevOps Engineer",
    avatarBg: "bg-cyan-500/15 text-cyan-600 dark:text-cyan-400",
    articleTitle: "Configuring TLS 1.3 Encryption Standards",
    isHelpful: true,
    rating: 5,
    feedbackText:
      "The clearest breakdown of modern cipher suites I've read. Saved our security team days of testing.",
    timeAgo: "3h ago",
  },
  {
    id: "viewer-4",
    viewer: "Robert K.",
    viewerType: "Developer",
    avatarBg: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
    articleTitle: "REST API Rate Limiting Best Practices",
    isHelpful: true,
    rating: 4,
    feedbackText:
      "Very practical Redis rate-limiter snippets. Worked straight out of the box.",
    timeAgo: "6h ago",
  },
];

const RecentReviews = () => {
  const [activeTab, setActiveTab] = useState("admin"); // 'admin' | 'viewer'

  const currentCount =
    activeTab === "admin"
      ? adminEditorialReviews.length
      : viewerHelpfulnessFeedback.length;

  const viewMoreDestination =
    activeTab === "admin"
      ? "/admin-dash/articles-tab"
      : "/admin-dash/reviews&feedback";

  return (
    <div className="bg-card text-card-foreground border border-border rounded-xl p-5 shadow-sm w-full">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border mb-4">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="font-semibold text-base tracking-tight text-foreground">
              Reviews & Reader Feedback
            </h3>
            <span className="text-xs px-2 py-0.5 rounded-full bg-primary/10 text-primary font-medium">
              {currentCount} recent
            </span>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            Switch between internal admin editorial reviews and external viewer helpfulness ratings
          </p>
        </div>

        {/* View More Link */}
        <Link
          to={viewMoreDestination}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:text-primary/80 transition-colors group shrink-0"
        >
          <span>View more</span>
          <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
        </Link>
      </div>

      {/* Tabs Selector */}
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
          <span>Admin Editorial Reviews</span>
          <span className="ml-1 text-[10px] px-1.5 py-0.2 rounded-full bg-primary/15 text-primary">
            {adminEditorialReviews.length}
          </span>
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
          <span>Viewer Helpfulness Ratings</span>
          <span className="ml-1 text-[10px] px-1.5 py-0.2 rounded-full bg-secondary text-secondary-foreground">
            {viewerHelpfulnessFeedback.length}
          </span>
        </button>
      </div>

      {/* Content Body */}
      {activeTab === "admin" ? (
        /* --- TAB 1: ADMIN EDITORIAL REVIEWS --- */
        <div className="space-y-3">
          {adminEditorialReviews.map((review) => (
            <div
              key={review.id}
              className="p-3.5 rounded-lg border border-border/60 bg-background/50 hover:bg-muted/40 transition-all duration-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              {/* Left Column */}
              <div className="flex items-start gap-3 min-w-0">
                <div
                  className={`size-9 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${review.avatarBg}`}
                >
                  {review.reviewer
                    .split(" ")
                    .map((n) => n[0])
                    .join("")}
                </div>

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-xs text-foreground truncate">
                      {review.reviewer}
                    </span>
                    <span className="text-[10px] text-muted-foreground px-1.5 py-0.5 bg-muted rounded font-medium inline-flex items-center gap-1">
                      <UserCheck className="size-3" /> {review.role}
                    </span>
                  </div>

                  <p className="text-xs text-muted-foreground line-clamp-1">
                    Article:{" "}
                    <span className="font-medium text-foreground">
                      "{review.articleTitle}"
                    </span>
                  </p>

                  <p className="text-xs text-foreground/90 italic line-clamp-2">
                    "{review.comment}"
                  </p>
                </div>
              </div>

              {/* Right Column */}
              <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-1.5 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-border/40">
                <div className="flex items-center gap-1">
                  {[...Array(5)].map((_, i) => (
                    <Star
                      key={i}
                      className={`size-3 ${
                        i < review.rating
                          ? "fill-amber-400 text-amber-400"
                          : "text-muted-foreground/30"
                      }`}
                    />
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <span
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded-full inline-flex items-center gap-1 ${
                      review.statusType === "success"
                        ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                        : "bg-amber-500/10 text-amber-600 dark:text-amber-400"
                    }`}
                  >
                    {review.statusType === "success" ? (
                      <CheckCircle2 className="size-2.5" />
                    ) : (
                      <AlertCircle className="size-2.5" />
                    )}
                    {review.status}
                  </span>

                  <span className="text-[11px] text-muted-foreground flex items-center gap-1">
                    <Clock className="size-3" />
                    {review.timeAgo}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        /* --- TAB 2: VIEWER HELPFULNESS FEEDBACK --- */
        <div className="space-y-3">
          {viewerHelpfulnessFeedback.map((feedback) => (
            <div
              key={feedback.id}
              className="p-3.5 rounded-lg border border-border/60 bg-background/50 hover:bg-muted/40 transition-all duration-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              {/* Left Column */}
              <div className="flex items-start gap-3 min-w-0">
                <div
                  className={`size-9 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${feedback.avatarBg}`}
                >
                  {feedback.viewer
                    .split(" ")
                    .map((n) => n[0])
                    .join("")}
                </div>

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-xs text-foreground truncate">
                      {feedback.viewer}
                    </span>
                    <span className="text-[10px] text-muted-foreground px-1.5 py-0.5 bg-muted rounded font-medium inline-flex items-center gap-1">
                      <User className="size-3" /> {feedback.viewerType}
                    </span>
                  </div>

                  <p className="text-xs text-muted-foreground line-clamp-1">
                    On Article:{" "}
                    <span className="font-medium text-foreground">
                      "{feedback.articleTitle}"
                    </span>
                  </p>

                  <p className="text-xs text-foreground/90 italic line-clamp-2">
                    "{feedback.feedbackText}"
                  </p>
                </div>
              </div>

              {/* Right Column */}
              <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-1.5 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-border/40">
                <div className="flex items-center gap-1">
                  {[...Array(5)].map((_, i) => (
                    <Star
                      key={i}
                      className={`size-3 ${
                        i < feedback.rating
                          ? "fill-amber-400 text-amber-400"
                          : "text-muted-foreground/30"
                      }`}
                    />
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <span
                    className={`text-[10px] font-semibold px-2.5 py-0.5 rounded-full inline-flex items-center gap-1 ${
                      feedback.isHelpful
                        ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                        : "bg-rose-500/10 text-rose-600 dark:text-rose-400"
                    }`}
                  >
                    {feedback.isHelpful ? (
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
                    {feedback.timeAgo}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default RecentReviews;
