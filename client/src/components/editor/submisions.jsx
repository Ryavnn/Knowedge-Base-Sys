import { useEffect, useState } from "react";
import { listArticles } from "@/services/articleServices";

/**
 * Submissions – shows the editor's own articles currently in "pending_review".
 * Editors can track status but cannot approve/reject (that is admin-only).
 */
const Submisions = () => {
  const [submissions, setSubmissions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const controller = new AbortController();

    listArticles({ status: "pending_review", mine: true })
      .then((data) => {
        if (!controller.signal.aborted) {
          setSubmissions(data.articles ?? []);
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(err.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });

    return () => controller.abort();
  }, []);

  if (isLoading)
    return <p className="p-6 text-muted-foreground">Loading submissions…</p>;
  if (error) return <p className="p-6 text-destructive">Error: {error}</p>;

  return (
    <div className="p-6 w-full">
      <h2 className="text-lg font-semibold mb-4">Pending Submissions</h2>
      {submissions.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          No articles awaiting review.
        </p>
      ) : (
        <div className="flex flex-col gap-3">
          {submissions.map((article) => (
            <div
              key={article.id}
              className="flex items-center justify-between p-4 border border-border rounded-xl bg-card shadow-xs"
            >
              <div className="flex-1 min-w-0 pr-4">
                <p className="font-semibold truncate">{article.title}</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {article.article_type} · submitted{" "}
                  {new Date(article.updated_at).toLocaleDateString()}
                </p>
              </div>
              <span className="shrink-0 text-xs font-semibold px-2.5 py-1 rounded-full bg-yellow-100 text-yellow-700">
                Pending Review
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default Submisions;