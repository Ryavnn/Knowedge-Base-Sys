import { useState, useEffect } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import MetricsCard from "../metricsCard";
import ArticleActivityChart from "../charts/articleActivityChart";
import ArticleHealthChart from "../charts/articleHealthChart";
import EditorPerformanceChart from "../charts/editorPerformanceChart";
import RecentReviews from "../recentReviews";
import { getMetricsOverview } from "@/services/feedbackServices";

const Dashboard = () => {
  const [metrics, setMetrics] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const data = await getMetricsOverview();
        setMetrics(data);
      } catch {
        // Non-fatal — MetricsCard degrades gracefully
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const metricData = metrics
    ? [
        {
          title: "Total Articles",
          value: metrics.total_articles ?? 0,
          description: "Across all statuses",
        },
        {
          title: "Needs Review",
          value: metrics.pending_review ?? 0,
          description: "Articles pending admin review",
        },
        {
          title: "Total Editors",
          value: metrics.total_editors ?? 0,
          description: "Active content editors",
        },
        {
          title: "Total Users",
          value: metrics.total_users ?? 0,
          description: "Registered system users",
        },
        {
          title: "Stale Articles",
          value: metrics.stale_articles ?? 0,
          description: "Articles >180 days without review",
        },
      ]
    : Array(5).fill({ title: "Loading…", value: "—", description: "" });

  return (
    <div className="p-6 space-y-6 w-full max-w-[1600px] mx-auto">
      {/* Top Metrics Cards */}
      {loading ? (
        <div className="flex gap-4 overflow-x-auto pb-4">
          {[1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-[120px] w-full min-w-[200px] rounded-xl" />
          ))}
        </div>
      ) : (
        <MetricsCard data={metricData} />
      )}

      {/* Row 1: Activity (2/3) + Health donut (1/3) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
        <div className="lg:col-span-2 flex">
          <ArticleActivityChart />
        </div>
        <div className="lg:col-span-1 flex">
          <ArticleHealthChart />
        </div>
      </div>

      {/* Row 2: Editor performance (full width) */}
      <EditorPerformanceChart />

      {/* Row 3: Recent Reviews & Feedback */}
      <RecentReviews />
    </div>
  );
};

export default Dashboard;