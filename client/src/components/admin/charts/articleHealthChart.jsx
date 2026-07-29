import { useState, useEffect, useCallback } from "react";
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } from "recharts";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FileEdit,
  Archive,
  XCircle,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { getMetricsContentHealth } from "@/services/feedbackServices";

// ── Status colour + icon mapping ─────────────────────────────────────────────

const STATUS_CONFIG = {
  published:      { color: "#10b981", icon: CheckCircle2, label: "Published"     },
  pending_review: { color: "#f59e0b", icon: Clock,        label: "Needs Review"  },
  draft:          { color: "#6366f1", icon: FileEdit,     label: "Drafts"        },
  rejected:       { color: "#ef4444", icon: XCircle,      label: "Rejected"      },
  archived:       { color: "#94a3b8", icon: Archive,      label: "Archived"      },
};

const getConfig = (status) =>
  STATUS_CONFIG[status] ?? {
    color: "#94a3b8",
    icon: AlertCircle,
    label: status.replace("_", " "),
  };

// ── Custom Tooltip ────────────────────────────────────────────────────────────

const CustomTooltip = ({ active, payload, total }) => {
  if (!active || !payload?.length) return null;
  const item = payload[0];
  const pct = total > 0 ? ((item.value / total) * 100).toFixed(1) : 0;
  return (
    <div className="bg-popover text-popover-foreground border border-border p-3 rounded-xl shadow-xl text-xs backdrop-blur-md min-w-[150px] space-y-1.5">
      <div className="flex items-center gap-2">
        <span className="size-2.5 rounded-full shrink-0" style={{ backgroundColor: item.payload.color }} />
        <span className="font-semibold text-foreground">{item.name}</span>
      </div>
      <div className="flex justify-between items-center gap-4 text-muted-foreground pt-1 border-t border-border">
        <span>Count: <strong className="text-foreground">{item.value.toLocaleString()}</strong></span>
        <span>Share: <strong className="text-foreground">{pct}%</strong></span>
      </div>
    </div>
  );
};

// ── Main Component ────────────────────────────────────────────────────────────

const ArticleHealthChart = () => {
  const [activeIndex, setActiveIndex] = useState(null);
  const [data, setData]               = useState([]);
  const [staleCount, setStaleCount]   = useState(0);
  const [total, setTotal]             = useState(0);
  const [loading, setLoading]         = useState(true);
  const [error, setError]             = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await getMetricsContentHealth();

      const dist  = result.distribution ?? [];
      const grand = result.total ?? 0;

      // Build chart-ready array
      const chartItems = dist.map((d) => {
        const cfg = getConfig(d.status);
        return {
          name:       cfg.label,
          value:      d.count,
          percentage: d.percentage,
          color:      cfg.color,
          icon:       cfg.icon,
          status:     d.status,
        };
      });

      setData(chartItems);
      setTotal(grand);
      setStaleCount(result.stale_articles ?? 0);
    } catch (e) {
      setError(e.message || "Failed to load health data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  return (
    <div className="bg-card text-card-foreground border border-border rounded-xl p-5 shadow-sm flex flex-col justify-between h-full w-full">
      {/* Header */}
      <div className="flex items-start justify-between mb-2">
        <div>
          <h3 className="font-semibold text-base tracking-tight text-foreground">
            Content Health &amp; Status
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Distribution across knowledge base lifecycle
          </p>
        </div>
        <button
          onClick={load}
          title="Refresh"
          disabled={loading}
          className="p-1.5 rounded-md text-muted-foreground hover:bg-muted transition-colors disabled:opacity-50 shrink-0"
        >
          <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} />
        </button>
      </div>

      {/* Stale badge */}
      {!loading && staleCount > 0 && (
        <div className="flex items-center gap-2 mb-2 px-3 py-2 rounded-lg bg-amber-500/10 border border-amber-500/20">
          <AlertCircle className="size-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
          <p className="text-xs text-amber-700 dark:text-amber-400 font-medium">
            {staleCount} published article{staleCount !== 1 ? "s" : ""} are stale (&gt;180 days without review)
          </p>
        </div>
      )}

      {/* Donut chart */}
      <div className="relative h-56 w-full flex items-center justify-center my-2">
        {loading ? (
          <div className="flex flex-col items-center gap-2">
            <Loader2 className="size-8 animate-spin text-primary" />
            <p className="text-xs text-muted-foreground">Loading…</p>
          </div>
        ) : error ? (
          <div className="flex flex-col items-center gap-2 text-center px-4">
            <AlertCircle className="size-8 text-destructive/60" />
            <p className="text-xs text-muted-foreground">{error}</p>
          </div>
        ) : data.length === 0 ? (
          <div className="flex flex-col items-center gap-2">
            <FileEdit className="size-8 text-muted-foreground/50" />
            <p className="text-sm font-medium text-foreground">No articles yet</p>
          </div>
        ) : (
          <>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Tooltip content={<CustomTooltip total={total} />} />
                <Pie
                  data={data}
                  cx="50%"
                  cy="50%"
                  innerRadius={62}
                  outerRadius={88}
                  paddingAngle={3}
                  dataKey="value"
                  strokeWidth={0}
                  onMouseEnter={(_, index) => setActiveIndex(index)}
                  onMouseLeave={() => setActiveIndex(null)}
                >
                  {data.map((entry, index) => (
                    <Cell
                      key={`cell-${index}`}
                      fill={entry.color}
                      stroke="var(--card)"
                      strokeWidth={activeIndex === index ? 0 : 2}
                      opacity={activeIndex === null || activeIndex === index ? 1 : 0.5}
                      className="transition-all duration-200 cursor-pointer"
                      style={{
                        transform: activeIndex === index ? "scale(1.04)" : "scale(1)",
                        transformOrigin: "center",
                        transition: "transform 0.2s, opacity 0.2s",
                      }}
                    />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>

            {/* Center overlay */}
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              {activeIndex !== null && data[activeIndex] ? (
                <>
                  <span
                    className="text-xl font-bold tracking-tight"
                    style={{ color: data[activeIndex].color }}
                  >
                    {data[activeIndex].value.toLocaleString()}
                  </span>
                  <span className="text-[11px] font-medium text-muted-foreground text-center max-w-[80px] leading-tight">
                    {data[activeIndex].name}
                  </span>
                </>
              ) : (
                <>
                  <span className="text-2xl font-bold tracking-tight text-foreground">
                    {total.toLocaleString()}
                  </span>
                  <span className="text-[11px] font-medium text-muted-foreground">
                    Total Articles
                  </span>
                </>
              )}
            </div>
          </>
        )}
      </div>

      {/* Structured legend */}
      {!loading && !error && data.length > 0 && (
        <div className="grid grid-cols-2 gap-1.5 pt-3 border-t border-border/60 text-xs">
          {data.map((item, index) => {
            const Icon = item.icon;
            const pct = total > 0 ? ((item.value / total) * 100).toFixed(0) : 0;
            return (
              <div
                key={item.status}
                onMouseEnter={() => setActiveIndex(index)}
                onMouseLeave={() => setActiveIndex(null)}
                className={`flex items-center justify-between p-2 rounded-lg transition-colors cursor-pointer ${
                  activeIndex === index ? "bg-muted" : "hover:bg-muted/50"
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="size-2 rounded-full shrink-0"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="text-muted-foreground truncate font-medium">
                    {item.name}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0 pl-2">
                  <span className="font-bold text-foreground text-[11px]">
                    {item.value.toLocaleString()}
                  </span>
                  <span className="text-muted-foreground text-[10px]">({pct}%)</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default ArticleHealthChart;
