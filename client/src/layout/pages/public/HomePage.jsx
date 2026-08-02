import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search, User, CalendarDays, CreditCard, Folder, FileText, Package } from 'lucide-react';
import './HomePage.css';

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
    <div className="home-page">
      <nav className="home-navbar">
        <Link to="/" className="home-logo">TibERBu</Link>
        <div className="home-nav-links">
          <Link to="#" className="home-nav-link">Products</Link>
          <Link to="/viewer-page" className="home-nav-link">Documentation</Link>
          <Link to="#" className="home-nav-link">Support</Link>
          <Link to="#" className="home-nav-link">Releases</Link>
          <Link to="#" className="home-nav-link">Changelog</Link>
        </div>
        <div className="home-nav-actions">
          <Search size={20} className="home-search-icon" />
          <Link to="/login" className="home-login-btn">Log in</Link>
        </div>
      </nav>

      <main>
        <section className="home-hero">
          <h1>How can we help you today?</h1>
          <p>
            Search our extensive knowledge base for guides, API documentation, and
            troubleshooting articles. Or simply ask our AI assistant.
          </p>
          
          <div className="home-search-container" ref={searchRef}>
            <Search size={22} className="home-search-input-icon" />
            <input 
              type="text" 
              placeholder="Search articles, guides or ask AI..." 
              className="home-search-input"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onFocus={() => { if (searchQuery.trim().length > 0) setShowDropdown(true); }}
            />
            <div className="home-search-shortcut">
              ⌘ K
            </div>

            {showDropdown && (
              <div className="home-search-dropdown">
                {isSearching ? (
                  <div className="home-search-empty">Searching...</div>
                ) : searchResults.length > 0 ? (
                  searchResults.map((res) => (
                    <Link 
                      to={`/viewer-page?slug=${res._source.slug}`} 
                      className="home-search-result-item" 
                      key={res._id}
                    >
                      <div className="home-search-result-title">
                        <FileText size={16} />
                        {res._source.title}
                        {res._source.article_type && (
                          <span className="home-search-result-type">{res._source.article_type}</span>
                        )}
                      </div>
                      <div className="home-search-result-summary">
                        {res._source.summary || "No summary available."}
                      </div>
                    </Link>
                  ))
                ) : (
                  <div className="home-search-empty">No articles found for "{searchQuery}"</div>
                )}
              </div>
            )}
          </div>
          
          <div className="home-popular">
            <span>Popular:</span>
            <button className="home-tag">Patient Registration</button>
            <button className="home-tag">Reset Password</button>
            <button className="home-tag">Inventory Reports</button>
            <button className="home-tag">Billing Module</button>
            <button className="home-tag">Appointments</button>
          </div>
        </section>

        <section className="home-categories">
          <h2>Browse by Products</h2>
          
          <div className="home-grid">
            {products.length > 0 ? (
              products.map(prod => (
                <Link to={`/viewer-page?product=${prod.id}`} className="home-card" key={prod.id} style={{ textDecoration: 'none', color: 'inherit' }}>
                  <div className="home-card-icon">
                    <Package size={24} />
                  </div>
                  <h3>{prod.name}</h3>
                  <p>{prod.description || "No description provided."}</p>
                </Link>
              ))
            ) : (
              <div className="home-search-empty" style={{ gridColumn: '1 / -1' }}>
                No products available.
              </div>
            )}
          </div>
        </section>

        <section className="home-categories">
          <h2>Browse by Category</h2>
          
          <div className="home-grid">
            {categories.length > 0 ? (
              categories.slice(0, 6).map(cat => (
                <Link to={`/viewer-page?category=${cat.id}`} className="home-card" key={cat.id} style={{ textDecoration: 'none', color: 'inherit' }}>
                  <div className="home-card-icon">
                    {getCategoryIcon(cat.name)}
                  </div>
                  <h3>{cat.name}</h3>
                  <p>{cat.description || "No description provided."}</p>
                </Link>
              ))
            ) : (
              <div className="home-search-empty" style={{ gridColumn: '1 / -1' }}>
                No categories available.
              </div>
            )}
          </div>
        </section>
      </main>

      <footer className="home-footer">
        <p>© 2026 KnowledgeBase System. All rights reserved.</p>
        <div className="home-footer-links">
          <Link to="#" className="home-footer-link">Categories</Link>
          <Link to="#" className="home-footer-link">Support</Link>
          <Link to="#" className="home-footer-link">Privacy Policy</Link>
          <Link to="#" className="home-footer-link">Terms of Service</Link>
          <Link to="#" className="home-footer-link">Company</Link>
        </div>
      </footer>
    </div>
  );
};

export default HomePage;
