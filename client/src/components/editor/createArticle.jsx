import { useState } from "react";
import { useNavigate } from "react-router-dom";
import Tiptap from "../ui/TipTap";
import EditorNav from "./editorNav";
import { createArticle } from "@/services/articleServices";

const CreateArticle = () => {
  const navigate = useNavigate();
  const [isSaving, setIsSaving] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(null);
  // After create we hold the new article id so submit can call /submit on it
  const [createdArticleId, setCreatedArticleId] = useState(null);
  const [savedStatus, setSavedStatus] = useState(null); // 'draft' | 'submitted'

  const handleSave = async ({ title, summary, content, articleType, productId, categoryId }) => {
    setError(null);
    if (!title) return setError("Please enter a title before saving.");
    if (!content || content === "<p></p>")
      return setError("Please write some content before saving.");

    setIsSaving(true);
    try {
      const result = await createArticle({
        title,
        content,
        article_type: articleType,
        summary,
        product_id: productId,
        category_id: categoryId,
      });
      setCreatedArticleId(result.id);
      setSavedStatus("draft");
    } catch (err) {
      setError(err.message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleSubmit = async ({ title, summary, content, articleType, productId, categoryId }) => {
    setError(null);
    // If not yet saved, create first then submit
    let articleId = createdArticleId;
    if (!articleId) {
      if (!title) return setError("Please enter a title before submitting.");
      if (!content || content === "<p></p>")
        return setError("Please write some content before submitting.");
      setIsSubmitting(true);
      try {
        const result = await createArticle({
          title,
          content,
          article_type: articleType,
          summary,
          product_id: productId,
          category_id: categoryId,
        });
        articleId = result.id;
        setCreatedArticleId(result.id);
      } catch (err) {
        setError(err.message);
        setIsSubmitting(false);
        return;
      }
    } else {
      setIsSubmitting(true);
    }

    try {
      const { submitArticle } = await import("@/services/articleServices");
      await submitArticle(articleId);
      setSavedStatus("submitted");
      // Navigate back to articles list after short delay
      setTimeout(() => navigate("/editor-dash/articles"), 1200);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="w-full flex flex-col gap-4 p-6 max-w-6xl mx-auto">
      <EditorNav status={savedStatus === "submitted" ? "pending_review" : "draft"} />
      {savedStatus === "submitted" && (
        <div className="px-4 py-2 bg-green-50 border border-green-200 text-green-700 rounded-lg text-sm">
          ✓ Article submitted for review! Redirecting…
        </div>
      )}
      {savedStatus === "draft" && !isSubmitting && (
        <div className="px-4 py-2 bg-blue-50 border border-blue-200 text-blue-700 rounded-lg text-sm">
          ✓ Draft saved successfully.
        </div>
      )}
      <Tiptap
        onSave={handleSave}
        onSubmit={handleSubmit}
        isSaving={isSaving}
        isSubmitting={isSubmitting}
        uploadError={error}
      />
    </div>
  );
};

export default CreateArticle;