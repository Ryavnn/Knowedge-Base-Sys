import MetricsCard from "../metricsCard";
import ArticleActivityChart from "../charts/articleActivityChart";
import ArticleHealthChart from "../charts/articleHealthChart";
import RecentReviews from "../recentReviews";

const metricData = [
  {
    title: "Total Articles",
    value: 1248,
    metric: "+12%",
    description: "Total published articles",
  },
  {
    title: "Needs Review",
    value: 86,
    metric: "7%",
    description: "Articles pending review",
  },
  {
    title: "Total Editors",
    value: 42,
    metric: "+5",
    description: "Active content editors",
  },
  {
    title: "Total Users",
    value: 5830,
    metric: "+18%",
    description: "Registered system users",
  },
  {
    title: "Stale Articles",
    value: 134,
    metric: "11%",
    description: "Articles requiring updates",
  },
];

const Dashboard = () => {
  return (
    <div className="p-6 space-y-6 w-full max-w-[1600px] mx-auto">
      {/* Top Metrics Cards Row */}
      <MetricsCard data={metricData} />

      {/* Analytics Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 w-full items-stretch">
        <div className="lg:col-span-2 flex">
          <ArticleActivityChart />
        </div>
        <div className="lg:col-span-1 flex">
          <ArticleHealthChart />
        </div>
      </div>

      {/* Recent Reviews & Feedback Section */}
      <RecentReviews />
    </div>
  );
};

export default Dashboard;