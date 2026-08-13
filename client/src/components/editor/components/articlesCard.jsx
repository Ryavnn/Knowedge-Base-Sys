import { ImageIcon, Clock } from "lucide-react";
import { Button } from "../../ui/button";
import { useNavigate } from "react-router-dom";

const STATUS_BADGE = {
  draft: "bg-gray-500/80 text-white",
  pending_review: "bg-yellow-500/80 text-white",
  published: "bg-green-500/80 text-white",
  rejected: "bg-red-500/80 text-white",
  archived: "bg-purple-500/80 text-white",
};

const STATUS_LABELS = {
  draft: "Draft",
  pending_review: "Pending Review",
  published: "Published",
  rejected: "Rejected",
  archived: "Archived",
};

/** Returns a short relative time string, e.g. "2 days ago", "just now" */
function timeAgo(dateStr) {
  if (!dateStr) return "—";
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo ago`;
  return `${Math.floor(months / 12)}y ago`;
}

const ArticlesCard = ({ data, onArticleClick }) => {
  const navigate = useNavigate();

  const handleEdit = (article) => {
    navigate("/editor-dash/edit-article", {
      state: { articleId: article.id, slug: article.slug },
    });
  };

  return (
    <>
      {data.map((article) => {
        const thumbnail = article.media_assets?.[0];

        return (
          <div
            key={article.id}
            onClick={() => onArticleClick && onArticleClick(article)}
            className="shadow-md h-85 w-80 rounded-md p-2 hover:scale-105 transition-all duration-300 cursor-pointer"
          >
            {/* Thumbnail with status badge overlay */}
            <div className="relative w-full h-[50%]">
              {thumbnail ? (
                <img
                  src={thumbnail.url}
                  alt="Article thumbnail"
                  className="w-full h-full rounded-md bg-gray-300 object-cover"
                />
              ) : (
                <div className="w-full h-full rounded-md bg-gray-300 flex items-center justify-center">
                  <ImageIcon className="text-gray-400" size={48} />
                </div>
              )}

              {/* Status badge — overlaid on the thumbnail */}
              <span
                className={`absolute top-2 left-2 text-[10px] font-semibold px-2 py-0.5 rounded-full backdrop-blur-sm ${
                  STATUS_BADGE[article.status] ?? "bg-gray-500/80 text-white"
                }`}
              >
                {STATUS_LABELS[article.status] ?? article.status}
              </span>
            </div>

            {/* Title & summary */}
            <div className="h-[35%] overflow-hidden mt-1">
              <span className="font-bold text-sm line-clamp-1 block">
                {article.title}
              </span>
              <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5">
                {article.summary}
              </p>
            </div>

            {/* Actions row: Edit button + last edited time */}
            <div className="w-full h-auto mt-2 flex items-center justify-between gap-2">
              <Button
                className="p-4"
                variant="secondary"
                onClick={(e) => {
                  e.stopPropagation();
                  handleEdit(article);
                }}
              >
                Edit Article
              </Button>

              <span className="flex items-center gap-1 text-[11px] text-muted-foreground shrink-0">
                <Clock className="w-3 h-3" />
                {timeAgo(article.updated_at)}
              </span>
            </div>
          </div>
        );
      })}
    </>
  );
};

export default ArticlesCard;