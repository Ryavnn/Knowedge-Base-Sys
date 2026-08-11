import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search, User, CalendarDays, CreditCard, Folder, FileText, Package, ChevronDown } from 'lucide-react';

const BASE_URL = "http://127.0.0.1:5000";

const HomePage = () => {
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const searchRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    // Fetch categories from the backend
    fetch(`${BASE_URL}/api/v1/categories`)
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) {
          setCategories(data);
        }
      })
      .catch(err => console.error("Failed to fetch categories:", err));

    // Fetch products from the backend
    fetch(`${BASE_URL}/api/v1/products`)
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) {
          setProducts(data);
        }
      })
      .catch(err => console.error("Failed to fetch products:", err));
  }, []);

  useEffect(() => {
    // Debounce search query
    const delayDebounceFn = setTimeout(() => {
      if (searchQuery.trim().length > 0) {
        setIsSearching(true);
        fetch(`${BASE_URL}/api/v1/articles/search?q=${encodeURIComponent(searchQuery)}`)
          .then(res => res.json())
          .then(data => {
            setSearchResults(Array.isArray(data) ? data : []);
            setIsSearching(false);
            setShowDropdown(true);
          })
          .catch(err => {
            console.error("Search failed:", err);
            setIsSearching(false);
          });
      } else {
        setSearchResults([]);
        setShowDropdown(false);
      }
    }, 300);

    return () => clearTimeout(delayDebounceFn);
  }, [searchQuery]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (searchRef.current && !searchRef.current.contains(event.target)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Determine icon based on category name
  const getCategoryIcon = (name) => {
    const n = (name || "").toLowerCase();
    if (n.includes("patient")) return <User size={24} />;
    if (n.includes("appointment")) return <CalendarDays size={24} />;
    if (n.includes("billing") || n.includes("payment") || n.includes("financ")) return <CreditCard size={24} />;
    return <Folder size={24} />;
  };

  return (
    <div className="min-h-screen flex flex-col font-sans text-gray-900 bg-gray-50">
      <nav className="relative flex justify-between items-center px-6 lg:px-16 py-6 border-b border-gray-200 bg-white z-50">
        <Link to="/" className="text-2xl font-extrabold text-gray-900 no-underline">tib<span className="text-red-700">ER</span>bu</Link>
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
                            <div className="text-gray-700 group-hover/item:text-blue-600 transition-colors">
                              <Package size={18} strokeWidth={1.5} />
                            </div>
                            <span className="text-[15px] font-normal text-gray-800 group-hover/item:text-blue-600 transition-colors">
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

          <Link to="/viewer-page" className="text-gray-600 font-semibold text-sm hover:text-gray-900 transition-colors flex items-center py-6">Documentation</Link>
          <Link to="#" className="text-gray-600 font-semibold text-sm hover:text-gray-900 transition-colors flex items-center py-6">Support</Link>
          <Link to="#" className="text-gray-600 font-semibold text-sm hover:text-gray-900 transition-colors flex items-center py-6">Releases</Link>
          <Link to="#" className="text-gray-600 font-semibold text-sm hover:text-gray-900 transition-colors flex items-center py-6">Changelog</Link>
        </div>
        <div className="flex items-center gap-6">
          <Search size={20} className="text-gray-500 cursor-pointer hover:text-gray-900 transition-colors hidden md:block" />
          <Link to="/login" className="bg-red-700 text-white px-5 py-2 rounded-md font-medium no-underline hover:bg-red-800 transition-colors">Log in</Link>
        </div>
      </nav>

      <main className="flex-1">
        <section className="text-center py-16 md:py-24 px-6 md:px-8">
          <h1 className="text-4xl md:text-5xl lg:text-6xl font-extrabold mb-4 text-gray-900">How can we help you today?</h1>
          <p className="text-lg text-gray-600 max-w-2xl mx-auto mb-10 leading-relaxed">
            Search our extensive knowledge base for guides, API documentation, and
            troubleshooting articles. Or simply ask our AI assistant.
          </p>
          
          <div className="max-w-2xl mx-auto relative flex items-center" ref={searchRef}>
            <Search size={22} className="absolute left-5 text-gray-500" />
            <input 
              type="text" 
              placeholder="Search articles, guides or ask AI..." 
              className="w-full py-4 md:py-5 pl-14 pr-14 text-base md:text-lg border border-gray-200 rounded-xl shadow-sm outline-none transition-shadow focus:border-blue-600 focus:ring-4 focus:ring-blue-600/20"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onFocus={() => { if (searchQuery.trim().length > 0) setShowDropdown(true); }}
            />
            <div className="absolute right-4 bg-gray-100 border border-gray-200 px-2 py-1 rounded-md text-sm text-gray-500 hidden md:flex items-center font-mono">
              ⌘ K
            </div>

            {showDropdown && (
              <div className="absolute top-full left-0 right-0 mt-2 bg-white border border-gray-200 rounded-xl shadow-xl z-50 max-h-[400px] overflow-y-auto text-left">
                {isSearching ? (
                  <div className="p-8 text-center text-gray-500">Searching...</div>
                ) : searchResults.length > 0 ? (
                  searchResults.map((res) => (
                    <Link 
                      to={`/viewer-page?slug=${res._source.slug}`} 
                      className="block px-6 py-4 border-b border-gray-100 no-underline transition-colors hover:bg-gray-50 last:border-0" 
                      key={res._id}
                    >
                      <div className="font-semibold text-gray-900 mb-1 flex items-center gap-2">
                        <FileText size={16} className="shrink-0" />
                        <span className="truncate">{res._source.title}</span>
                        {res._source.article_type && (
                          <span className="text-[10px] sm:text-xs bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full font-medium uppercase shrink-0">{res._source.article_type}</span>
                        )}
                      </div>
                      <div className="text-sm text-gray-500 line-clamp-2">
                        {res._source.summary || "No summary available."}
                      </div>
                    </Link>
                  ))
                ) : (
                  <div className="p-8 text-center text-gray-500">No articles found for "{searchQuery}"</div>
                )}
              </div>
            )}
          </div>
          
          <div className="flex items-center justify-center gap-3 mt-8 flex-wrap">
            <span className="text-gray-500 text-sm hidden sm:inline-block">Popular:</span>
            <button className="bg-transparent border border-gray-200 px-4 py-2 rounded-full text-gray-600 text-sm cursor-pointer transition-all hover:border-blue-600 hover:text-blue-600 hover:bg-blue-50">Patient Registration</button>
            <button className="bg-transparent border border-gray-200 px-4 py-2 rounded-full text-gray-600 text-sm cursor-pointer transition-all hover:border-blue-600 hover:text-blue-600 hover:bg-blue-50">Reset Password</button>
            <button className="bg-transparent border border-gray-200 px-4 py-2 rounded-full text-gray-600 text-sm cursor-pointer transition-all hover:border-blue-600 hover:text-blue-600 hover:bg-blue-50 hidden sm:inline-block">Inventory Reports</button>
            <button className="bg-transparent border border-gray-200 px-4 py-2 rounded-full text-gray-600 text-sm cursor-pointer transition-all hover:border-blue-600 hover:text-blue-600 hover:bg-blue-50 hidden md:inline-block">Billing Module</button>
            <button className="bg-transparent border border-gray-200 px-4 py-2 rounded-full text-gray-600 text-sm cursor-pointer transition-all hover:border-blue-600 hover:text-blue-600 hover:bg-blue-50 hidden lg:inline-block">Appointments</button>
          </div>
        </section>

        <section className="px-6 py-12 md:py-16 md:px-16 max-w-7xl mx-auto w-full">
          <h2 className="text-2xl md:text-3xl font-bold mb-8 md:mb-10 text-gray-900 text-center md:text-left">Browse by Products</h2>
          
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-8">
            {products.length > 0 ? (
              products.map(prod => (
                <Link to={`/viewer-page?product=${prod.id}`} className="bg-white border border-gray-200 rounded-2xl p-6 md:p-8 transition-all hover:-translate-y-1 hover:shadow-lg flex flex-col group no-underline" key={prod.id}>
                  <div className="bg-gray-50 w-12 h-12 rounded-xl flex items-center justify-center mb-6 text-gray-600 group-hover:bg-blue-50 group-hover:text-blue-600 transition-colors">
                    <Package size={24} />
                  </div>
                  <h3 className="text-xl md:text-2xl font-semibold mb-3 md:mb-4 text-gray-900 group-hover:text-blue-600 transition-colors">{prod.name}</h3>
                  <p className="text-gray-500 leading-relaxed mb-4 flex-grow">{prod.description || "No description provided."}</p>
                </Link>
              ))
            ) : (
              <div className="p-8 text-center text-gray-500 col-span-full">
                No products available.
              </div>
            )}
          </div>
        </section>

        <section className="px-6 py-12 md:py-16 md:px-16 max-w-7xl mx-auto w-full pt-0">
          <h2 className="text-2xl md:text-3xl font-bold mb-8 md:mb-10 text-gray-900 text-center md:text-left">Browse by Category</h2>
          
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-8">
            {categories.length > 0 ? (
              categories.slice(0, 6).map(cat => (
                <Link to={`/viewer-page?category=${cat.id}`} className="bg-white border border-gray-200 rounded-2xl p-6 md:p-8 transition-all hover:-translate-y-1 hover:shadow-lg flex flex-col group no-underline" key={cat.id}>
                  <div className="bg-gray-50 w-12 h-12 rounded-xl flex items-center justify-center mb-6 text-gray-600 group-hover:bg-blue-50 group-hover:text-blue-600 transition-colors">
                    {getCategoryIcon(cat.name)}
                  </div>
                  <h3 className="text-xl md:text-2xl font-semibold mb-3 md:mb-4 text-gray-900 group-hover:text-blue-600 transition-colors">{cat.name}</h3>
                  <p className="text-gray-500 leading-relaxed mb-4 flex-grow">{cat.description || "No description provided."}</p>
                </Link>
              ))
            ) : (
              <div className="p-8 text-center text-gray-500 col-span-full">
                No categories available.
              </div>
            )}
          </div>
        </section>
      </main>

      <footer className="mt-auto border-t border-gray-200 py-8 md:py-10 px-6 md:px-16 flex flex-col md:flex-row justify-between items-center bg-white gap-6 text-center md:text-left">
        <p className="text-gray-900 font-semibold">© 2026 KnowledgeBase System. All rights reserved.</p>
        <div className="flex flex-wrap justify-center gap-6 md:gap-8">
          <Link to="#" className="text-gray-600 text-sm font-medium hover:text-gray-900 transition-colors">Categories</Link>
          <Link to="#" className="text-gray-600 text-sm font-medium hover:text-gray-900 transition-colors">Support</Link>
          <Link to="#" className="text-gray-600 text-sm font-medium hover:text-gray-900 transition-colors">Privacy Policy</Link>
          <Link to="#" className="text-gray-600 text-sm font-medium hover:text-gray-900 transition-colors">Terms of Service</Link>
          <Link to="#" className="text-gray-600 text-sm font-medium hover:text-gray-900 transition-colors">Company</Link>
        </div>
      </footer>
    </div>
  );
};

export default HomePage;

