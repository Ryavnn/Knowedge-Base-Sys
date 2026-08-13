import { useState, useEffect, useCallback } from "react";
import {
  Search, FileText, CheckCircle2, XCircle, AlertCircle,
  Archive, Clock, Loader2, ChevronLeft, ChevronRight, Eye,
  RefreshCw, Star, X, ShieldCheck, User, Calendar
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import {
  listArticles, getArticle, approveArticle, rejectArticle, archiveArticle, requestChanges, getArticleVersions
} from "@/services/articleServices";
import { createEditorialReview } from "@/services/feedbackServices";

// ── Shared Config ──────────────────────────────────────────────────────────

const statusConfig = {
  published:         { label: "Published",     color: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" },
  pending_review:    { label: "Pending",       color: "bg-amber-500/10 text-amber-600 dark:text-amber-400" },
  changes_requested: { label: "Needs Changes", color: "bg-orange-500/10 text-orange-600 dark:text-orange-400" },
  draft:             { label: "Draft",         color: "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400" },
  rejected:          { label: "Rejected",      color: "bg-rose-500/10 text-rose-600 dark:text-rose-400" },
  archived:          { label: "Archived",      color: "bg-slate-500/10 text-slate-600 dark:text-slate-400" },
};

const typeConfig = {
  sop:     { label: "SOP",     color: "bg-cyan-500/10 text-cyan-600 dark:text-cyan-400" },
  faq:     { label: "FAQ",     color: "bg-purple-500/10 text-purple-600 dark:text-purple-400" },
  guide:   { label: "Guide",   color: "bg-blue-500/10 text-blue-600 dark:text-blue-400" },
  product: { label: "Product", color: "bg-pink-500/10 text-pink-600 dark:text-pink-400" },
};

const formatDate = (dateString) => {
  if (!dateString) return "—";
  return new Date(dateString).toLocaleDateString(undefined, {
    year: "numeric", month: "short", day: "numeric"
  });
};

const isStale = (article) => {
  if (article.status !== "published") return false;
  const targetDate = article.last_reviewed_at || article.published_at || article.updated_at;
  if (!targetDate) return false;
  const days = (Date.now() - new Date(targetDate).getTime()) / (1000 * 3600 * 24);
  return days >= 180;
};

// ── Article Review / Reading Modal ──────────────────────────────────────────

const ArticleReviewModal = ({ slug, isOpen, onClose, onSuccess }) => {
  const [article, setArticle] = useState(null);
  const [versions, setVersions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Review form state
  const [outcome, setOutcome] = useState("approved");
  const [reviewNote, setReviewNote] = useState("");
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen || !slug) return;
    const fetchArticle = async () => {
      setLoading(true);
      setError(null);
      try {
        const data = await getArticle(slug);
        setArticle(data);
        
        try {
          const vData = await getArticleVersions(data.id);
          setVersions(vData.versions || []);
        } catch(e) {
          console.error("Failed to fetch versions:", e);
        }

        // Reset form
        setOutcome("approved");
        setReviewNote("");
        setRating(0);
      } catch (err) {
        setError(err.message || "Failed to load article.");
      } finally {
        setLoading(false);
      }
    };
    fetchArticle();
  }, [isOpen, slug]);

  if (!isOpen) return null;

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      if (outcome === "approved") {
        await approveArticle(article.id);
      } else if (outcome === "rejected") {
        await rejectArticle(article.id, { rejection_note: reviewNote || undefined });
      } else if (outcome === "changes_requested") {
        await requestChanges(article.id, { review_note: reviewNote || undefined });
      }

      await createEditorialReview({
        article_id: article.id,
        outcome,
        review_note: reviewNote.trim() || undefined,
        rating: rating > 0 ? rating : undefined,
      });

      onSuccess();
    } catch (err) {
      setError(err.message || "Action failed.");
      setSubmitting(false); // only stop submitting on error to avoid flash
    }
  };

  const handleArchive = async () => {
    if (!confirm("Are you sure you want to archive this published article?")) return;
    setSubmitting(true);
    try {
      await archiveArticle(article.id);
      onSuccess();
    } catch (err) {
      setError(err.message || "Failed to archive.");
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="bg-card border border-border shadow-2xl rounded-2xl w-full max-w-6xl h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
        
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border bg-muted/30">
          <div className="flex items-center gap-3">
            <h2 className="text-lg font-bold text-foreground">
              {loading ? "Loading Article..." : article?.title || "Article Preview"}
            </h2>
            {!loading && article && (
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide ${statusConfig[article.status]?.color || "bg-muted text-muted-foreground"}`}>
                {statusConfig[article.status]?.label || article.status}
              </span>
            )}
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

          {/* Right Pane: Admin Tools & Metadata */}
          {!loading && article && (
            <div className="w-full lg:w-96 bg-muted/10 h-full overflow-y-auto p-6 flex flex-col gap-6">
              
              {/* Metadata Box */}
              <div className="bg-card border border-border rounded-xl p-4 space-y-3 shadow-sm">
                <h3 className="font-semibold text-sm border-b border-border pb-2">Properties</h3>
                
                <div className="flex justify-between items-center text-sm">
                  <span className="text-muted-foreground">Type</span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide ${typeConfig[article.article_type]?.color || "bg-muted text-foreground"}`}>
                    {typeConfig[article.article_type]?.label || article.article_type}
                  </span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-muted-foreground">Product</span>
                  <span className="font-medium text-foreground">{article.product?.name || "—"}</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-muted-foreground">Category</span>
                  <span className="font-medium text-foreground">{article.category?.name || "—"}</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-muted-foreground">Published</span>
                  <span className="font-medium text-foreground">{formatDate(article.published_at)}</span>
                </div>
              </div>

              {/* Action Box: Pending Review */}
              {article.status === "pending_review" && (
                <form onSubmit={handleSubmitReview} className="bg-card border border-border shadow-sm rounded-xl p-4 space-y-4">
                  <h3 className="font-semibold text-sm text-foreground flex items-center gap-2 border-b border-border pb-2">
                    <ShieldCheck className="size-4 text-primary" />
                    Editorial Review
                  </h3>
                  
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-foreground">Decision</label>
                    <div className="flex flex-wrap gap-2">
                      {["approved", "rejected", "changes_requested"].map((o) => {
                        const colors = o === "approved" ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/30 dark:text-emerald-400"
                                    : o === "rejected" ? "bg-rose-500/10 text-rose-600 border-rose-500/30 dark:text-rose-400"
                                    : "bg-amber-500/10 text-amber-600 border-amber-500/30 dark:text-amber-400";
                        return (
                          <button
                            key={o}
                            type="button"
                            onClick={() => setOutcome(o)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                              outcome === o ? colors : "bg-background text-muted-foreground border-border hover:bg-muted"
                            }`}
                          >
                            {o === "approved" ? "Approve" : o === "rejected" ? "Reject" : "Request Changes"}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-foreground">Quality Rating (Optional)</label>
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setRating(star === rating ? 0 : star)}
                          onMouseEnter={() => setHoverRating(star)}
                          onMouseLeave={() => setHoverRating(0)}
                          className="focus:outline-none transition-transform hover:scale-110"
                        >
                          <Star className={`size-5 transition-colors ${
                            star <= (hoverRating || rating) ? "fill-amber-400 text-amber-400" : "text-muted-foreground/30"
                          }`} />
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-foreground">Review Note (Optional)</label>
                    <textarea
                      rows={3}
                      value={reviewNote}
                      onChange={(e) => setReviewNote(e.target.value)}
                      placeholder="Add notes for the editor..."
                      className="w-full px-3 py-2 text-sm bg-muted/40 border border-input rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-primary/20"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className={`w-full flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg transition-all shadow-sm disabled:opacity-50 ${
                      outcome === "approved" ? "bg-emerald-600 text-white hover:bg-emerald-700"
                    : outcome === "rejected" ? "bg-destructive text-destructive-foreground hover:bg-destructive/90"
                    : "bg-amber-500 text-white hover:bg-amber-600"
                    }`}
                  >
                    {submitting ? <Loader2 className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />}
                    {submitting ? "Processing..." : outcome === "approved" ? "Publish Article" : outcome === "rejected" ? "Reject Article" : "Request Changes"}
                  </button>
                </form>
              )}

              {/* Action Box: Published (Archive Option) */}
              {article.status === "published" && (
                <div className="bg-card border border-border shadow-sm rounded-xl p-4 space-y-3">
                  <h3 className="font-semibold text-sm text-foreground flex items-center gap-2 border-b border-border pb-2">
                    <Archive className="size-4 text-muted-foreground" />
                    Archive Article
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    This article is currently live. Archiving will hide it from viewers.
                  </p>
                  <button
                    onClick={handleArchive}
                    disabled={submitting}
                    className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-destructive/10 text-destructive border border-destructive/20 text-sm font-medium rounded-lg hover:bg-destructive/20 transition-all disabled:opacity-50"
                  >
                    {submitting ? <Loader2 className="size-4 animate-spin" /> : <Archive className="size-4" />}
                    {submitting ? "Archiving..." : "Archive Article"}
                  </button>
                </div>
              )}

              {/* Version History Box */}
              {versions.length > 0 && (
                <div className="bg-card border border-border rounded-xl p-4 space-y-3 shadow-sm">
                  <h3 className="font-semibold text-sm flex items-center gap-2 border-b border-border pb-2 text-foreground">
                    <Clock className="size-4 text-primary" />
                    Version History
                  </h3>
                  <div className="space-y-3 max-h-48 overflow-y-auto pr-2">
                    {[...versions].reverse().map((v) => (
                      <div key={v.id} className="flex flex-col gap-1 text-sm border-l-2 border-primary/40 pl-3 py-1">
                        <div className="flex items-center justify-between">
                          <span className="font-medium text-foreground">v{v.version_number}</span>
                          <span className="text-[10px] text-muted-foreground">{formatDate(v.created_at)}</span>
                        </div>
                        {v.change_summary && (
                          <p className="text-xs text-muted-foreground italic truncate" title={v.change_summary}>
                            "{v.change_summary}"
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ── Main ArticlesAdmin Component ──────────────────────────────────────────────

const ArticlesAdmin = () => {
  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  // Pagination & Filters
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");

  // Modal state
  const [previewSlug, setPreviewSlug] = useState(null);

  const fetchArticles = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await listArticles({
        page,
        limit: 15,
        q: search || undefined,
        status: statusFilter || undefined,
        type: typeFilter || undefined,
      });
      setArticles(data.articles ?? []);
      setTotalPages(data.pages ?? 1);
      setTotalCount(data.total ?? 0);
    } catch (err) {
      setError(err.message || "Failed to load articles");
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter, typeFilter]);

  useEffect(() => {
    fetchArticles();
  }, [fetchArticles]);

  // Reset page when filters change
  const handleSearchChange = (e) => { setSearch(e.target.value); setPage(1); };
  const handleStatusChange = (e) => { setStatusFilter(e.target.value); setPage(1); };
  const handleTypeChange   = (e) => { setTypeFilter(e.target.value); setPage(1); };

  const handleModalSuccess = () => {
    setPreviewSlug(null);
    fetchArticles(); // reload data table
  };

  return (
    <div className="p-6 space-y-6 w-full max-w-[1600px] mx-auto animate-in fade-in duration-500 relative">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              All Articles
            </h1>
            {!loading && (
              <span className="px-2.5 py-0.5 rounded-full bg-primary/10 text-primary text-xs font-semibold">
                {totalCount} total
              </span>
            )}
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            Manage, review, and organize knowledge base content across the system.
          </p>
        </div>
        
        <button
          onClick={fetchArticles}
          className="inline-flex items-center gap-2 px-3 py-2 bg-background border border-input text-sm font-medium rounded-lg hover:bg-muted transition-colors self-start sm:self-auto"
        >
          <RefreshCw className={`size-4 text-muted-foreground ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Toolbar: Search & Filters */}
      <div className="bg-card border border-border rounded-xl p-4 shadow-sm flex flex-col md:flex-row gap-4 items-center justify-between">
        <div className="relative w-full md:w-96">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search articles by title or summary..."
            value={search}
            onChange={handleSearchChange}
            className="w-full pl-9 pr-4 py-2 bg-background border border-input rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
          />
        </div>
        
        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          <select
            value={statusFilter}
            onChange={handleStatusChange}
            className="text-sm bg-background border border-input rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary/20 flex-1 md:flex-none"
          >
            <option value="">All Statuses</option>
            <option value="draft">Drafts</option>
            <option value="pending_review">Pending Review</option>
            <option value="changes_requested">Changes Requested</option>
            <option value="published">Published</option>
            <option value="rejected">Rejected</option>
            <option value="archived">Archived</option>
          </select>
          
          <select
            value={typeFilter}
            onChange={handleTypeChange}
            className="text-sm bg-background border border-input rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary/20 flex-1 md:flex-none"
          >
            <option value="">All Types</option>
            <option value="sop">SOP</option>
            <option value="faq">FAQ</option>
            <option value="guide">Guide</option>
            <option value="product">Product</option>
          </select>
        </div>
      </div>

      {/* States */}
      {loading && articles.length === 0 ? (
        <div className="flex flex-col gap-2 p-6">
          <Skeleton className="h-10 w-full rounded-md" />
          <Skeleton className="h-10 w-full rounded-md" />
          <Skeleton className="h-10 w-full rounded-md" />
          <Skeleton className="h-10 w-full rounded-md" />
          <Skeleton className="h-10 w-full rounded-md" />
        </div>
      ) : error ? (
        <div className="p-4 bg-rose-500/10 border border-rose-500/20 rounded-xl text-rose-600 text-sm text-center">
          {error}
        </div>
      ) : articles.length === 0 ? (
        <div className="text-center py-20 bg-card border border-border border-dashed rounded-xl">
          <div className="size-12 rounded-full bg-muted flex items-center justify-center mx-auto mb-3">
            <FileText className="size-6 text-muted-foreground" />
          </div>
          <p className="text-sm font-medium text-foreground">No articles found</p>
          <p className="text-xs text-muted-foreground mt-1">
            Try adjusting your search or filters.
          </p>
        </div>
      ) : (
        <>
          {/* Data Table */}
          <div className="bg-card border border-border rounded-xl shadow-sm overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-muted/50 border-b border-border text-xs text-muted-foreground uppercase tracking-wider">
                <tr>
                  <th className="px-5 py-3 font-medium">Article</th>
                  <th className="px-5 py-3 font-medium">Status & Type</th>
                  <th className="px-5 py-3 font-medium">Author</th>
                  <th className="px-5 py-3 font-medium">Updated</th>
                  <th className="px-5 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {articles.map((article) => {
                  const stale = isStale(article);
                  return (
                    <tr key={article.id} className="hover:bg-muted/30 transition-colors">
                      
                      <td className="px-5 py-3 align-top min-w-[250px] max-w-[400px]">
                        <p className="font-semibold text-foreground truncate">{article.title}</p>
                        <p className="text-xs text-muted-foreground truncate">{article.slug}</p>
                        {stale && (
                          <div className="mt-1.5 inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                            <AlertCircle className="size-3" /> Overdue for review
                          </div>
                        )}
                      </td>
                      
                      <td className="px-5 py-3 align-top whitespace-nowrap">
                        <div className="flex flex-col gap-1.5 items-start">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide ${statusConfig[article.status]?.color || "bg-muted text-muted-foreground"}`}>
                            {statusConfig[article.status]?.label || article.status}
                          </span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium uppercase tracking-wide ${typeConfig[article.article_type]?.color || "bg-muted text-foreground"}`}>
                            {typeConfig[article.article_type]?.label || article.article_type}
                          </span>
                        </div>
                      </td>
                      
                      <td className="px-5 py-3 align-top whitespace-nowrap">
                        <p className="font-medium text-foreground">{article.author?.full_name || "Unknown"}</p>
                        <p className="text-xs text-muted-foreground">v{article.version}</p>
                      </td>
                      
                      <td className="px-5 py-3 align-top whitespace-nowrap text-muted-foreground">
                        {formatDate(article.updated_at)}
                      </td>
                      
                      <td className="px-5 py-3 align-top text-right">
                        <button
                          onClick={() => setPreviewSlug(article.slug)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-secondary text-secondary-foreground text-xs font-medium rounded-lg hover:bg-secondary/80 transition-colors"
                        >
                          <Eye className="size-3.5" />
                          {article.status === "pending_review" ? "Read & Review" : "View"}
                        </button>
                      </td>
                      
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-2">
              <p className="text-xs text-muted-foreground">
                Showing page {page} of {totalPages}
              </p>
              <div className="flex items-center gap-2">
                <button
                  disabled={page <= 1}
                  onClick={() => setPage(p => p - 1)}
                  className="p-1.5 rounded-md border border-input bg-background hover:bg-muted transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="size-4" />
                </button>
                <button
                  disabled={page >= totalPages}
                  onClick={() => setPage(p => p + 1)}
                  className="p-1.5 rounded-md border border-input bg-background hover:bg-muted transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <ChevronRight className="size-4" />
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Review Modal */}
      <ArticleReviewModal 
        slug={previewSlug} 
        isOpen={!!previewSlug}
        onClose={() => setPreviewSlug(null)}
        onSuccess={handleModalSuccess}
      />

    </div>
  );
};

export default ArticlesAdmin;