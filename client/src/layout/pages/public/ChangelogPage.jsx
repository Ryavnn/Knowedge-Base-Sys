import React, { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, Info, ChevronDown } from 'lucide-react';
import changelogServices from '../../../services/changelogServices';
import productServices from '../../../services/productServices';

const ChangelogPage = () => {
  const [changelogs, setChangelogs] = useState([]);
  const [products, setProducts] = useState([]);
  const [activeProductId, setActiveProductId] = useState(null);
  const [loading, setLoading] = useState(true);

  // Initialize and fetch data
  useEffect(() => {
    const initData = async () => {
      try {
        const pData = await productServices.getProducts();
        setProducts(pData);
        if (pData.length > 0) {
          setActiveProductId(pData[0].id);
        }
      } catch (error) {
        console.error("Error fetching products:", error);
      }
    };
    initData();
  }, []);

  // Fetch changelogs when active product changes
  useEffect(() => {
    const fetchChangelogs = async () => {
      if (!activeProductId) return;
      setLoading(true);
      try {
        const data = await changelogServices.getChangelogs(activeProductId);
        setChangelogs(data);
      } catch (error) {
        console.error("Error fetching changelogs:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchChangelogs();
  }, [activeProductId]);

  return (
    <div className="min-h-screen flex flex-col font-sans text-gray-900 bg-white">
      {/* Main Navbar */}
      <nav className="relative flex justify-between items-center px-6 lg:px-16 py-6 bg-white z-50">
        <Link to="/" className="text-2xl font-extrabold text-gray-900 no-underline">tib<span className="text-red-700">ER</span>bu</Link>
        <div className="hidden md:flex gap-8 h-full items-center">
          <Link to="/viewer-page" className="text-gray-600 font-semibold text-sm hover:text-gray-900 transition-colors py-6">Documentation</Link>
          <Link to="#" className="text-gray-600 font-semibold text-sm hover:text-gray-900 transition-colors py-6">Support</Link>
          <Link to="#" className="text-gray-600 font-semibold text-sm hover:text-gray-900 transition-colors py-6">Releases</Link>
          <Link to="/changelog" className="text-gray-900 font-semibold text-sm transition-colors py-6 border-b-2 border-gray-900">Changelog</Link>
        </div>
        <div className="flex items-center gap-6">
          <Search size={20} className="text-gray-500 cursor-pointer hover:text-gray-900 transition-colors hidden md:block" />
          <Link to="/login" className="bg-red-700 text-white px-5 py-2 rounded-md font-medium no-underline hover:bg-red-800 transition-colors">Log in</Link>
        </div>
      </nav>

      <main className="flex-1 w-full flex flex-col">
        {/* Secondary Navbar (Products) */}
        <div className="w-full border-b border-gray-100">
          <div className="max-w-[1200px] mx-auto px-6 lg:px-16 flex gap-8 overflow-x-auto">
            {products.map(product => (
              <button
                key={product.id}
                onClick={() => setActiveProductId(product.id)}
                className={`py-4 text-[15px] font-semibold whitespace-nowrap transition-colors ${
                  activeProductId === product.id 
                    ? 'text-gray-900 border-b-2 border-gray-900' 
                    : 'text-gray-500 hover:text-gray-800 border-b-2 border-transparent'
                }`}
              >
                {product.name}
              </button>
            ))}
          </div>
        </div>

        <div className="max-w-[1200px] mx-auto w-full px-6 lg:px-16 py-10">
          {/* Info Banner */}
          <div className="bg-[#eff5ff] text-[#1a56db] rounded-2xl px-6 py-4 flex items-center gap-3 mb-12">
            <Info size={20} className="flex-shrink-0" />
            <p className="text-[15px] font-medium">New versions are rolled out gradually and may take a few days to reach all users.</p>
          </div>

          {/* Table Header */}
          <div className="grid grid-cols-1 md:grid-cols-[200px_1fr] gap-8 pb-4 border-b border-gray-100 mb-8">
            <div className="text-[15px] font-medium text-gray-800">Version</div>
            <div className="text-[15px] font-medium text-gray-800">Description</div>
          </div>

          {/* Changelog Entries */}
          <div className="flex flex-col gap-12">
            {loading ? (
              <div className="text-gray-500 py-10 text-center">Loading...</div>
            ) : changelogs.length > 0 ? (
              changelogs.map((log) => (
                <div key={log.id} className="grid grid-cols-1 md:grid-cols-[200px_1fr] gap-8">
                  {/* Left Column: Version & Date */}
                  <div className="flex flex-col pt-1">
                    <span className="text-[15px] font-medium text-gray-700 mb-1">{log.version}</span>
                    <span className="text-[15px] text-gray-500">
                      {new Date(log.published_at).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}
                    </span>
                  </div>

                  {/* Right Column: Card */}
                  <div className="bg-[#f9f9fa] rounded-2xl p-8 md:p-10 flex flex-col lg:flex-row gap-8 lg:gap-16">
                    {/* Card Left: Title */}
                    <div className="lg:w-2/5">
                      <h2 className="text-[22px] leading-[1.3] font-bold text-gray-900 tracking-tight">
                        {log.title}
                      </h2>
                    </div>

                    {/* Card Right: Description & Accordions */}
                    <div className="lg:w-3/5 flex flex-col gap-8">
                      {log.description && (
                        <p className="text-[15px] text-gray-600 leading-relaxed">
                          {log.description}
                        </p>
                      )}

                      <div className="flex flex-col border-t border-gray-200/60 pt-2">
                        {/* Improvements */}
                        <details className="group border-b border-gray-200/60 last:border-b-0">
                          <summary className="flex justify-between items-center cursor-pointer py-4 text-[15px] font-medium text-gray-700 hover:text-gray-900 list-none [&::-webkit-details-marker]:hidden">
                            <span>Improvements ({log.improvements?.length || 0})</span>
                            <ChevronDown size={18} className="text-gray-400 group-open:rotate-180 transition-transform" />
                          </summary>
                          <div className="pb-5 pt-1">
                            {log.improvements?.length > 0 ? (
                              <ul className="list-disc pl-5 space-y-2 text-[14px] text-gray-600">
                                {log.improvements.map((item, idx) => <li key={idx}>{item}</li>)}
                              </ul>
                            ) : (
                              <p className="text-[14px] text-gray-500 italic">No improvements in this release.</p>
                            )}
                          </div>
                        </details>

                        {/* Fixes */}
                        <details className="group border-b border-gray-200/60 last:border-b-0">
                          <summary className="flex justify-between items-center cursor-pointer py-4 text-[15px] font-medium text-gray-700 hover:text-gray-900 list-none [&::-webkit-details-marker]:hidden">
                            <span>Fixes ({log.fixes?.length || 0})</span>
                            <ChevronDown size={18} className="text-gray-400 group-open:rotate-180 transition-transform" />
                          </summary>
                          <div className="pb-5 pt-1">
                            {log.fixes?.length > 0 ? (
                              <ul className="list-disc pl-5 space-y-2 text-[14px] text-gray-600">
                                {log.fixes.map((item, idx) => <li key={idx}>{item}</li>)}
                              </ul>
                            ) : (
                              <p className="text-[14px] text-gray-500 italic">No fixes in this release.</p>
                            )}
                          </div>
                        </details>

                        {/* Patches */}
                        <details className="group border-b border-gray-200/60 last:border-b-0">
                          <summary className="flex justify-between items-center cursor-pointer py-4 text-[15px] font-medium text-gray-700 hover:text-gray-900 list-none [&::-webkit-details-marker]:hidden">
                            <span>Patches ({log.breaking_changes?.length || 0})</span>
                            <ChevronDown size={18} className="text-gray-400 group-open:rotate-180 transition-transform" />
                          </summary>
                          <div className="pb-5 pt-1">
                            {log.breaking_changes?.length > 0 ? (
                              <ul className="list-disc pl-5 space-y-2 text-[14px] text-gray-600">
                                {log.breaking_changes.map((item, idx) => <li key={idx}>{item}</li>)}
                              </ul>
                            ) : (
                              <p className="text-[14px] text-gray-500 italic">No patches in this release.</p>
                            )}
                          </div>
                        </details>
                      </div>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="text-gray-500 text-center py-12">No releases found for this product.</div>
            )}
          </div>
        </div>
      </main>

      <footer className="mt-auto border-t border-gray-100 py-8 md:py-10 px-6 md:px-16 flex flex-col md:flex-row justify-between items-center bg-white gap-6 text-center md:text-left">
        <p className="text-gray-900 font-semibold text-sm">© 2026 tibERbu System. All rights reserved.</p>
        <div className="flex flex-wrap justify-center gap-6 md:gap-8">
          <Link to="#" className="text-gray-500 text-sm font-medium hover:text-gray-900 transition-colors">Support</Link>
          <Link to="#" className="text-gray-500 text-sm font-medium hover:text-gray-900 transition-colors">Privacy Policy</Link>
          <Link to="#" className="text-gray-500 text-sm font-medium hover:text-gray-900 transition-colors">Terms of Service</Link>
        </div>
      </footer>
    </div>
  );
};

export default ChangelogPage;
