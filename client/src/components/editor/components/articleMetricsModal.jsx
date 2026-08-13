import { useState, useEffect } from "react";
import { 
  Loader2, X, Activity, Star, ThumbsUp, ThumbsDown, Clock, TrendingUp,
  User, Calendar, FileText
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { getArticle } from "@/services/articleServices";
import { getArticleFeedback } from "@/services/feedbackServices";

// Helper to format dates
const formatDate = (dateStr) => {
  if (!dateStr) return "—";
  return new Date(dateStr).toLocaleDateString("en-US", {
    month: "short", day: "numeric", year: "numeric"
  });
};

const ArticleMetricsModal = ({ selectedArticle, isOpen, onClose }) => {
  const [article, setArticle] = useState(null);
  const [metrics, setMetrics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!isOpen || !selectedArticle) return;
    
    let active = true;
    const loadData = async () => {
      setLoading(true);
      setError(null);
      try {
        const artData = await getArticle(selectedArticle.slug || selectedArticle.id);
        const metricsData = await getArticleFeedback(selectedArticle.id);
        
        if (active) {
          setArticle(artData);
          setMetrics(metricsData);
        }
      } catch (err) {
        if (active) setError(err.message || "Failed to load article metrics.");
      } finally {
        if (active) setLoading(false);
      }
    };
    
    loadData();
    return () => { active = false; };
  }, [isOpen, selectedArticle]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="bg-card border border-border shadow-2xl rounded-2xl w-full max-w-6xl h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
        
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border bg-muted/30 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-primary/10 text-primary rounded-lg">
              <Activity className="size-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-foreground">
                {loading ? "Loading..." : article?.title || "Article Preview & Metrics"}
              </h2>
              {!loading && article && (
                <p className="text-xs text-muted-foreground uppercase tracking-wider font-semibold">
                  Status: {article.status}
                </p>
              )}
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full hover:bg-muted text-muted-foreground transition-colors"
          >
            <X className="size-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-hidden flex flex-col lg:flex-row">
          
          {/* Left Pane: Article Content Reader */}
          <div className="flex-1 h-full overflow-y-auto p-6 lg:p-10 border-r border-border">
            {loading ? (
              <div className="max-w-3xl mx-auto space-y-6">
                <Skeleton className="h-10 w-3/4 rounded-lg" />
                <Skeleton className="h-6 w-full rounded-lg" />
                <div className="space-y-3 pt-6">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <Skeleton key={i} className="h-4 w-full rounded" />
                  ))}
                </div>
              </div>
            ) : error ? (
              <div className="p-4 bg-rose-500/10 border border-rose-500/20 rounded-xl text-rose-600 text-sm text-center">
                {error}
              </div>
            ) : (
              <div className="max-w-3xl mx-auto space-y-6">
                <div>
                  <h1 className="text-3xl font-bold text-foreground mb-4">{article.title}</h1>
                  <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground border-b border-border pb-6">
                    <span className="flex items-center gap-1.5"><User className="size-4" /> {article.author?.full_name || "Unknown"}</span>
                    <span className="flex items-center gap-1.5"><Calendar className="size-4" /> Last updated: {formatDate(article.updated_at)}</span>
                    <span className="flex items-center gap-1.5"><FileText className="size-4" /> v{article.version}</span>
                  </div>
                </div>
                
                {article.summary && (
                  <div className="p-4 bg-muted/50 rounded-xl border border-border/50 text-foreground italic">
                    {article.summary}
                  </div>
                )}

                <div 
                  className="prose prose-sm dark:prose-invert max-w-none text-foreground/90"
                  dangerouslySetInnerHTML={{ __html: article.content }}
                />
              </div>
            )}
          </div>

          {/* Right Pane: Metrics & Feedback */}
          {loading ? (
            <div className="w-full lg:w-[400px] bg-muted/10 h-full p-6 flex flex-col gap-6 shrink-0">
              <Skeleton className="h-6 w-1/2 rounded" />
              <div className="grid grid-cols-2 gap-3">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-24 w-full rounded-xl" />
                ))}
              </div>
              <Skeleton className="h-6 w-1/2 rounded mt-2" />
              <div className="flex flex-col gap-3">
                {Array.from({ length: 3 }).map((_, i) => (
                  <Skeleton key={i} className="h-20 w-full rounded-xl" />
                ))}
              </div>
            </div>
          ) : !error && article ? (
            <div className="w-full lg:w-[400px] bg-muted/10 h-full overflow-y-auto p-6 flex flex-col gap-6 shrink-0">
              
              <h3 className="font-semibold text-sm border-b border-border pb-2 text-foreground">
                Performance Metrics
              </h3>

              {/* Stats Grid (2x2) */}
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-card border border-border rounded-xl p-3 flex flex-col justify-center items-center gap-1 shadow-sm">
                  <span className="text-muted-foreground text-[11px] uppercase tracking-wider font-semibold">Total Feedback</span>
                  <span className="text-2xl font-bold text-foreground">{metrics?.stats?.total_feedback || 0}</span>
                </div>
                
                <div className="bg-card border border-border rounded-xl p-3 flex flex-col justify-center items-center gap-1 shadow-sm">
                  <span className="text-muted-foreground text-[11px] uppercase tracking-wider font-semibold">Helpful Rating</span>
                  <div className="flex items-center gap-1.5">
                    <TrendingUp className="size-4 text-emerald-500" />
                    <span className="text-2xl font-bold text-foreground">{metrics?.stats?.helpful_pct || 0}%</span>
                  </div>
                </div>

                <div className="bg-card border border-border rounded-xl p-3 flex gap-3 justify-center items-center shadow-sm">
                  <div className="flex flex-col items-center">
                    <ThumbsUp className="size-3 text-emerald-500 mb-1" />
                    <span className="font-bold text-base text-emerald-600">{metrics?.stats?.helpful_count || 0}</span>
                  </div>
                  <div className="h-8 w-px bg-border"></div>
                  <div className="flex flex-col items-center">
                    <ThumbsDown className="size-3 text-rose-500 mb-1" />
                    <span className="font-bold text-base text-rose-600">{metrics?.stats?.unhelpful_count || 0}</span>
                  </div>
                </div>

                <div className="bg-card border border-border rounded-xl p-3 flex flex-col justify-center items-center gap-1 shadow-sm">
                  <span className="text-muted-foreground text-[11px] uppercase tracking-wider font-semibold">Avg Rating</span>
                  <div className="flex items-center gap-1">
                    <Star className="size-4 text-amber-400 fill-amber-400" />
                    <span className="text-2xl font-bold text-foreground">
                      {metrics?.stats?.avg_rating ? Number(metrics.stats.avg_rating).toFixed(1) : "—"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Feedback List */}
              <div className="flex flex-col gap-3">
                <h3 className="font-semibold text-sm border-b border-border pb-2 text-foreground mt-2">
                  Recent Reader Feedback
                </h3>
                
                {!metrics?.feedback || metrics.feedback.length === 0 ? (
                  <p className="text-muted-foreground text-xs italic py-6 text-center bg-card rounded-xl border border-border shadow-sm">
                    No reader feedback or metrics at this time.
                  </p>
                ) : (
                  <div className="flex flex-col gap-3">
                    {metrics.feedback.map((fb) => (
                      <div key={fb.id} className="p-3 rounded-xl border border-border bg-card flex gap-3 items-start shadow-sm hover:shadow transition-shadow">
                        <div className="mt-0.5 shrink-0">
                          {fb.is_helpful ? (
                            <div className="p-1.5 bg-emerald-500/10 rounded-full">
                              <ThumbsUp className="size-3 text-emerald-600" />
                            </div>
                          ) : (
                            <div className="p-1.5 bg-rose-500/10 rounded-full">
                              <ThumbsDown className="size-3 text-rose-600" />
                            </div>
                          )}
                        </div>
                        
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between mb-1.5">
                            {fb.rating ? (
                              <div className="flex items-center">
                                {Array.from({ length: 5 }).map((_, i) => (
                                  <Star 
                                    key={i} 
                                    className={`size-3 ${i < fb.rating ? "text-amber-400 fill-amber-400" : "text-muted stroke-muted"}`} 
                                  />
                                ))}
                              </div>
                            ) : <div></div>}
                            <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                              <Clock className="size-2.5" />
                              {new Date(fb.created_at).toLocaleDateString()}
                            </span>
                          </div>
                          
                          {fb.feedback_text ? (
                            <p className="text-xs text-foreground leading-relaxed">{fb.feedback_text}</p>
                          ) : (
                            <p className="text-xs text-muted-foreground italic">No written comment.</p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

            </div>
          ) : null}
        </div>

      </div>
    </div>
  );
};

export default ArticleMetricsModal;
