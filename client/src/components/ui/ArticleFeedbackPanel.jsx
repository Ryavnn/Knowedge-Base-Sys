import { useState } from "react";
import {
  ThumbsUp,
  ThumbsDown,
  Star,
  Send,
  CheckCircle2,
  Loader2,
  MessageSquare,
} from "lucide-react";
import { submitFeedback } from "@/services/feedbackServices";

/**
 * ArticleFeedbackPanel
 * ─────────────────────
 * Embeds at the bottom of every article in the viewer.
 * Lets authenticated or anonymous users rate an article and leave a comment.
 */
const ArticleFeedbackPanel = ({ articleId }) => {
  const [step, setStep] = useState("idle"); // idle | form | submitting | done | error
  const [isHelpful, setIsHelpful] = useState(null); // true | false | null
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [feedbackText, setFeedbackText] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const handleVote = (helpful) => {
    setIsHelpful(helpful);
    setStep("form");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isHelpful === null) return;

    setStep("submitting");
    setErrorMsg("");

    try {
      await submitFeedback(articleId, {
        is_helpful: isHelpful,
        rating: rating > 0 ? rating : undefined,
        feedback_text: feedbackText.trim() || undefined,
      });
      setStep("done");
    } catch (err) {
      setErrorMsg(err.message || "Failed to submit feedback.");
      setStep("error");
    }
  };

  // ── Done state ─────────────────────────────────────────────────────────
  if (step === "done") {
    return (
      <div className="mt-12 pt-8 border-t border-border/40">
        <div className="flex flex-col items-center gap-3 py-6 text-center">
          <div className="size-12 rounded-full bg-emerald-500/10 flex items-center justify-center">
            <CheckCircle2 className="size-6 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="font-semibold text-foreground">Thanks for your feedback!</p>
          <p className="text-sm text-muted-foreground max-w-xs">
            Your rating helps us improve our knowledge base content.
          </p>
        </div>
      </div>
    );
  }

  // ── Idle state — just the two vote buttons ───────────────────────────────
  if (step === "idle") {
    return (
      <div className="mt-12 pt-8 border-t border-border/40">
        <div className="flex flex-col items-center gap-4 text-center">
          <div className="flex items-center gap-2 text-muted-foreground">
            <MessageSquare className="size-4" />
            <p className="text-sm font-medium">Was this article helpful?</p>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => handleVote(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-border bg-card text-sm font-medium text-foreground hover:bg-emerald-500/10 hover:text-emerald-600 hover:border-emerald-500/30 dark:hover:text-emerald-400 transition-all duration-200 shadow-sm hover:shadow-md"
            >
              <ThumbsUp className="size-4" />
              Yes, helpful
            </button>
            <button
              onClick={() => handleVote(false)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-border bg-card text-sm font-medium text-foreground hover:bg-rose-500/10 hover:text-rose-600 hover:border-rose-500/30 dark:hover:text-rose-400 transition-all duration-200 shadow-sm hover:shadow-md"
            >
              <ThumbsDown className="size-4" />
              Needs improvement
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ── Form state ──────────────────────────────────────────────────────────
  return (
    <div className="mt-12 pt-8 border-t border-border/40">
      <div className="max-w-lg mx-auto">
        <div className="flex items-center gap-2 mb-5">
          <MessageSquare className="size-4 text-muted-foreground" />
          <h3 className="text-sm font-semibold text-foreground">
            {isHelpful ? "Glad it was helpful!" : "Sorry to hear that."} Tell us more (optional).
          </h3>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Helpfulness indicator */}
          <div className="flex items-center gap-3">
            <span className="text-xs text-muted-foreground font-medium">Your vote:</span>
            <button
              type="button"
              onClick={() => setIsHelpful(true)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                isHelpful === true
                  ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/30 dark:text-emerald-400"
                  : "bg-card text-muted-foreground border-border hover:bg-muted"
              }`}
            >
              <ThumbsUp className="size-3" />
              Helpful
            </button>
            <button
              type="button"
              onClick={() => setIsHelpful(false)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                isHelpful === false
                  ? "bg-rose-500/10 text-rose-600 border-rose-500/30 dark:text-rose-400"
                  : "bg-card text-muted-foreground border-border hover:bg-muted"
              }`}
            >
              <ThumbsDown className="size-3" />
              Needs improvement
            </button>
          </div>

          {/* Star rating */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-foreground">
              Rating <span className="text-muted-foreground font-normal">(optional)</span>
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
                  aria-label={`Rate ${star} star${star > 1 ? "s" : ""}`}
                >
                  <Star
                    className={`size-6 transition-colors ${
                      star <= (hoverRating || rating)
                        ? "fill-amber-400 text-amber-400"
                        : "text-muted-foreground/30 hover:text-amber-300"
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

          {/* Comment */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-foreground">
              Comment <span className="text-muted-foreground font-normal">(optional)</span>
            </label>
            <textarea
              rows={3}
              value={feedbackText}
              onChange={(e) => setFeedbackText(e.target.value)}
              maxLength={1000}
              placeholder={
                isHelpful
                  ? "What did you find most useful?"
                  : "What could be improved or clarified?"
              }
              className="w-full px-3 py-2.5 bg-background border border-input rounded-xl text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all placeholder:text-muted-foreground/60"
            />
            <p className="text-right text-[10px] text-muted-foreground">
              {feedbackText.length}/1000
            </p>
          </div>

          {/* Error */}
          {step === "error" && errorMsg && (
            <p className="text-xs text-rose-600 dark:text-rose-400 bg-rose-500/10 px-3 py-2 rounded-lg">
              {errorMsg}
            </p>
          )}

          {/* Actions */}
          <div className="flex items-center justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={() => { setStep("idle"); setRating(0); setFeedbackText(""); setIsHelpful(null); }}
              className="px-4 py-2 text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-muted rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={step === "submitting"}
              className="inline-flex items-center gap-2 px-5 py-2 bg-primary text-primary-foreground text-sm font-medium rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
            >
              {step === "submitting" ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Send className="size-4" />
              )}
              {step === "submitting" ? "Submitting…" : "Submit Feedback"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ArticleFeedbackPanel;
