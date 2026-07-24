import { useState, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import Tiptap from "../ui/TipTap";
import EditorNav from "./editorNav";
import { getArticle, updateArticle, submitArticle } from "@/services/articleServices";

/**
 * EditArticle – loads an article by its slug (passed via router state or
 * the `slug` query param) and lets the editor update or submit it.
 *
 * Router state expected: { articleId, slug }
 */
const EditArticle = () => {
  const location = useLocation();
  const navigate = useNavigate();

  const { articleId, slug } = location.state || {};

  const [article, setArticle] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [actionError, setActionError] = useState(null);
  const [savedStatus, setSavedStatus] = useState(null);

  // Load the article on mount
  useEffect(() => {
    if (!slug) {
      setLoadError("No article selected. Please go back and choose an article to edit.");
      return;
    }
    getArticle(slug)
      .then(setArticle)
      .catch((err) => setLoadError(err.message));
  }, [slug]);

  const handleSave = async ({ title, summary, content, articleType, productId, categoryId }) => {
    setActionError(null);
    setIsSaving(true);
    try {
      await updateArticle(articleId, { title, summary, content, article_type: articleType, product_id: productId, category_id: categoryId });
      setSavedStatus("draft");
    } catch (err) {
      setActionError(err.message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleSubmit = async ({ title, summary, content, articleType, productId, categoryId }) => {
    setActionError(null);
    setIsSubmitting(true);
    try {
      // Save latest changes first, then submit
      await updateArticle(articleId, { title, summary, content, article_type: articleType, product_id: productId, category_id: categoryId });
      await submitArticle(articleId);
      setSavedStatus("submitted");
      setTimeout(() => navigate("/editor-dash/articles"), 1200);
    } catch (err) {
      setActionError(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loadError) {
    return (
      <div className="p-6 text-destructive">
        <p>{loadError}</p>
        <button
          className="mt-4 text-sm underline text-muted-foreground"
          onClick={() => navigate("/editor-dash/articles")}
        >
          ← Back to articles
        </button>
      </div>
    );
  }

  if (!article) {
    return <p className="p-6 text-muted-foreground">Loading article…</p>;
  }

  return (
    <div className="w-full flex flex-col gap-4 p-6 max-w-6xl mx-auto">
      <EditorNav status={savedStatus === "submitted" ? "pending_review" : article.status} />
      {savedStatus === "submitted" && (
        <div className="px-4 py-2 bg-green-50 border border-green-200 text-green-700 rounded-lg text-sm">
          ✓ Article submitted for review! Redirecting…
        </div>
      )}
      {savedStatus === "draft" && !isSubmitting && (
        <div className="px-4 py-2 bg-blue-50 border border-blue-200 text-blue-700 rounded-lg text-sm">
          ✓ Changes saved.
        </div>
      )}
      <Tiptap
        initialTitle={article.title}
        initialSummary={article.summary ?? ""}
        initialContent={article.content}
        initialArticleType={article.article_type}
        initialProductId={article.product_id}
        initialCategoryId={article.category_id}
        onSave={handleSave}
        onSubmit={handleSubmit}
        isSaving={isSaving}
        isSubmitting={isSubmitting}
        uploadError={actionError}
      />
    </div>
  );
};

export default EditArticle;