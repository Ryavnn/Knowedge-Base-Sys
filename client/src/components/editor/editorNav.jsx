/**
 * EditorNav – displays the current article status above the editor.
 * Action buttons (Save Draft / Submit) have moved into TipTap's header
 * so they have direct access to the editor's title and content state.
 */
const EditorNav = ({ status = "draft" }) => {
  const statusLabels = {
    draft: "Draft",
    pending_review: "Pending Review",
    published: "Published",
    rejected: "Rejected",
    archived: "Archived",
  };

  const statusColors = {
    draft: "text-gray-600",
    pending_review: "text-yellow-600",
    published: "text-green-600",
    rejected: "text-red-600",
    archived: "text-purple-600",
  };

  return (
    <div className="w-full flex items-center p-3 bg-card border border-border rounded-xl shadow-xs">
      <div className="text-sm font-medium text-muted-foreground">
        Article Status:{" "}
        <span className={`font-semibold ${statusColors[status] ?? "text-foreground"}`}>
          {statusLabels[status] ?? status}
        </span>
      </div>
    </div>
  );
};

export default EditorNav;
