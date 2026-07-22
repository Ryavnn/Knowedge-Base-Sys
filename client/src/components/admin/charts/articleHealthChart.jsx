import { useState } from "react";
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } from "recharts";
import { AlertCircle, CheckCircle2, Clock, FileEdit, Archive } from "lucide-react";

const healthData = [
  { name: "Published", value: 1248, color: "#10b981", icon: CheckCircle2 },
  { name: "Needs Review", value: 86, color: "#f59e0b", icon: Clock },
  { name: "Drafts", value: 245, color: "#6366f1", icon: FileEdit },
  { name: "Stale Articles", value: 134, color: "#ef4444", icon: AlertCircle },
  { name: "Archived", value: 54, color: "#94a3b8", icon: Archive },
];

const totalCount = healthData.reduce((acc, curr) => acc + curr.value, 0);

const CustomTooltip = ({ active, payload }) => {
  if (active && payload && payload.length) {
    const data = payload[0];
    const percentage = ((data.value / totalCount) * 100).toFixed(1);
    return (
      <div className="bg-popover text-popover-foreground border border-border p-3 rounded-lg shadow-lg text-xs space-y-1 backdrop-blur-md">
        <div className="flex items-center gap-2">
          <span
            className="size-2.5 rounded-full"
            style={{ backgroundColor: data.payload.color }}
          />
          <span className="font-semibold text-foreground">{data.name}</span>
        </div>
        <div className="flex justify-between items-center gap-4 text-muted-foreground pt-1 border-t border-border">
          <span>Count: <strong className="text-foreground">{data.value.toLocaleString()}</strong></span>
          <span>Share: <strong className="text-foreground">{percentage}%</strong></span>
        </div>
      </div>
    );
  }
  return null;
};

const ArticleHealthChart = () => {
  const [activeIndex, setActiveIndex] = useState(null);

  return (
    <div className="bg-card text-card-foreground border border-border rounded-xl p-5 shadow-sm flex flex-col justify-between h-full w-full">
      {/* Header */}
      <div>
        <h3 className="font-semibold text-base tracking-tight text-foreground">
          Content Health & Status
        </h3>
        <p className="text-xs text-muted-foreground mt-0.5">
          Distribution across knowledge base lifecycle
        </p>
      </div>

      {/* Donut Chart Container */}
      <div className="relative h-56 w-full flex items-center justify-center my-2">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Tooltip content={<CustomTooltip />} />
            <Pie
              data={healthData}
              cx="50%"
              cy="50%"
              innerRadius={65}
              outerRadius={90}
              paddingAngle={4}
              dataKey="value"
              onMouseEnter={(_, index) => setActiveIndex(index)}
              onMouseLeave={() => setActiveIndex(null)}
            >
              {healthData.map((entry, index) => (
                <Cell
                  key={`cell-${index}`}
                  fill={entry.color}
                  stroke="var(--card)"
                  strokeWidth={2}
                  className="transition-all duration-200 cursor-pointer"
                  opacity={activeIndex === null || activeIndex === index ? 1 : 0.55}
                />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>

        {/* Center Text Overlay */}
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <span className="text-2xl font-bold tracking-tight text-foreground">
            {totalCount.toLocaleString()}
          </span>
          <span className="text-[11px] font-medium text-muted-foreground">
            Total Items
          </span>
        </div>
      </div>

      {/* Structured Legend */}
      <div className="grid grid-cols-2 gap-2 pt-3 border-t border-border/60 text-xs">
        {healthData.map((item, index) => {
          const Icon = item.icon;
          const pct = ((item.value / totalCount) * 100).toFixed(0);
          return (
            <div
              key={item.name}
              onMouseEnter={() => setActiveIndex(index)}
              onMouseLeave={() => setActiveIndex(null)}
              className={`flex items-center justify-between p-1.5 rounded-lg transition-colors cursor-pointer ${
                activeIndex === index ? "bg-muted" : "hover:bg-muted/50"
              }`}
            >
              <div className="flex items-center gap-2 truncate">
                <span
                  className="size-2 rounded-full shrink-0"
                  style={{ backgroundColor: item.color }}
                />
                <span className="text-muted-foreground truncate font-medium">
                  {item.name}
                </span>
              </div>
              <span className="font-semibold text-foreground text-[11px] shrink-0">
                {pct}%
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default ArticleHealthChart;
