
import {
  FileText,
  Clock,
  Users,
  UserCheck,
  AlertTriangle,
  TrendingUp,
  TrendingDown,
  Activity,
} from "lucide-react";

const getIconForTitle = (title = "") => {
  const lower = title.toLowerCase();
  if (lower.includes("stale")) return AlertTriangle;
  if (lower.includes("article")) return FileText;
  if (lower.includes("review") || lower.includes("pending")) return Clock;
  if (lower.includes("editor")) return UserCheck;
  if (lower.includes("user")) return Users;
  return Activity;
};

const MetricsCard = ({ data = [] }) => {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4 w-full">
      {data.map((metric) => {
        const Icon = metric.icon || getIconForTitle(metric.title);
        const isPositive = typeof metric.metric === "string" && metric.metric.startsWith("+");
        const isNegative = typeof metric.metric === "string" && metric.metric.startsWith("-");

        return (
          <div
            key={metric.title}
            className="bg-card text-card-foreground border border-border rounded-xl p-5 shadow-sm hover:shadow-md transition-all duration-200 flex flex-col justify-between"
          >
            <div className="flex items-center justify-between gap-2 mb-3">
              <span className="text-sm font-medium text-muted-foreground truncate">
                {metric.title}
              </span>
              <div className="p-2.5 rounded-lg bg-secondary text-secondary-foreground shrink-0">
                <Icon className="size-4" />
              </div>
            </div>

            <div className="flex items-baseline justify-between gap-2">
              <span className="text-2xl font-bold tracking-tight">
                {typeof metric.value === "number"
                  ? metric.value.toLocaleString()
                  : metric.value}
              </span>
              {metric.metric && (
                <span
                  className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full ${
                    isPositive
                      ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                      : isNegative
                      ? "bg-destructive/15 text-destructive"
                      : "bg-muted text-muted-foreground"
                  }`}
                >
                  {isPositive && <TrendingUp className="size-3" />}
                  {isNegative && <TrendingDown className="size-3" />}
                  {metric.metric}
                </span>
              )}
            </div>

            {metric.description && (
              <p className="text-xs text-muted-foreground mt-2 truncate">
                {metric.description}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
};

export default MetricsCard;