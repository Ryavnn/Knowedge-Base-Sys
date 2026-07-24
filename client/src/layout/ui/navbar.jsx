import { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { Search, Loader2, FileText } from "lucide-react";
import { Input } from "@/components/ui/input";

const Navbar = () => {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const searchRef = useRef(null);

  // Debounce search input and query Elasticsearch
  useEffect(() => {
    if (!query.trim()) {
      setResults([]);
      setIsOpen(false);
      return;
    }

    const delayDebounceFn = setTimeout(async () => {
      setIsSearching(true);
      try {
        const res = await fetch(`http://localhost:5000/api/v1/articles/search?q=${encodeURIComponent(query)}`);
        if (res.ok) {
          const data = await res.json();
          setResults(data);
          setIsOpen(true);
        }
      } catch (err) {
        console.error("Search failed:", err);
      } finally {
        setIsSearching(false);
      }
    }, 300);

    return () => clearTimeout(delayDebounceFn);
  }, [query]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (searchRef.current && !searchRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div className="h-16 w-full border-b border-border bg-card/50 backdrop-blur-sm p-4 flex flex-row items-center justify-between sticky top-0 z-50">
      
      {/* Search Container */}
      <div className="relative w-full max-w-md ml-4" ref={searchRef}>
        <div className="relative flex items-center">
          <Search className="absolute left-3 size-4 text-muted-foreground" />
          <Input 
            type="search" 
            placeholder="Search articles (Elasticsearch)..."
            className="pl-9 pr-10 w-full bg-background border-border/60 focus-visible:ring-1"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => { if (results.length > 0) setIsOpen(true) }}
          />
          {isSearching && (
            <Loader2 className="absolute right-3 size-4 text-muted-foreground animate-spin" />
          )}
        </div>

        {/* Search Results Dropdown */}
        {isOpen && results.length > 0 && (
          <div className="absolute top-full mt-2 w-full bg-popover border border-border rounded-xl shadow-lg overflow-hidden flex flex-col z-50">
            <div className="px-3 py-2 border-b border-border/40 bg-muted/20">
              <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                Search Results
              </span>
            </div>
            
            <div className="max-h-[60vh] overflow-y-auto p-2 space-y-1">
              {results.map((hit) => {
                const article = hit._source;
                // Safely extract highlighted snippets if Elastic returns them
                const highlightTitle = hit.highlight?.title?.[0];
                const highlightSummary = hit.highlight?.summary?.[0] || hit.highlight?.content?.[0];

                return (
                  <Link
                    key={hit._id}
                    to={`/viewer-page?slug=${article.slug}`} // Assuming viewer route, adjust if needed
                    onClick={() => setIsOpen(false)}
                    className="flex items-start gap-3 p-2 rounded-lg hover:bg-muted transition-colors cursor-pointer"
                  >
                    <div className="mt-1 shrink-0 p-1.5 rounded-md bg-primary/10 text-primary">
                      <FileText className="size-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h4 
                        className="text-sm font-medium text-foreground truncate"
                        dangerouslySetInnerHTML={{ __html: highlightTitle || article.title }}
                      />
                      {highlightSummary ? (
                        <p 
                          className="text-xs text-muted-foreground line-clamp-2 mt-0.5"
                          dangerouslySetInnerHTML={{ __html: highlightSummary }}
                        />
                      ) : (
                        <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">
                          {article.summary || "No summary available."}
                        </p>
                      )}
                      
                      {/* Meta badges */}
                      <div className="flex items-center gap-2 mt-1.5">
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-secondary text-secondary-foreground">
                          {article.article_type}
                        </span>
                        <span className="text-[10px] text-muted-foreground">
                          By {article.author_name}
                        </span>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        )}

        {/* No Results state */}
        {isOpen && query.trim() && !isSearching && results.length === 0 && (
          <div className="absolute top-full mt-2 w-full bg-popover border border-border rounded-xl shadow-lg p-6 text-center z-50">
            <Search className="size-8 text-muted-foreground/30 mx-auto mb-2" />
            <p className="text-sm font-medium text-foreground">No matches found</p>
            <p className="text-xs text-muted-foreground mt-1">Try adjusting your keywords or check for typos.</p>
          </div>
        )}
      </div>

    </div>
  );
};

export default Navbar;