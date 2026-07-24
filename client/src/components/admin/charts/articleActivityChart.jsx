import { useState } from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import { Calendar, TrendingUp } from "lucide-react";

const activityData6M = [
  { month: "Feb", published: 140, pending: 45, drafts: 80 },
  { month: "Mar", published: 185, pending: 52, drafts: 95 },
  { month: "Apr", published: 210, pending: 68, drafts: 110 },
  { month: "May", published: 195, pending: 74, drafts: 105 },
  { month: "Jun", published: 240, pending: 82, drafts: 130 },
  { month: "Jul", published: 278, pending: 86, drafts: 142 },
];

const activityData30D = [
  { month: "W1", published: 60, pending: 18, drafts: 32 },
  { month: "W2", published: 72, pending: 22, drafts: 38 },
  { month: "W3", published: 68, pending: 20, drafts: 34 },
  { month: "W4", published: 78, pending: 26, drafts: 38 },
];

const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-popover text-popover-foreground border border-border p-3 rounded-lg shadow-lg text-xs space-y-1.5 backdrop-blur-md">
        <p className="font-semibold border-b border-border pb-1 text-foreground">
          {label}
        </p>
        {payload.map((entry, index) => (
          <div key={`item-${index}`} className="flex items-center gap-2">
            <span
              className="size-2 rounded-full"
              style={{ backgroundColor: entry.color }}
            />
            <span className="text-muted-foreground capitalize">
              {entry.name}:
            </span>
            <span className="font-bold text-foreground">
              {entry.value.toLocaleString()}
            </span>
          </div>
        ))}
      </div>
    );
  }
  return null;
};

const ArticleActivityChart = () => {
  const [timeRange, setTimeRange] = useState("6M");
  const data = timeRange === "6M" ? activityData6M : activityData30D;

  return (
    <div className="bg-card text-card-foreground border border-border rounded-xl p-5 shadow-sm flex flex-col justify-between h-full w-full">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="font-semibold text-base tracking-tight text-foreground">
              Article Activity & Pipeline
            </h3>
            <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <TrendingUp className="size-3" /> +16.2%
            </span>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            Published articles, pending reviews, and draft creation trends
          </p>
        </div>

        {/* Time range selector */}
        <div className="flex items-center gap-1 bg-muted p-1 rounded-lg self-start sm:self-auto">
          <button
            onClick={() => setTimeRange("6M")}
            className={`text-xs px-2.5 py-1 rounded-md font-medium transition-all ${
              timeRange === "6M"
                ? "bg-background text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            6 Months
          </button>
          <button
            onClick={() => setTimeRange("30D")}
            className={`text-xs px-2.5 py-1 rounded-md font-medium transition-all ${
              timeRange === "30D"
                ? "bg-background text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            30 Days
          </button>
        </div>
      </div>

      {/* Recharts Area */}
      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={data}
            margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
          >
            <defs>
              <linearGradient id="colorPublished" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#10b981" stopOpacity={0.4} />
                <stop offset="95%" stopColor="#10b981" stopOpacity={0.0} />
              </linearGradient>
              <linearGradient id="colorPending" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.4} />
                <stop offset="95%" stopColor="#f59e0b" stopOpacity={0.0} />
              </linearGradient>
              <linearGradient id="colorDrafts" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#6366f1" stopOpacity={0.4} />
                <stop offset="95%" stopColor="#6366f1" stopOpacity={0.0} />
              </linearGradient>
            </defs>
            <CartesianGrid
              strokeDasharray="3 3"
              vertical={false}
              className="stroke-border/60"
            />
            <XAxis
              dataKey="month"
              tickLine={false}
              axisLine={false}
              className="text-xs text-muted-foreground font-medium"
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              className="text-xs text-muted-foreground font-medium"
            />
            <Tooltip content={<CustomTooltip />} />
            <Area
              type="monotone"
              dataKey="published"
              name="Published"
              stroke="#10b981"
              strokeWidth={2}
              fillOpacity={1}
              fill="url(#colorPublished)"
            />
            <Area
              type="monotone"
              dataKey="pending"
              name="Pending Review"
              stroke="#f59e0b"
              strokeWidth={2}
              fillOpacity={1}
              fill="url(#colorPending)"
            />
            <Area
              type="monotone"
              dataKey="drafts"
              name="Drafts"
              stroke="#6366f1"
              strokeWidth={2}
              fillOpacity={1}
              fill="url(#colorDrafts)"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Legend Footer */}
      <div className="flex flex-wrap items-center justify-center gap-6 mt-4 pt-3 border-t border-border/60 text-xs">
        <div className="flex items-center gap-2">
          <span className="size-2.5 rounded-full bg-emerald-500" />
          <span className="text-muted-foreground font-medium">Published</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="size-2.5 rounded-full bg-amber-500" />
          <span className="text-muted-foreground font-medium">
            Pending Review
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="size-2.5 rounded-full bg-indigo-500" />
          <span className="text-muted-foreground font-medium">Drafts</span>
        </div>
      </div>
    </div>
  );
};

export default ArticleActivityChart;
