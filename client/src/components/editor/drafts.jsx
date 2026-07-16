import { useEffect, useState } from "react";
import { listArticles, submitArticle } from "@/services/articleServices";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";

const Drafts = () => {
  const [drafts, setDrafts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [submittingId, setSubmittingId] = useState(null);
  const navigate = useNavigate();

  const fetchDrafts = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await listArticles({ status: "draft" });
      setDrafts(data.articles ?? []);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchDrafts();
  }, []);

  const handleEdit = (article) => {
    navigate("/editor-dash/edit-article", {
      state: { articleId: article.id, slug: article.slug },
    });
  };

  const handleSubmit = async (article) => {
    setSubmittingId(article.id);
    try {
      await submitArticle(article.id);
      // Refresh list after submit
      await fetchDrafts();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmittingId(null);
    }
  };

  if (isLoading) return <p className="p-6 text-muted-foreground">Loading drafts…</p>;
  if (error) return <p className="p-6 text-destructive">Error: {error}</p>;

  return (
    <div className="p-6 w-full">
      <h2 className="text-lg font-semibold mb-4">My Drafts</h2>
      {drafts.length === 0 ? (
        <p className="text-muted-foreground text-sm">No drafts yet.</p>
      ) : (
        <div className="flex flex-col gap-3">
          {drafts.map((article) => (
            <div
              key={article.id}
              className="flex items-center justify-between p-4 border border-border rounded-xl bg-card shadow-xs"
            >
              <div className="flex-1 min-w-0 pr-4">
                <p className="font-semibold truncate">{article.title}</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {article.article_type} · last updated{" "}
                  {new Date(article.updated_at).toLocaleDateString()}
                </p>
                {article.rejection_note && (
                  <p className="text-xs text-red-500 mt-1">
                    Rejection note: {article.rejection_note}
                  </p>
                )}
              </div>
              <div className="flex gap-2 shrink-0">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleEdit(article)}
                >
                  Edit
                </Button>
                <Button
                  size="sm"
                  disabled={submittingId === article.id}
                  onClick={() => handleSubmit(article)}
                >
                  {submittingId === article.id ? "Submitting…" : "Submit"}
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default Drafts;