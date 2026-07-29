import { useState, useEffect, useCallback } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from "recharts";
import {
  Star,
  ThumbsUp,
  FileText,
  TrendingUp,
  Loader2,
  RefreshCw,
  AlertCircle,
  UserCheck,
} from "lucide-react";
import { getMetricsEditors } from "@/services/feedbackServices";

// ── Helpers ──────────────────────────────────────────────────────────────────

const bgColors = [
  "bg-indigo-500/15 text-indigo-600 dark:text-indigo-400",
  "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
  "bg-amber-500/15 text-amber-600 dark:text-amber-400",
  "bg-rose-500/15 text-rose-600 dark:text-rose-400",
  "bg-cyan-500/15 text-cyan-600 dark:text-cyan-400",
  "bg-purple-500/15 text-purple-600 dark:text-purple-400",
];

const getAvatarBg = (name = "") => {
  const code = name?.charCodeAt(0) || 0;
  return bgColors[code % bgColors.length];
};

const initials = (name = "") =>
  name
    .split(" ")
    .slice(0, 2)
    .map((n) => n[0])
    .join("")
    .toUpperCase();

// Bar chart colour palette — 6 colours cycling
const BAR_COLORS = [
  "#6366f1", "#10b981", "#f59e0b", "#ef4444", "#06b6d4", "#a855f7",
];

// ── Custom Tooltip ────────────────────────────────────────────────────────────

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-popover text-popover-foreground border border-border p-3 rounded-xl shadow-xl text-xs space-y-1.5 backdrop-blur-md min-w-[160px]">
      <p className="font-semibold border-b border-border pb-1.5 text-foreground">{label}</p>
      {payload.map((entry, i) => (
        <div key={i} className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="size-2 rounded-full shrink-0" style={{ backgroundColor: entry.fill }} />
            <span className="text-muted-foreground capitalize">{entry.name}</span>
          </div>
          <span className="font-bold text-foreground">{entry.value.toLocaleString()}</span>
        </div>
      ))}
    </div>
  );
};

// ── Tab button ────────────────────────────────────────────────────────────────

const Tab = ({ label, active, onClick }) => (
  <button
    onClick={onClick}
    className={`text-xs px-3 py-1.5 rounded-md font-medium transition-all ${
      active
        ? "bg-background text-foreground shadow-xs"
        : "text-muted-foreground hover:text-foreground"
    }`}
  >
    {label}
  </button>
);

// ── Star row ──────────────────────────────────────────────────────────────────

const StarRow = ({ rating }) =>
  rating ? (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          className={`size-2.5 ${
            i <= Math.round(rating)
              ? "fill-amber-400 text-amber-400"
              : "text-muted-foreground/25"
          }`}
        />
      ))}
      <span className="ml-1 text-[10px] text-muted-foreground font-medium">
        {rating.toFixed(1)}
      </span>
    </div>
  ) : (
    <span className="text-[10px] text-muted-foreground">No ratings</span>
  );

// ── Main Component ────────────────────────────────────────────────────────────

const EditorPerformanceChart = () => {
  const [editors, setEditors]   = useState([]);
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState(null);
  const [metric, setMetric]     = useState("published_count"); // chart metric
  const [view, setView]         = useState("chart"); // chart | table

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getMetricsEditors();
      setEditors(Array.isArray(data) ? data : []);
    } catch (e) {
      setError(e.message || "Failed to load editor metrics.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  // Truncate names for bar labels
  const chartData = editors.map((e) => ({
    ...e,
    name: e.full_name.split(" ")[0], // first name only for axis
  }));

  const METRICS = [
    { key: "published_count", label: "Published" },
    { key: "total_articles",  label: "All Articles" },
    { key: "total_feedback",  label: "Feedback" },
    { key: "helpful_pct",     label: "Helpful %" },
  ];

  const metricLabel = METRICS.find((m) => m.key === metric)?.label ?? metric;

  return (
    <div className="bg-card text-card-foreground border border-border rounded-xl p-5 shadow-sm flex flex-col h-full w-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-5">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="font-semibold text-base tracking-tight text-foreground">
              Editor Performance
            </h3>
            {!loading && editors.length > 0 && (
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 font-medium">
                {editors.length} editor{editors.length !== 1 ? "s" : ""}
              </span>
            )}
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            Published articles, feedback, and helpfulness per editor
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={load}
            title="Refresh"
            disabled={loading}
            className="p-1.5 rounded-md text-muted-foreground hover:bg-muted transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} />
          </button>
          {/* View toggle */}
          <div className="flex items-center gap-1 bg-muted p-1 rounded-lg">
            <Tab label="Chart" active={view === "chart"} onClick={() => setView("chart")} />
            <Tab label="Table" active={view === "table"} onClick={() => setView("table")} />
          </div>
        </div>
      </div>

      {/* Metric selector (chart view only) */}
      {view === "chart" && (
        <div className="flex flex-wrap gap-1.5 mb-4">
          {METRICS.map(({ key, label }) => (
            <button
              key={key}
              onClick={() => setMetric(key)}
              className={`text-xs px-2.5 py-1 rounded-lg font-medium border transition-all ${
                metric === key
                  ? "bg-primary/10 text-primary border-primary/20"
                  : "bg-background text-muted-foreground border-border hover:bg-muted"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {/* States */}
      {loading ? (
        <div className="flex flex-col items-center justify-center flex-1 gap-2 py-8">
          <Loader2 className="size-7 animate-spin text-primary" />
          <p className="text-xs text-muted-foreground">Loading editor data…</p>
        </div>
      ) : error ? (
        <div className="flex flex-col items-center justify-center flex-1 gap-2 py-8 text-center">
          <AlertCircle className="size-7 text-destructive/60" />
          <p className="text-xs text-muted-foreground">{error}</p>
        </div>
      ) : editors.length === 0 ? (
        <div className="flex flex-col items-center justify-center flex-1 gap-2 py-8 text-center">
          <UserCheck className="size-8 text-muted-foreground/50" />
          <p className="text-sm font-medium text-foreground">No editors yet</p>
          <p className="text-xs text-muted-foreground">Add editors to see performance metrics.</p>
        </div>
      ) : view === "chart" ? (
        /* ── Bar Chart ── */
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              margin={{ top: 4, right: 8, left: -20, bottom: 0 }}
              barCategoryGap="30%"
            >
              <CartesianGrid strokeDasharray="3 3" vertical={false} className="stroke-border/50" />
              <XAxis
                dataKey="name"
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 11, fill: "var(--muted-foreground)", fontWeight: 500 }}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                allowDecimals={metric === "helpful_pct"}
                width={35}
                tickFormatter={metric === "helpful_pct" ? (v) => `${v}%` : undefined}
              />
              <Tooltip
                content={<CustomTooltip />}
                cursor={{ fill: "var(--muted)", opacity: 0.4, radius: 4 }}
              />
              <Bar dataKey={metric} name={metricLabel} radius={[6, 6, 0, 0]} maxBarSize={52}>
                {chartData.map((_, index) => (
                  <Cell key={index} fill={BAR_COLORS[index % BAR_COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        /* ── Table View ── */
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border">
                <th className="text-left py-2 pr-3 text-muted-foreground font-medium">Editor</th>
                <th className="text-center py-2 px-2 text-muted-foreground font-medium">
                  <div className="flex items-center justify-center gap-1">
                    <FileText className="size-3" /> Published
                  </div>
                </th>
                <th className="text-center py-2 px-2 text-muted-foreground font-medium">
                  <div className="flex items-center justify-center gap-1">
                    <ThumbsUp className="size-3" /> Helpful %
                  </div>
                </th>
                <th className="text-center py-2 px-2 text-muted-foreground font-medium">
                  <div className="flex items-center justify-center gap-1">
                    <Star className="size-3" /> Avg Rating
                  </div>
                </th>
                <th className="text-center py-2 pl-2 text-muted-foreground font-medium">Feedback</th>
              </tr>
            </thead>
            <tbody>
              {editors.map((e, i) => (
                <tr
                  key={e.editor_id}
                  className="border-b border-border/50 hover:bg-muted/40 transition-colors"
                >
                  <td className="py-2.5 pr-3">
                    <div className="flex items-center gap-2">
                      <div
                        className={`size-7 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${getAvatarBg(e.full_name)}`}
                      >
                        {initials(e.full_name)}
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-foreground truncate">{e.full_name}</p>
                        <p className="text-muted-foreground truncate text-[10px]">{e.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="text-center py-2.5 px-2">
                    <span className="font-bold text-foreground">{e.published_count}</span>
                    <span className="text-muted-foreground"> / {e.total_articles}</span>
                  </td>
                  <td className="text-center py-2.5 px-2">
                    <span
                      className={`font-bold ${
                        e.helpful_pct >= 70
                          ? "text-emerald-600 dark:text-emerald-400"
                          : e.helpful_pct >= 40
                          ? "text-amber-600 dark:text-amber-400"
                          : "text-rose-600 dark:text-rose-400"
                      }`}
                    >
                      {e.total_feedback > 0 ? `${e.helpful_pct}%` : "—"}
                    </span>
                  </td>
                  <td className="py-2.5 px-2">
                    <div className="flex justify-center">
                      <StarRow rating={e.avg_rating} />
                    </div>
                  </td>
                  <td className="text-center py-2.5 pl-2 font-medium text-foreground">
                    {e.total_feedback}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default EditorPerformanceChart;
