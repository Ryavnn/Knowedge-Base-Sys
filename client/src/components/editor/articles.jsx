import { useEffect, useState } from "react";
import ArticlesCard from "./components/articlesCard";
import Nav from "./components/nav";
import ArticleMetricsModal from "./components/articleMetricsModal";
import { listArticles } from "@/services/articleServices";

const Articles = () => {
  const [articles, setArticles] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const [selectedArticleId, setSelectedArticleId] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const handleArticleClick = (article) => {
    setSelectedArticleId(article.slug || article.id);
    setIsModalOpen(true);
  };

  useEffect(() => {
    let active = true;

    const fetchArticles = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const data = await listArticles({ mine: true });
        if (active) {
          setArticles(Array.isArray(data) ? data : (data.articles ?? []));
        }
      } catch (err) {
        if (active) setError(err.message);
      } finally {
        if (active) setIsLoading(false);
      }
    };

    fetchArticles();
    return () => { active = false; };
  }, []);

  if (isLoading) return <p className="p-4">Loading articles...</p>;
  if (error) return <p className="p-4 text-red-500">Error: {error}</p>;

  return (
    <>
      <Nav data={articles} />
      <div className="h-auto p-4 w-full flex flex-wrap gap-4">
        {articles.length === 0 ? (
          <p>No articles found.</p>
        ) : (
          <ArticlesCard data={articles} onArticleClick={handleArticleClick} />
        )}
      </div>

      <ArticleMetricsModal
        articleId={selectedArticleId}
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
      />
    </>
  );
};

export default Articles;
