import { useState, useEffect, useCallback } from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import { TrendingUp, TrendingDown, Loader2, RefreshCw, AlertCircle } from "lucide-react";
import { getMetricsActivity } from "@/services/feedbackServices";

// ── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Format "YYYY-MM" → short label depending on range.
 * 6M  → "Jan", "Feb" …
 * 12M → "Jan '25"
 */
const formatMonthLabel = (key, months) => {
  if (!key) return "";
  const [year, month] = key.split("-");
  const date = new Date(Number(year), Number(month) - 1);
  if (months <= 6) {
    return date.toLocaleString("default", { month: "short" });
  }
  return date.toLocaleString("default", { month: "short", year: "2-digit" });
};

/** Calculate period-over-period growth % for published articles. */
const calcTrend = (data) => {
  if (!data || data.length < 2) return null;
  const prev = data[data.length - 2]?.published ?? 0;
  const curr = data[data.length - 1]?.published ?? 0;
  if (prev === 0) return curr > 0 ? "+100" : null;
  const pct = (((curr - prev) / prev) * 100).toFixed(1);
  return pct;
};

// ── Custom Tooltip ────────────────────────────────────────────────────────────

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-popover text-popover-foreground border border-border p-3 rounded-xl shadow-xl text-xs space-y-1.5 backdrop-blur-md min-w-[140px]">
      <p className="font-semibold border-b border-border pb-1.5 text-foreground">{label}</p>
      {payload.map((entry, i) => (
        <div key={i} className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="size-2 rounded-full shrink-0" style={{ backgroundColor: entry.color }} />
            <span className="text-muted-foreground capitalize">{entry.name}</span>
          </div>
          <span className="font-bold text-foreground">{entry.value.toLocaleString()}</span>
        </div>
      ))}
    </div>
  );
};

// ── Main Component ────────────────────────────────────────────────────────────

const RANGE_OPTIONS = [
  { label: "3M", months: 3 },
  { label: "6M", months: 6 },
  { label: "12M", months: 12 },
];

const ArticleActivityChart = () => {
  const [monthRange, setMonthRange] = useState(6);
  const [rawData, setRawData]       = useState([]);
  const [loading, setLoading]       = useState(true);
  const [error, setError]           = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await getMetricsActivity(monthRange);
      setRawData(Array.isArray(result) ? result : []);
    } catch (e) {
      setError(e.message || "Failed to load activity data.");
    } finally {
      setLoading(false);
    }
  }, [monthRange]);

  useEffect(() => { load(); }, [load]);

  // Transform YYYY-MM keys to readable labels
  const chartData = rawData.map((d) => ({
    ...d,
    month: formatMonthLabel(d.month, monthRange),
  }));

  const trend = calcTrend(rawData);
  const trendPositive = trend !== null && parseFloat(trend) >= 0;

  // Summary totals for the period
  const totals = rawData.reduce(
    (acc, d) => ({
      published: acc.published + (d.published || 0),
      pending:   acc.pending   + (d.pending   || 0),
      drafts:    acc.drafts    + (d.drafts     || 0),
    }),
    { published: 0, pending: 0, drafts: 0 }
  );

  return (
    <div className="bg-card text-card-foreground border border-border rounded-xl p-5 shadow-sm flex flex-col justify-between h-full w-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-5">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-semibold text-base tracking-tight text-foreground">
              Article Activity &amp; Pipeline
            </h3>
            {trend !== null && !loading && (
              <span
                className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                  trendPositive
                    ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                    : "bg-rose-500/10 text-rose-600 dark:text-rose-400"
                }`}
              >
                {trendPositive ? (
                  <TrendingUp className="size-3" />
                ) : (
                  <TrendingDown className="size-3" />
                )}
                {trendPositive && parseFloat(trend) > 0 ? `+${trend}` : trend}%
              </span>
            )}
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            Published articles, pending reviews, and draft creation trends
          </p>
        </div>

        {/* Controls */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={load}
            title="Refresh"
            disabled={loading}
            className="p-1.5 rounded-md text-muted-foreground hover:bg-muted transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} />
          </button>
          <div className="flex items-center gap-1 bg-muted p-1 rounded-lg">
            {RANGE_OPTIONS.map(({ label, months }) => (
              <button
                key={label}
                onClick={() => setMonthRange(months)}
                className={`text-xs px-2.5 py-1 rounded-md font-medium transition-all ${
                  monthRange === months
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Summary stat chips */}
      {!loading && !error && chartData.length > 0 && (
        <div className="flex flex-wrap gap-3 mb-4">
          {[
            { label: "Published", value: totals.published, color: "bg-emerald-500" },
            { label: "Pending",   value: totals.pending,   color: "bg-amber-500" },
            { label: "Drafts",    value: totals.drafts,    color: "bg-indigo-500" },
          ].map(({ label, value, color }) => (
            <div key={label} className="flex items-center gap-1.5 text-xs text-muted-foreground bg-muted/50 rounded-lg px-2.5 py-1.5">
              <span className={`size-2 rounded-full ${color} shrink-0`} />
              <span className="font-medium text-foreground">{value.toLocaleString()}</span>
              <span>{label}</span>
            </div>
          ))}
        </div>
      )}

      {/* Chart area */}
      <div className="h-64 w-full flex-1">
        {loading ? (
          <div className="flex flex-col items-center justify-center h-full gap-2">
            <Loader2 className="size-7 animate-spin text-primary" />
            <p className="text-xs text-muted-foreground">Loading activity data…</p>
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center h-full gap-2 text-center">
            <AlertCircle className="size-7 text-destructive/60" />
            <p className="text-xs text-muted-foreground max-w-[200px]">{error}</p>
          </div>
        ) : chartData.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full gap-2 text-center">
            <p className="text-sm font-medium text-foreground">No data yet</p>
            <p className="text-xs text-muted-foreground">
              Articles will appear here once they're created.
            </p>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="colorPublished" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor="#10b981" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0}    />
                </linearGradient>
                <linearGradient id="colorPending" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor="#f59e0b" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#f59e0b" stopOpacity={0}    />
                </linearGradient>
                <linearGradient id="colorDrafts" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor="#6366f1" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#6366f1" stopOpacity={0}    />
                </linearGradient>
              </defs>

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
              <Tooltip content={<CustomTooltip />} cursor={{ stroke: "var(--border)", strokeWidth: 1 }} />

              <Area
                type="monotone"
                dataKey="published"
                name="Published"
                stroke="#10b981"
                strokeWidth={2.5}
                fillOpacity={1}
                fill="url(#colorPublished)"
                dot={false}
                activeDot={{ r: 4, strokeWidth: 0, fill: "#10b981" }}
              />
              <Area
                type="monotone"
                dataKey="pending"
                name="Pending Review"
                stroke="#f59e0b"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#colorPending)"
                dot={false}
                activeDot={{ r: 4, strokeWidth: 0, fill: "#f59e0b" }}
              />
              <Area
                type="monotone"
                dataKey="drafts"
                name="Drafts"
                stroke="#6366f1"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#colorDrafts)"
                dot={false}
                activeDot={{ r: 4, strokeWidth: 0, fill: "#6366f1" }}
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Legend footer */}
      {!loading && !error && chartData.length > 0 && (
        <div className="flex flex-wrap items-center justify-center gap-6 mt-4 pt-3 border-t border-border/60 text-xs">
          {[
            { label: "Published",     color: "bg-emerald-500" },
            { label: "Pending Review", color: "bg-amber-500" },
            { label: "Drafts",        color: "bg-indigo-500" },
          ].map(({ label, color }) => (
            <div key={label} className="flex items-center gap-2">
              <span className={`size-2.5 rounded-full ${color}`} />
              <span className="text-muted-foreground font-medium">{label}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default ArticleActivityChart;
