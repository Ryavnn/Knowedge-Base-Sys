import React, { useState, useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Search, ChevronDown, Package, Menu, X, Loader2, FileText } from 'lucide-react';
import productServices from '../../services/productServices';
import { BASE_URL } from '../../config';

const PublicNavbar = () => {
  const [products, setProducts] = useState([]);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const searchRef = useRef(null);
  const inputRef = useRef(null);
  const location = useLocation();

  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [location]);

  useEffect(() => {
    const fetchProducts = async () => {
      try {
        const data = await productServices.getProducts();
        setProducts(data || []);
      } catch (err) {
        console.error("Failed to fetch products:", err);
      }
    };
    fetchProducts();
  }, []);

  // Debounce search input and query
  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults([]);
      return;
    }

    const delayDebounceFn = setTimeout(async () => {
      setIsSearching(true);
      try {
        const res = await fetch(`${BASE_URL}/api/v1/articles/search?q=${encodeURIComponent(searchQuery)}`);
        if (res.ok) {
          const data = await res.json();
          setSearchResults(data);
        }
      } catch (err) {
        console.error("Search failed:", err);
      } finally {
        setIsSearching(false);
      }
    }, 300);

    return () => clearTimeout(delayDebounceFn);
  }, [searchQuery]);

  // Handle shortcuts and close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (searchRef.current && !searchRef.current.contains(event.target)) {
        setIsSearchOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        setIsSearchOpen(false);
      }
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        setIsSearchOpen(true);
        setTimeout(() => {
          if (inputRef.current) {
            inputRef.current.focus();
          }
        }, 0);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const isActive = (path) => location.pathname === path;

  return (
    <nav className="relative flex justify-between items-center px-6 lg:px-16 py-6 border-b border-gray-200 bg-white z-50">
      <Link to="/" className="text-2xl font-extrabold text-gray-900 no-underline">
        tib<span className="text-red-700">ER</span>bu
      </Link>
      
      <div className="hidden md:flex gap-8 h-full items-center">
        <div className="group flex items-center h-full">
          <button className="flex items-center gap-1.5 text-gray-600 font-semibold text-sm hover:text-gray-900 transition-colors py-6 focus:outline-none">
            Products
            <ChevronDown size={14} className="text-gray-500 group-hover:rotate-180 transition-transform duration-200" />
          </button>
          
          {/* Full-width Dropdown Panel */}
          <div className="absolute top-[100%] left-0 w-full bg-white shadow-md opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-50 border-b border-gray-200">
            <div className="w-full flex">
              {/* Left Panel */}
              <div className="w-1/2 lg:w-[45%] bg-[#fafafa] p-10 lg:pl-24 flex flex-col justify-center">
                <div className="max-w-sm ml-auto mr-10 w-full">
                  <h3 className="text-[22px] font-medium text-gray-900 mb-6 leading-snug">Explore our next<br/>generation products</h3>
                  <Link to="/viewer-page" className="bg-[#f1f3f4] hover:bg-[#e8eaed] text-gray-900 text-[13px] font-medium py-2 px-5 rounded-full w-max transition-colors no-underline inline-block">
                    See overview
                  </Link>
                </div>
              </div>
              
              {/* Right Panel */}
              <div className="w-1/2 lg:w-[55%] p-10 lg:pr-24 bg-white border-l border-gray-100">
                <div className="max-w-2xl mr-auto ml-10 w-full">
                  <h4 className="text-[13px] text-gray-500 mb-5 font-normal tracking-wide">Products</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {products.length > 0 ? (
                      products.slice(0, 6).map(prod => (
                        <Link to={`/viewer-page?product=${prod.id}`} key={prod.id} className="flex items-center gap-3 group/item no-underline">
                          <div className="text-gray-700 group-hover/item:text-red-700 transition-colors">
                            <Package size={18} strokeWidth={1.5} />
                          </div>
                          <span className="text-[15px] font-normal text-gray-800 group-hover/item:text-red-700 transition-colors">
                            {prod.name}
                          </span>
                        </Link>
                      ))
                    ) : (
                      <span className="text-sm text-gray-500">Loading products...</span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <Link to="/viewer-page" className={`font-semibold text-sm transition-colors py-6 ${isActive('/viewer-page') ? 'text-gray-900 border-b-2 border-gray-900' : 'text-gray-600 hover:text-gray-900'}`}>Documentation</Link>
        <Link to="/support" className={`font-semibold text-sm transition-colors py-6 ${isActive('/support') ? 'text-red-700 border-b-2 border-red-700' : 'text-gray-600 hover:text-gray-900'}`}>Support</Link>
        <Link to="/changelog" className={`font-semibold text-sm transition-colors py-6 ${isActive('/changelog') ? 'text-gray-900 border-b-2 border-gray-900' : 'text-gray-600 hover:text-gray-900'}`}>Changelog</Link>
      </div>

      <div className="flex items-center gap-4 md:gap-6">
        {/* Search */}
        <div className="relative hidden md:block" ref={searchRef}>
          {isSearchOpen ? (
            <div className="flex items-center border border-gray-300 rounded-md px-3 py-1.5 bg-gray-50">
              <Search size={16} className="text-gray-400 mr-2" />
              <input
                ref={inputRef}
                autoFocus
                type="text"
                placeholder="Search articles... (Cmd+K)"
                className="bg-transparent border-none outline-none text-sm w-48 text-gray-800"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              {isSearching && <Loader2 size={14} className="text-gray-400 animate-spin ml-2" />}
            </div>
          ) : (
            <Search 
              size={20} 
              className="text-gray-500 cursor-pointer hover:text-gray-900 transition-colors" 
              onClick={() => setIsSearchOpen(true)}
            />
          )}

          {/* Search Results Dropdown */}
          {isSearchOpen && (searchQuery.trim() !== "" || searchResults.length > 0) && (
            <div className="absolute top-[100%] right-0 mt-2 w-80 bg-white border border-gray-200 rounded-lg shadow-lg overflow-hidden z-50">
              {searchResults.length > 0 ? (
                <div className="max-h-80 overflow-y-auto p-2 space-y-1">
                  {searchResults.map((hit) => {
                    const article = hit._source;
                    const highlightTitle = hit.highlight?.title?.[0];
                    return (
                      <Link
                        key={hit._id}
                        to={`/viewer-page?slug=${article.slug}`}
                        onClick={() => { setIsSearchOpen(false); setSearchQuery(""); }}
                        className="flex items-start gap-3 p-2 rounded-md hover:bg-gray-50 transition-colors no-underline"
                      >
                        <div className="mt-0.5 shrink-0 text-red-700">
                          <FileText size={16} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <h4 
                            className="text-sm font-medium text-gray-900 truncate"
                            dangerouslySetInnerHTML={{ __html: highlightTitle || article.title }}
                          />
                          <p className="text-xs text-gray-500 line-clamp-1 mt-0.5">
                            {article.summary || "No summary available."}
                          </p>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              ) : (
                <div className="p-4 text-center text-sm text-gray-500">
                  {isSearching ? "Searching..." : "No matches found"}
                </div>
              )}
            </div>
          )}
        </div>

        <Link to="/login" className="bg-red-700 text-white px-4 py-2 text-sm md:text-base md:px-5 rounded-md font-medium no-underline hover:bg-red-800 transition-colors">Log in</Link>
        <button 
          className="md:hidden flex items-center text-gray-600 hover:text-gray-900 focus:outline-none"
          onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          aria-label="Toggle menu"
        >
          {isMobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
        </button>
      </div>

      {/* Mobile Menu */}
      {isMobileMenuOpen && (
        <div className="absolute top-[100%] left-0 w-full bg-white shadow-lg border-b border-gray-200 z-40 md:hidden">
          <div className="flex flex-col px-6 py-6 space-y-5">
            <div className="flex flex-col space-y-3">
              <span className="font-semibold text-sm text-gray-900 uppercase tracking-wider">Products</span>
              <div className="pl-2 flex flex-col space-y-3 border-l-2 border-gray-100 ml-1">
                {products.length > 0 ? (
                  products.slice(0, 6).map(prod => (
                    <Link key={prod.id} to={`/viewer-page?product=${prod.id}`} className="flex items-center gap-2 text-[15px] text-gray-600 hover:text-red-700 no-underline transition-colors">
                      <Package size={16} />
                      {prod.name}
                    </Link>
                  ))
                ) : (
                  <span className="text-sm text-gray-500">Loading products...</span>
                )}
              </div>
            </div>
            <Link to="/viewer-page" className="font-semibold text-[15px] text-gray-800 hover:text-gray-900 no-underline">Documentation</Link>
            <Link to="/support" className="font-semibold text-[15px] text-gray-800 hover:text-gray-900 no-underline">Support</Link>
            <Link to="/changelog" className="font-semibold text-[15px] text-gray-800 hover:text-gray-900 no-underline">Changelog</Link>
          </div>
        </div>
      )}
    </nav>
  );
};

export default PublicNavbar;
