import { Button } from "../ui/button";

const EditorNav = () => {
  return (
    <div className="w-full flex justify-between items-center p-3 bg-card border border-border rounded-xl shadow-xs">
      <div className="text-sm font-medium text-muted-foreground">
        Article Status: <span className="font-semibold text-foreground">Draft</span>
      </div>
      <div className="flex items-center gap-2">
        <Button variant="outline" size="sm" className="h-9 px-3">
          Save Draft
        </Button>
        <Button size="sm" className="h-9 px-3">
          Submit for Publishing
        </Button>
      </div>
    </div>
  );
};

export default EditorNav;
