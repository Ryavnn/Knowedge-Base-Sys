import { useEffect, useState } from "react";
import {
  listArticles,
  approveArticle,
  rejectArticle,
} from "@/services/articleServices";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/authContext";

/**
 * ArticleReviews – Admin view of all articles pending review.
 * Admins can approve (publish) or reject (with optional note) articles.
 * Editors see this as a read-only list of pending articles.
 */
const ArticleReviews = () => {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";

  const [articles, setArticles] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionId, setActionId] = useState(null); // id of article being actioned
  const [rejectionNotes, setRejectionNotes] = useState({}); // { [id]: note string }
  const [rejectingId, setRejectingId] = useState(null); // id with note form open

  const fetchPending = async () => {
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
  };

  useEffect(() => {
    fetchPending();
  }, []);

  const handleApprove = async (article) => {
    setActionId(article.id);
    try {
      await approveArticle(article.id);
      await fetchPending();
    } catch (err) {
      setError(err.message);
    } finally {
      setActionId(null);
    }
  };

  const handleReject = async (article) => {
    setActionId(article.id);
    try {
      await rejectArticle(article.id, {
        rejection_note: rejectionNotes[article.id] || "",
      });
      setRejectingId(null);
      setRejectionNotes((prev) => ({ ...prev, [article.id]: "" }));
      await fetchPending();
    } catch (err) {
      setError(err.message);
    } finally {
      setActionId(null);
    }
  };

  if (isLoading)
    return <p className="p-6 text-muted-foreground">Loading reviews…</p>;
  if (error) return <p className="p-6 text-destructive">Error: {error}</p>;

  return (
    <div className="p-6 w-full">
      <h2 className="text-lg font-semibold mb-4">Articles Pending Review</h2>
      {articles.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          No articles awaiting review.
        </p>
      ) : (
        <div className="flex flex-col gap-4">
          {articles.map((article) => (
            <div
              key={article.id}
              className="p-4 border border-border rounded-xl bg-card shadow-xs"
            >
              {/* Header row */}
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <p className="font-semibold truncate">{article.title}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {article.article_type} · by {article.author?.full_name} ·
                    submitted{" "}
                    {new Date(article.updated_at).toLocaleDateString()}
                  </p>
                  {article.summary && (
                    <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
                      {article.summary}
                    </p>
                  )}
                </div>

                {isAdmin && (
                  <div className="flex gap-2 shrink-0">
                    <Button
                      size="sm"
                      className="bg-green-600 hover:bg-green-700 text-white"
                      disabled={actionId === article.id}
                      onClick={() => handleApprove(article)}
                    >
                      {actionId === article.id ? "Publishing…" : "Approve"}
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      disabled={actionId === article.id}
                      onClick={() =>
                        setRejectingId(
                          rejectingId === article.id ? null : article.id
                        )
                      }
                    >
                      Reject
                    </Button>
                  </div>
                )}
              </div>

              {/* Inline rejection note form */}
              {isAdmin && rejectingId === article.id && (
                <div className="mt-3 flex gap-2">
                  <input
                    type="text"
                    value={rejectionNotes[article.id] ?? ""}
                    onChange={(e) =>
                      setRejectionNotes((prev) => ({
                        ...prev,
                        [article.id]: e.target.value,
                      }))
                    }
                    placeholder="Optional rejection note for the editor…"
                    className="flex-1 text-sm border border-border rounded-lg px-3 py-1.5 bg-background focus:outline-none focus:ring-2 focus:ring-primary/20"
                  />
                  <Button
                    size="sm"
                    variant="destructive"
                    disabled={actionId === article.id}
                    onClick={() => handleReject(article)}
                  >
                    {actionId === article.id ? "Rejecting…" : "Confirm Reject"}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setRejectingId(null)}
                  >
                    Cancel
                  </Button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default ArticleReviews;