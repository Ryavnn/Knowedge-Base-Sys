import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import {
  Loader2,
  FilePlus,
  FileEdit,
  Send,
  AlertCircle,
  CheckCircle2,
  XCircle,
  Clock,
  Star,
  ArrowRight,
  TrendingUp,
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { getEditorDashboard } from "@/services/articleServices";
import MetricsCard from "@/components/admin/metricsCard";
import { Button } from "@/components/ui/button";

// ── Helpers ──────────────────────────────────────────────────────────────────

const relativeTime = (dateStr) => {
  if (!dateStr) return "";
  const now = Date.now();
  const then = new Date(dateStr).getTime();
  const diffMs = now - then;
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  const weeks = Math.floor(days / 7);
  if (weeks < 5) return `${weeks}w ago`;
  const months = Math.floor(days / 30);
  return `${months}mo ago`;
};

const formatMonthLabel = (key) => {
  if (!key) return "";
  const [year, month] = key.split("-");
  const date = new Date(Number(year), Number(month) - 1);
  return date.toLocaleString("default", { month: "short" });
};

const statusConfig = {
  changes_requested: {
    label: "Changes Requested",
    cls: "bg-orange-500/10 text-orange-600 border border-orange-500/20",
  },
  rejected: {
    label: "Rejected",
    cls: "bg-rose-500/10 text-rose-600 border border-rose-500/20",
  },
  draft: {
    label: "Stale Draft",
    cls: "bg-indigo-500/10 text-indigo-600 border border-indigo-500/20",
  },
};

const priorityDot = {
  high: "bg-rose-500",
  medium: "bg-orange-500",
  low: "bg-blue-500",
};

const activityConfig = {
  published: { icon: CheckCircle2, color: "text-emerald-500", verb: "Published" },
  changes_requested: { icon: AlertCircle, color: "text-orange-500", verb: "Changes requested on" },
  rejected: { icon: XCircle, color: "text-rose-500", verb: "Rejected" },
  submitted: { icon: Send, color: "text-blue-500", verb: "Submitted" },
  created: { icon: FilePlus, color: "text-indigo-500", verb: "Created draft" },
  archived: { icon: Clock, color: "text-muted-foreground", verb: "Archived" },
};

const pipelineColors = {
  draft: "bg-indigo-500",
  pending_review: "bg-amber-500",
  changes_requested: "bg-orange-500",
  published: "bg-emerald-500",
  rejected: "bg-rose-500",
  archived: "bg-zinc-400",
};

const pipelineLabels = {
  draft: "Draft",
  pending_review: "Pending",
  changes_requested: "Changes",
  published: "Published",
  rejected: "Rejected",
  archived: "Archived",
};

// ── Custom Tooltip for BarChart ───────────────────────────────────────────────

const ChartTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-popover text-popover-foreground border border-border p-3 rounded-xl shadow-xl text-xs space-y-1.5 backdrop-blur-md min-w-[130px]">
      <p className="font-semibold border-b border-border pb-1.5 text-foreground">{label}</p>
      {payload.map((entry, i) => (
        <div key={i} className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="size-2 rounded-full shrink-0" style={{ backgroundColor: entry.color }} />
            <span className="text-muted-foreground capitalize">{entry.name}</span>
          </div>
          <span className="font-bold text-foreground">{entry.value}</span>
        </div>
      ))}
    </div>
  );
};

// ── Main Component ────────────────────────────────────────────────────────────

const EditorOverview = () => {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const result = await getEditorDashboard();
        if (active) setData(result);
      } catch (e) {
        if (active) setError(e.message || "Failed to load dashboard.");
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => { active = false; };
  }, []);

  if (loading) {
    return (
      <div className="p-6 space-y-6 w-full max-w-[1600px] mx-auto">
        {/* Metric Cards Skeleton */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4 w-full">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-[120px] w-full rounded-xl" />
          ))}
        </div>
        {/* Row 2 Skeleton */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Skeleton className="h-[300px] w-full rounded-xl lg:col-span-2" />
          <Skeleton className="h-[300px] w-full rounded-xl lg:col-span-1" />
        </div>
        {/* Row 3 Skeleton */}
        <Skeleton className="h-[200px] w-full rounded-xl" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6">
        <div className="p-4 bg-rose-500/10 border border-rose-500/20 rounded-xl text-rose-600 text-sm text-center">
          {error}
        </div>
      </div>
    );
  }

  const { metrics, feedback, action_items, pipeline, recent_activity, publishing_trend } = data;

  // ── Metric card data ─────────────────────────────────────
  const metricData = [
    {
      title: "Total Articles",
      value: metrics.total_articles,
      description: "Across all statuses",
    },
    {
      title: "Published",
      value: metrics.published,
      description: "Live in the knowledge base",
    },
    {
      title: "Pending Review",
      value: metrics.pending_review,
      description: "Awaiting admin approval",
    },
    {
      title: "Changes Requested",
      value: metrics.changes_requested,
      description: "Need your revisions",
    },
    {
      title: "Avg. Rating",
      value: feedback.avg_rating != null ? `${feedback.avg_rating} ★` : "—",
      description: feedback.total_feedback > 0
        ? `${feedback.helpful_pct}% helpful · ${feedback.total_feedback} ratings`
        : "No reader feedback yet",
    },
  ];

  // ── Pipeline totals ──────────────────────────────────────
  const pipelineTotal = pipeline.reduce((s, p) => s + p.count, 0);

  // ── Chart data ───────────────────────────────────────────
  const chartData = (publishing_trend || []).map((d) => ({
    ...d,
    month: formatMonthLabel(d.month),
  }));

  return (
    <div className="p-6 space-y-6 w-full max-w-[1600px] mx-auto">
      {/* ── Metric Cards ──────────────────────────────────────── */}
      <MetricsCard data={metricData} />

      {/* ── Content Pipeline ──────────────────────────────────── */}
      <div className="bg-card text-card-foreground border border-border rounded-xl p-5 shadow-sm">
        <h3 className="font-semibold text-base tracking-tight text-foreground mb-4">
          Content Pipeline
        </h3>

        {pipelineTotal === 0 ? (
          <p className="text-sm text-muted-foreground">No articles yet.</p>
        ) : (
          <>
            {/* Bar */}
            <div className="flex rounded-lg overflow-hidden h-8 gap-0.5">
              {pipeline
                .filter((p) => p.count > 0)
                .map((p) => (
                  <div
                    key={p.status}
                    className={`${pipelineColors[p.status] || "bg-zinc-400"} flex items-center justify-center text-white text-xs font-bold transition-all`}
                    style={{
                      width: `${Math.max((p.count / pipelineTotal) * 100, 6)}%`,
                    }}
                    title={`${pipelineLabels[p.status] || p.status}: ${p.count}`}
                  >
                    {p.count}
                  </div>
                ))}
            </div>

            {/* Legend */}
            <div className="flex flex-wrap gap-4 mt-3">
              {pipeline
                .filter((p) => p.count > 0)
                .map((p) => (
                  <div key={p.status} className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <span className={`size-2.5 rounded-full ${pipelineColors[p.status] || "bg-zinc-400"}`} />
                    <span className="font-medium text-foreground">{p.count}</span>
                    <span>{pipelineLabels[p.status] || p.status}</span>
                  </div>
                ))}
            </div>
          </>
        )}
      </div>

      {/* ── Action Queue + Publishing Trend ────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
        {/* Action Queue */}
        <div className="lg:col-span-2 bg-card text-card-foreground border border-border rounded-xl p-5 shadow-sm flex flex-col">
          <div className="flex items-center gap-2 mb-4">
            <AlertCircle className="size-4 text-amber-500" />
            <h3 className="font-semibold text-base tracking-tight text-foreground">
              Needs Your Attention
            </h3>
            {action_items.length > 0 && (
              <span className="ml-auto text-xs font-semibold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600">
                {action_items.length}
              </span>
            )}
          </div>

          {action_items.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-10 gap-2">
              <div className="size-12 rounded-full bg-emerald-500/10 flex items-center justify-center">
                <CheckCircle2 className="size-6 text-emerald-500" />
              </div>
              <p className="text-sm font-medium text-foreground">All caught up!</p>
              <p className="text-xs text-muted-foreground">No items need your attention.</p>
            </div>
          ) : (
            <>
              <div className="flex flex-col gap-2.5 flex-1">
                {action_items.slice(0, 5).map((item) => {
                  const cfg = statusConfig[item.status] || statusConfig.draft;
                  return (
                    <div
                      key={item.id}
                      className="flex items-center gap-3 p-3 border border-border rounded-xl bg-background hover:bg-muted/30 transition-colors"
                    >
                      <span className={`size-2 rounded-full shrink-0 ${priorityDot[item.priority] || "bg-zinc-400"}`} />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-medium truncate text-foreground">{item.title}</p>
                          <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wide shrink-0 ${cfg.cls}`}>
                            {cfg.label}
                          </span>
                        </div>
                        {item.rejection_note && (
                          <p className="text-[11px] text-orange-600 dark:text-orange-400 mt-1 truncate italic">
                            {item.rejection_note}
                          </p>
                        )}
                      </div>
                      <span className="text-[11px] text-muted-foreground whitespace-nowrap shrink-0">
                        {relativeTime(item.updated_at)}
                      </span>
                      <Button
                        variant="outline"
                        size="sm"
                        className="shrink-0"
                        onClick={() =>
                          navigate("/editor-dash/edit-article", {
                            state: { articleId: item.id, slug: item.slug },
                          })
                        }
                      >
                        Edit
                      </Button>
                    </div>
                  );
                })}
              </div>

              {action_items.length > 5 && (
                <div
                  onClick={() => navigate("/editor-dash/drafts")}
                  className="flex items-center justify-center gap-1.5 text-xs font-medium text-primary hover:text-primary/80 mt-3 pt-3 border-t border-border/50 transition-colors cursor-pointer"
                >
                  View all in Drafts <ArrowRight className="size-3" />
                </div>
              )}
            </>
          )}
        </div>

        {/* Publishing Trend mini-chart */}
        <div className="lg:col-span-1 bg-card text-card-foreground border border-border rounded-xl p-5 shadow-sm flex flex-col">
          <div className="flex items-center gap-2 mb-4">
            <TrendingUp className="size-4 text-emerald-500" />
            <h3 className="font-semibold text-base tracking-tight text-foreground">
              Publishing Trend
            </h3>
          </div>

          {chartData.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center gap-2 py-10">
              <p className="text-sm font-medium text-foreground">No data yet</p>
              <p className="text-xs text-muted-foreground text-center">
                Your publishing history will appear here.
              </p>
            </div>
          ) : (
            <>
              <div className="h-52 w-full flex-1">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 5, right: 5, left: -25, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} className="stroke-border/50" />
                    <XAxis
                      dataKey="month"
                      tickLine={false}
                      axisLine={false}
                      tick={{ fontSize: 11, fill: "var(--muted-foreground)", fontWeight: 500 }}
                    />
                    <YAxis
                      tickLine={false}
                      axisLine={false}
                      tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                      allowDecimals={false}
                      width={35}
                    />
                    <Tooltip content={<ChartTooltip />} cursor={{ fill: "var(--muted)", opacity: 0.3 }} />
                    <Bar dataKey="published" name="Published" fill="#10b981" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="submitted" name="Submitted" fill="#6366f1" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Legend */}
              <div className="flex items-center justify-center gap-6 mt-3 pt-3 border-t border-border/60 text-xs">
                <div className="flex items-center gap-2">
                  <span className="size-2.5 rounded-full bg-emerald-500" />
                  <span className="text-muted-foreground font-medium">Published</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="size-2.5 rounded-full bg-indigo-500" />
                  <span className="text-muted-foreground font-medium">Submitted</span>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* ── Recent Activity Feed ──────────────────────────────── */}
      <div className="bg-card text-card-foreground border border-border rounded-xl p-5 shadow-sm">
        <div className="flex items-center gap-2 mb-4">
          <Clock className="size-4 text-muted-foreground" />
          <h3 className="font-semibold text-base tracking-tight text-foreground">
            Recent Activity
          </h3>
        </div>

        {recent_activity.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-8">
            No recent activity to show.
          </p>
        ) : (
          <div className="flex flex-col gap-1">
            {recent_activity.map((event, idx) => {
              const cfg = activityConfig[event.type] || activityConfig.created;
              const Icon = cfg.icon;
              return (
                <div
                  key={idx}
                  className="flex items-start gap-3 py-2.5 px-1 border-b border-border/40 last:border-0"
                >
                  <div className={`mt-0.5 shrink-0 ${cfg.color}`}>
                    <Icon className="size-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-foreground">
                      {cfg.verb}{" "}
                      <span className="font-semibold">{event.article_title}</span>
                    </p>
                    {event.detail && (
                      <p className="text-[11px] text-muted-foreground italic mt-0.5 truncate">
                        "{event.detail}"
                      </p>
                    )}
                  </div>
                  <span className="text-[11px] text-muted-foreground whitespace-nowrap shrink-0 mt-0.5">
                    {relativeTime(event.timestamp)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default EditorOverview;
