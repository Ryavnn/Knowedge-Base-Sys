import { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { Search, Loader2, FileText, Filter, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { BASE_URL } from "@/config";

const Navbar = () => {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const searchRef = useRef(null);

  const [selectedType, setSelectedType] = useState("");
  const [selectedProduct, setSelectedProduct] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  
  const [isAdvancedFilterOpen, setIsAdvancedFilterOpen] = useState(false);
  const filterRef = useRef(null);
  const inputRef = useRef(null);
  
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);

  // Fetch Products
  useEffect(() => {
    fetch(`${BASE_URL}/api/v1/products`)
      .then((r) => r.json())
      .then(setProducts)
      .catch(console.error);
  }, []);

  // Fetch Categories when product changes
  useEffect(() => {
    if (!selectedProduct) {
      setCategories([]);
      setSelectedCategory("");
      return;
    }
    fetch(`${BASE_URL}/api/v1/categories?product_id=${selectedProduct}`)
      .then((r) => r.json())
      .then(setCategories)
      .catch(console.error);
  }, [selectedProduct]);

  // Handle Ctrl+K / Cmd+K shortcut
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        if (inputRef.current) {
          inputRef.current.focus();
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Debounce search input and query Elasticsearch
  useEffect(() => {
    if (!query.trim() && !selectedType && !selectedProduct && !selectedCategory) {
      setResults([]);
      return;
    }

    const delayDebounceFn = setTimeout(async () => {
      setIsSearching(true);
      try {
        let url = `${BASE_URL}/api/v1/articles/search?q=${encodeURIComponent(query)}`;
        if (selectedType) url += `&type=${encodeURIComponent(selectedType)}`;
        if (selectedProduct) url += `&product_id=${encodeURIComponent(selectedProduct)}`;
        if (selectedCategory) url += `&category_id=${encodeURIComponent(selectedCategory)}`;
        
        const res = await fetch(url);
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
  }, [query, selectedType, selectedProduct, selectedCategory]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (searchRef.current && !searchRef.current.contains(event.target)) {
        setIsOpen(false);
      }
      if (filterRef.current && !filterRef.current.contains(event.target) && !event.target.closest('#filter-btn')) {
        setIsAdvancedFilterOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div className="h-16 w-full border-b border-border bg-card/50 backdrop-blur-sm p-4 flex flex-row items-center justify-between sticky top-0 z-50">
      
      {/* Search Container */}
      <div className="relative w-full max-w-md ml-4 flex gap-2 items-center">
        <div className="relative flex-1" ref={searchRef}>
          <div className="relative flex items-center">
            <Search className="absolute left-3 size-4 text-muted-foreground" />
            <Input 
              ref={inputRef}
              type="search" 
              placeholder="Search articles... (Ctrl+K)"
              className="pl-9 pr-14 w-full bg-background border-border/60 focus-visible:ring-1"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onFocus={() => setIsOpen(true)}
            />
            <div className="absolute right-3 flex items-center gap-2 pointer-events-none text-muted-foreground">
              {isSearching && <Loader2 className="size-4 animate-spin" />}
              <kbd className="hidden sm:inline-flex h-5 items-center gap-1 rounded border bg-muted px-1.5 font-mono text-[10px] font-medium opacity-100">
                <span className="text-xs">⌘</span>K
              </kbd>
            </div>
          </div>

        {/* Search Results Dropdown */}
        {isOpen && (
          <div className="absolute top-full mt-2 w-full bg-popover border border-border rounded-xl shadow-lg overflow-hidden flex flex-col z-50">
            <div className="px-3 py-2 border-b border-border/40 bg-muted/20">
              <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                Search Results
              </span>
            </div>

            {results.length > 0 ? (
              <div className="max-h-[60vh] overflow-y-auto p-2 space-y-1">
                {results.map((hit) => {
                  const article = hit._source;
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
            ) : (
              <div className="p-6 text-center">
                <Search className="size-8 text-muted-foreground/30 mx-auto mb-2" />
                <p className="text-sm font-medium text-foreground">
                  {query.trim() || selectedType ? "No matches found" : "Start typing to search"}
                </p>
                {(query.trim() || selectedType || selectedProduct || selectedCategory) && (
                  <p className="text-xs text-muted-foreground mt-1">Try adjusting your keywords or filters.</p>
                )}
              </div>
            )}
          </div>
        )}
        </div>
        
        {/* Advanced Filter Button */}
        <div className="relative">
          <button
            id="filter-btn"
            onClick={() => setIsAdvancedFilterOpen(!isAdvancedFilterOpen)}
            className={`p-2.5 rounded-md border transition-colors flex items-center justify-center ${
              isAdvancedFilterOpen || selectedProduct || selectedCategory || selectedType
                ? 'bg-primary text-primary-foreground border-primary shadow-sm' 
                : 'bg-background border-border/60 hover:bg-muted text-muted-foreground'
            }`}
          >
            <Filter className="size-4" />
          </button>
          
          {/* Advanced Filter Popover */}
          {isAdvancedFilterOpen && (
            <div 
              ref={filterRef}
              className="absolute top-full right-0 mt-2 w-auto min-w-[600px] bg-popover border border-border rounded-xl shadow-lg p-4 z-50 flex flex-col gap-4"
            >
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-semibold text-foreground">Search Filters</h4>
                {(selectedProduct || selectedCategory || selectedType) && (
                  <button 
                    onClick={() => { setSelectedProduct(""); setSelectedCategory(""); setSelectedType(""); }}
                    className="text-[10px] uppercase font-semibold text-muted-foreground hover:text-foreground flex items-center gap-1"
                  >
                    Clear <X className="size-3" />
                  </button>
                )}
              </div>
              
              <div className="flex flex-row items-start gap-4">
                <div className="space-y-1.5 flex-1">
                  <label className="text-xs font-medium text-muted-foreground">Article Type</label>
                  <select 
                    value={selectedType} 
                    onChange={e => setSelectedType(e.target.value)}
                    className="w-full text-sm border border-border/60 rounded-md bg-background px-3 py-2 text-foreground focus:ring-1 focus:ring-primary outline-none appearance-none"
                  >
                    <option value="">All Types</option>
                    <option value="how-to-guide">How-to Guide</option>
                    <option value="tutorial">Tutorial</option>
                    <option value="sop">SOP</option>
                    <option value="reference">Reference</option>
                    <option value="faq">FAQ</option>
                    <option value="policy">Policy</option>
                    <option value="release-notes">Release Notes</option>
                  </select>
                </div>
                
                <div className="space-y-1.5 flex-1">
                  <label className="text-xs font-medium text-muted-foreground">Product</label>
                  <select 
                    value={selectedProduct} 
                    onChange={e => setSelectedProduct(e.target.value)}
                    className="w-full text-sm border border-border/60 rounded-md bg-background px-3 py-2 text-foreground focus:ring-1 focus:ring-primary outline-none appearance-none"
                  >
                    <option value="">All Products</option>
                    {products.map(p => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                </div>
                
                {selectedProduct && categories.length > 0 && (
                  <div className="space-y-1.5 flex-1 animate-in fade-in slide-in-from-top-2">
                    <label className="text-xs font-medium text-muted-foreground">Category</label>
                    <select 
                      value={selectedCategory} 
                      onChange={e => setSelectedCategory(e.target.value)}
                      className="w-full text-sm border border-border/60 rounded-md bg-background px-3 py-2 text-foreground focus:ring-1 focus:ring-primary outline-none appearance-none"
                    >
                      <option value="">All Categories</option>
                      {categories.map(c => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

    </div>
  );
};

export default Navbar;