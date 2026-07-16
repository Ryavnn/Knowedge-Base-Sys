import { useEffect, useState } from "react";
import ArticlesCard from "./components/articlesCard";
import Nav from "./components/nav";
import { getToken } from "@/utils/auth";

const BASE_URL = "http://127.0.0.1:5000/api/v1/";

const Articles = () => {
  const [articles, setArticles] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const controller = new AbortController();

    const fetchArticles = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const token = getToken();

        const response = await fetch(`${BASE_URL}articles`, {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          signal: controller.signal,
        });

        if (response.status === 401) {
          throw new Error("Unauthorized — please log in again.");
        }
        if (response.status === 403) {
          throw new Error("You don't have permission to view these articles.");
        }
        if (!response.ok) {
          const body = await response.json().catch(() => null);
          throw new Error(
            body?.message || `Request failed (${response.status})`,
          );
        }

        const data = await response.json();
        setArticles(Array.isArray(data) ? data : (data.articles ?? []));
      } catch (err) {
        if (err.name !== "AbortError") {
          setError(err.message);
        }
      } finally {
        setIsLoading(false);
      }
    };

    fetchArticles();
    return () => controller.abort();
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
          <ArticlesCard data={articles} />
        )}
      </div>
    </>
  );
};

export default Articles;
