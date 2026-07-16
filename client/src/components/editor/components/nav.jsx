import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";

const Nav = ({data}) => {
  return (
    <div className="w-full flex justify-between items-center p-3 bg-card border border-border rounded-xl shadow-xs">
      <div className="text-sm font-medium text-muted-foreground">
        Total articles:{" "}
        <span className="font-semibold text-foreground">{data.length}</span>
      </div>
      <div className="flex items-center gap-2">
        <Link to="/editor-dash/create-article">
          <Button size="sm" className="h-9 px-3">
            Create new article
          </Button>
        </Link>
      </div>
    </div>
  );
}

export default Nav