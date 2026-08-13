import { useState, useEffect } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { Separator } from "@/components/ui/separator";
import { Calendar, User, Tag, ArrowLeft, ArrowRight } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import ArticleFeedbackPanel from "@/components/ui/ArticleFeedbackPanel";
import { BASE_URL } from "@/config";

const ArticleDisplay = () => {
  const [searchParams] = useSearchParams();
  const slug = searchParams.get("slug");
  const navigate = useNavigate();
  
  const [article, setArticle] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  const [processedContent, setProcessedContent] = useState("");
  const [headings, setHeadings] = useState([]);
  const [activeId, setActiveId] = useState("");

  // Parse HTML for headings when article loads
  useEffect(() => {
    if (article?.content) {
      const parser = new DOMParser();
      const doc = parser.parseFromString(article.content, 'text/html');
      const hElements = Array.from(doc.querySelectorAll('h2, h3'));
      const newHeadings = [];
      
      hElements.forEach((el, index) => {
        const id = el.id || `heading-${index}`;
        el.id = id;
        newHeadings.push({
          id,
          text: el.textContent,
          level: el.tagName.toLowerCase()
        });
      });
      
      setHeadings(newHeadings);
      setProcessedContent(doc.body.innerHTML);
    } else {
      setHeadings([]);
      setProcessedContent("");
    }
  }, [article]);

  // Set up intersection observer for active heading
  useEffect(() => {
    if (headings.length === 0) return;
    
    // Give DOM a tick to paint the new processedContent
    const timer = setTimeout(() => {
      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              setActiveId(entry.target.id);
            }
          });
        },
        { rootMargin: "0px 0px -80% 0px" }
      );

      headings.forEach((h) => {
        const element = document.getElementById(h.id);
        if (element) observer.observe(element);
      });

      return () => observer.disconnect();
    }, 100);

    return () => clearTimeout(timer);
  }, [headings, processedContent]);

  useEffect(() => {
    const fetchArticle = async () => {
      if (!slug) {
        setError("No article selected. Search for an article to begin reading.");
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);
      
      try {
        const token = localStorage.getItem("token");
        const headers = {};
        if (token) {
            headers["Authorization"] = `Bearer ${token}`;
        }

        const res = await fetch(`${BASE_URL}/api/v1/articles/${slug}`, {
          headers
        });
        
        if (!res.ok) {
          if (res.status === 401 || res.status === 403 || res.status === 422) {
            throw new Error("You do not have permission to view this article. Please log in.");
          }
          throw new Error("Article not found or could not be loaded.");
        }
        
        const data = await res.json();
        setArticle(data);
      } catch (err) {
        console.error("Error fetching article:", err);
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchArticle();
  }, [slug]);

  if (loading) {
    return (
      <div className="w-full max-w-4xl mx-auto py-12 px-4 sm:px-6 lg:px-8 space-y-8">
        <Skeleton className="h-14 w-3/4 rounded-xl" />
        <div className="flex gap-4">
          <Skeleton className="h-6 w-24 rounded-full" />
          <Skeleton className="h-6 w-24 rounded-full" />
        </div>
        <div className="space-y-4 pt-8">
          <Skeleton className="h-6 w-full rounded" />
          <Skeleton className="h-6 w-full rounded" />
          <Skeleton className="h-6 w-5/6 rounded" />
          <Skeleton className="h-6 w-4/6 rounded" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center w-full h-[60vh] p-8 text-center">
        <div className="bg-destructive/10 p-4 rounded-full mb-4">
          <Tag className="size-10 text-destructive" />
        </div>
        <h2 className="text-xl font-bold text-foreground mb-2">Oops!</h2>
        <p className="text-muted-foreground">{error}</p>
        <button 
          onClick={() => navigate("/")}
          className="mt-6 px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm font-medium hover:bg-primary/90 transition-colors"
        >
          Go back home
        </button>
      </div>
    );
  }

  if (!article) return null;

  return (
    <div className="flex w-full max-w-7xl mx-auto">
      <div className="flex-1 flex flex-col p-8 max-w-4xl mx-auto">
        {/* Article Header */}
        <div className="mb-8">
          <div className="flex items-center gap-2 mb-4">
            <span className="px-2.5 py-1 rounded-full bg-primary/10 text-primary text-xs font-semibold uppercase tracking-wider">
              {article.article_type}
            </span>
            {article.tags?.map(tag => (
              <span key={tag} className="px-2.5 py-1 rounded-full bg-secondary text-secondary-foreground text-xs">
                {tag}
              </span>
            ))}
          </div>
          
          <h1 className="text-4xl font-extrabold text-foreground tracking-tight mb-4 leading-tight">
            {article.title}
          </h1>
          
          {article.summary && (
            <p className="text-lg text-muted-foreground mb-6 leading-relaxed">
              {article.summary}
            </p>
          )}
          
          <div className="flex flex-wrap items-center gap-6 text-sm text-muted-foreground">
            <div className="flex items-center gap-2">
              <User className="size-4" />
              <span className="font-medium text-foreground">{article.author?.full_name || "System Admin"}</span>
            </div>
            <div className="flex items-center gap-2">
              <Calendar className="size-4" />
              <span>
                Updated on {new Date(article.updated_at || article.published_at).toLocaleDateString(undefined, {
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric'
                })}
              </span>
            </div>
          </div>
        </div>

        <Separator className="my-2 border-border/60" />

        <div 
          className="prose prose-slate dark:prose-invert prose-headings:font-bold prose-h2:text-2xl prose-h2:mt-8 prose-h2:mb-4 prose-p:leading-relaxed prose-p:text-muted-foreground prose-a:text-primary hover:prose-a:text-primary/80 prose-img:rounded-xl prose-img:shadow-md prose-img:my-8 max-w-none w-full"
          dangerouslySetInnerHTML={{ __html: processedContent || article.content }}
        />
        
        {/* Article Navigation */}
        {(article.previous_article || article.next_article) && (
          <div className="mt-12 mb-8 pt-8 border-t border-border/60 flex flex-col sm:flex-row gap-4 items-stretch justify-between">
            {article.previous_article ? (
              <button
                onClick={() => navigate(`/viewer-page?slug=${article.previous_article.slug}`)}
                className="flex-1 flex flex-col items-start p-4 rounded-xl border border-border/60 bg-card hover:bg-muted/50 transition-colors text-left group"
              >
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 flex items-center gap-1">
                  <ArrowLeft className="size-3 transition-transform group-hover:-translate-x-1" /> Previous
                </span>
                <span className="text-sm font-medium text-foreground line-clamp-2">
                  {article.previous_article.title}
                </span>
              </button>
            ) : <div className="flex-1" />}
            
            {article.next_article ? (
              <button
                onClick={() => navigate(`/viewer-page?slug=${article.next_article.slug}`)}
                className="flex-1 flex flex-col items-end p-4 rounded-xl border border-border/60 bg-card hover:bg-muted/50 transition-colors text-right group"
              >
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 flex items-center gap-1">
                  Next <ArrowRight className="size-3 transition-transform group-hover:translate-x-1" />
                </span>
                <span className="text-sm font-medium text-foreground line-clamp-2">
                  {article.next_article.title}
                </span>
              </button>
            ) : <div className="flex-1" />}
          </div>
        )}
        
        {/* End of article — viewer feedback */}
        <ArticleFeedbackPanel articleId={article.id} />
      </div>

      {/* Table of Contents Right Sidebar */}
      {headings.length > 0 && (
        <div className="hidden xl:block w-64 shrink-0 p-8 pt-12 sticky top-0 h-screen overflow-y-auto border-l border-border/40">
          <h4 className="font-semibold text-xs tracking-wider uppercase text-muted-foreground mb-4">On this page</h4>
          <ul className="space-y-2.5 text-sm">
            {headings.map(h => (
              <li key={h.id} className={`${h.level === 'h3' ? 'ml-4' : ''}`}>
                <a 
                  href={`#${h.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    document.getElementById(h.id)?.scrollIntoView({ behavior: 'smooth' });
                    setActiveId(h.id);
                  }}
                  className={`block transition-colors hover:text-primary ${
                    activeId === h.id 
                      ? 'text-primary font-medium border-l-2 border-primary pl-3 -ml-[2px]' 
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {h.text}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

export default ArticleDisplay;
