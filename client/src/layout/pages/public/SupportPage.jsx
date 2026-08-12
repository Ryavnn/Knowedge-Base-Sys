import { useState } from 'react';
import { Link } from 'react-router-dom';
import { 
  Search, AlertTriangle, AlertCircle, RefreshCw, Activity, 
  ArrowRight, Upload, CheckCircle2, ChevronDown, UserX,
  FileText, Package
} from 'lucide-react';

import PublicNavbar from '../../ui/PublicNavbar';

const SupportPage = () => {
  return (
    <div className="min-h-screen flex flex-col font-sans text-gray-900 bg-gray-50">
      <PublicNavbar />

      <main className="flex-1 w-full max-w-7xl mx-auto px-6 py-12 md:py-16">
        {/* Header Section */}
        <div className="text-center mb-12 md:mb-16">
          <h1 className="text-4xl md:text-5xl font-extrabold mb-4 text-gray-900">Still experiencing an issue?</h1>
          <p className="text-lg text-gray-600 max-w-2xl mx-auto mb-10 leading-relaxed">
            If you've followed the recommended troubleshooting steps and the problem persists, 
            use the options below to get further assistance.
          </p>
          <div className="flex justify-center gap-4 flex-wrap">
            <Link to="/" className="bg-red-700 text-white px-6 py-3 rounded-full font-medium text-sm flex items-center gap-2 hover:bg-red-800 transition-colors shadow-sm">
              <Search size={16} /> Search the Knowledge Base
            </Link>
            <button className="bg-white border border-gray-200 text-gray-700 px-6 py-3 rounded-full font-medium text-sm flex items-center gap-2 hover:border-red-700 hover:text-red-700 hover:bg-red-50 transition-colors shadow-sm">
              <AlertTriangle size={16} /> Report an Issue
            </button>
            <button className="bg-white border border-gray-200 text-gray-700 px-6 py-3 rounded-full font-medium text-sm flex items-center gap-2 hover:border-red-700 hover:text-red-700 hover:bg-red-50 transition-colors shadow-sm">
              <FileText size={16} /> Contact Support
            </button>
          </div>
        </div>

        {/* Top Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 mb-8">
          {/* Left Column */}
          <div className="lg:col-span-4">
            <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden h-full flex flex-col shadow-sm">
              <div className="p-6 md:p-8 border-b border-gray-100 flex items-center gap-3">
                <CheckCircle2 className="text-red-700" size={24} />
                <h3 className="font-bold text-xl text-gray-900">Have you tried these?</h3>
              </div>
              <div className="p-6 md:p-8 flex-1">
                <ul className="space-y-4 text-[15px] text-gray-600 leading-relaxed">
                  <li className="flex gap-3"><CheckCircle2 size={18} className="text-gray-300 shrink-0 mt-0.5" /> Restart the application or device.</li>
                  <li className="flex gap-3"><CheckCircle2 size={18} className="text-gray-300 shrink-0 mt-0.5" /> Log out and log back in.</li>
                  <li className="flex gap-3"><CheckCircle2 size={18} className="text-gray-300 shrink-0 mt-0.5" /> Check your network connection.</li>
                  <li className="flex gap-3"><CheckCircle2 size={18} className="text-gray-300 shrink-0 mt-0.5" /> Clear browser cache and cookies.</li>
                  <li className="flex gap-3"><CheckCircle2 size={18} className="text-gray-300 shrink-0 mt-0.5" /> Ensure the app is fully updated.</li>
                  <li className="flex gap-3"><CheckCircle2 size={18} className="text-gray-300 shrink-0 mt-0.5" /> Search the KB for exact error codes.</li>
                </ul>
              </div>
              <div className="bg-gray-50 p-6 text-center border-t border-gray-100">
                <p className="text-sm text-gray-500 mb-2">Still experiencing the problem?</p>
                <button className="text-red-700 text-sm font-bold hover:underline flex items-center justify-center gap-1 mx-auto transition-colors">
                  Report a Persistent Issue <ArrowRight size={14} />
                </button>
              </div>
            </div>
          </div>

          {/* Right Column */}
          <div className="lg:col-span-8">
            <div className="flex items-center gap-2 mb-6 px-2">
              <AlertTriangle className="text-gray-700" size={24} />
              <h2 className="font-bold text-2xl text-gray-900">Common Persistent Issues</h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 h-[calc(100%-3rem)]">
              {/* Card 1 */}
              <div className="bg-white p-6 md:p-8 rounded-2xl border border-gray-200 flex flex-col hover:-translate-y-1 hover:shadow-lg transition-all cursor-pointer group">
                <div className="flex items-center gap-3 mb-4">
                  <div className="bg-gray-50 w-12 h-12 rounded-xl flex items-center justify-center text-gray-600 group-hover:bg-red-50 group-hover:text-red-700 transition-colors"><UserX size={24} /></div>
                  <h4 className="font-bold text-xl text-gray-900 group-hover:text-red-700 transition-colors">Login Problems</h4>
                </div>
                <p className="text-[15px] text-gray-500 mb-6 flex-1 leading-relaxed">Authentication failures, MFA loops, or locked accounts after multiple attempts.</p>
                <div className="text-red-700 text-sm font-semibold flex items-center gap-1 group-hover:underline">
                  View troubleshooting <ArrowRight size={14} />
                </div>
              </div>
              {/* Card 2 */}
              <div className="bg-white p-6 md:p-8 rounded-2xl border border-gray-200 flex flex-col hover:-translate-y-1 hover:shadow-lg transition-all cursor-pointer group">
                <div className="flex items-center gap-3 mb-4">
                  <div className="bg-gray-50 w-12 h-12 rounded-xl flex items-center justify-center text-gray-600 group-hover:bg-red-50 group-hover:text-red-700 transition-colors"><AlertCircle size={24} /></div>
                  <h4 className="font-bold text-xl text-gray-900 group-hover:text-red-700 transition-colors">System Errors</h4>
                </div>
                <p className="text-[15px] text-gray-500 mb-6 flex-1 leading-relaxed">500 Internal Server errors, crashes, or unhandled exception popups.</p>
                <div className="text-red-700 text-sm font-semibold flex items-center gap-1 group-hover:underline">
                  View troubleshooting <ArrowRight size={14} />
                </div>
              </div>
              {/* Card 3 */}
              <div className="bg-white p-6 md:p-8 rounded-2xl border border-gray-200 flex flex-col hover:-translate-y-1 hover:shadow-lg transition-all cursor-pointer group">
                <div className="flex items-center gap-3 mb-4">
                  <div className="bg-gray-50 w-12 h-12 rounded-xl flex items-center justify-center text-gray-600 group-hover:bg-red-50 group-hover:text-red-700 transition-colors"><RefreshCw size={24} /></div>
                  <h4 className="font-bold text-xl text-gray-900 group-hover:text-red-700 transition-colors">Data Not Updating</h4>
                </div>
                <p className="text-[15px] text-gray-500 mb-6 flex-1 leading-relaxed">Dashboards showing stale information or saves not reflecting in real-time.</p>
                <div className="text-red-700 text-sm font-semibold flex items-center gap-1 group-hover:underline">
                  View troubleshooting <ArrowRight size={14} />
                </div>
              </div>
              {/* Card 4 */}
              <div className="bg-white p-6 md:p-8 rounded-2xl border border-gray-200 flex flex-col hover:-translate-y-1 hover:shadow-lg transition-all cursor-pointer group">
                <div className="flex items-center gap-3 mb-4">
                  <div className="bg-gray-50 w-12 h-12 rounded-xl flex items-center justify-center text-gray-600 group-hover:bg-red-50 group-hover:text-red-700 transition-colors"><Activity size={24} /></div>
                  <h4 className="font-bold text-xl text-gray-900 group-hover:text-red-700 transition-colors">Slow Performance</h4>
                </div>
                <p className="text-[15px] text-gray-500 mb-6 flex-1 leading-relaxed">Pages taking {'>'}5 seconds to load, laggy UI, or timeout errors on large queries.</p>
                <div className="text-red-700 text-sm font-semibold flex items-center gap-1 group-hover:underline">
                  View troubleshooting <ArrowRight size={14} />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Section */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 mt-12">
          {/* Main Form */}
          <div className="lg:col-span-8 bg-white rounded-2xl border border-gray-200 p-8 shadow-sm">
            <h2 className="text-2xl font-bold mb-2 text-gray-900">Report a Persistent Issue</h2>
            <p className="text-[15px] text-gray-500 mb-8 border-b border-gray-100 pb-6">
              Please provide detailed information so our technical team can investigate efficiently.
            </p>
            
            <form className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">Category <span className="text-red-500">*</span></label>
                  <div className="relative">
                    <select className="w-full border border-gray-300 rounded-lg py-3 px-4 appearance-none text-[15px] text-gray-700 bg-white focus:outline-none focus:border-red-700 focus:ring-1 focus:ring-red-700 transition-shadow">
                      <option>Select category...</option>
                      <option>Authentication</option>
                      <option>Performance</option>
                      <option>Bug/Error</option>
                    </select>
                    <ChevronDown size={18} className="absolute right-4 top-3.5 text-gray-400 pointer-events-none" />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">When did the issue start? <span className="text-red-500">*</span></label>
                  <input type="datetime-local" className="w-full border border-gray-300 rounded-lg py-2.5 px-4 text-[15px] text-gray-700 bg-white focus:outline-none focus:border-red-700 focus:ring-1 focus:ring-red-700 transition-shadow" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">What are you experiencing? <span className="text-red-500">*</span></label>
                <textarea rows="4" className="w-full border border-gray-300 rounded-lg p-4 text-[15px] focus:outline-none focus:border-red-700 focus:ring-1 focus:ring-red-700 transition-shadow" placeholder="Describe the expected behavior vs. actual behavior..."></textarea>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-3">How often does this occur?</label>
                <div className="flex gap-6">
                  <label className="flex items-center gap-2 text-[15px] text-gray-700 cursor-pointer"><input type="radio" name="frequency" className="w-4 h-4 text-red-700 focus:ring-red-700 border-gray-300" defaultChecked /> Constantly</label>
                  <label className="flex items-center gap-2 text-[15px] text-gray-700 cursor-pointer"><input type="radio" name="frequency" className="w-4 h-4 text-red-700 focus:ring-red-700 border-gray-300" /> Intermittently</label>
                  <label className="flex items-center gap-2 text-[15px] text-gray-700 cursor-pointer"><input type="radio" name="frequency" className="w-4 h-4 text-red-700 focus:ring-red-700 border-gray-300" /> Just once</label>
                </div>
              </div>

              <div className="bg-gray-50 rounded-xl p-6 border border-gray-200">
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-4">Troubleshooting already attempted</label>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <label className="flex items-center gap-3 text-[15px] text-gray-700 cursor-pointer"><input type="checkbox" className="rounded text-red-700 focus:ring-red-700 w-4 h-4 border-gray-300" /> System Restart</label>
                  <label className="flex items-center gap-3 text-[15px] text-gray-700 cursor-pointer"><input type="checkbox" className="rounded text-red-700 focus:ring-red-700 w-4 h-4 border-gray-300" /> Cleared Cache</label>
                  <label className="flex items-center gap-3 text-[15px] text-gray-700 cursor-pointer"><input type="checkbox" className="rounded text-red-700 focus:ring-red-700 w-4 h-4 border-gray-300" /> Tested different network</label>
                  <label className="flex items-center gap-3 text-[15px] text-gray-700 cursor-pointer"><input type="checkbox" className="rounded text-red-700 focus:ring-red-700 w-4 h-4 border-gray-300" /> Checked for updates</label>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">Related Knowledge Base Article (Optional)</label>
                <div className="relative">
                  <Search size={18} className="absolute left-4 top-3.5 text-gray-400" />
                  <input type="text" className="w-full border border-gray-300 rounded-lg py-3 pl-11 pr-4 text-[15px] focus:outline-none focus:border-red-700 focus:ring-1 focus:ring-red-700 transition-shadow" placeholder="Search for article IDs or titles..." />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">Error message (If applicable)</label>
                <textarea rows="3" className="w-full border border-gray-300 rounded-lg p-4 text-[13px] font-mono text-gray-600 bg-gray-50 focus:outline-none focus:border-red-700 focus:ring-1 focus:ring-red-700 transition-shadow" placeholder="Paste raw error logs or codes here..."></textarea>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">Attachments (Screenshots/Logs)</label>
                <div className="border-2 border-dashed border-gray-300 rounded-xl p-10 text-center bg-gray-50 hover:bg-gray-100 transition-colors cursor-pointer group">
                  <Upload size={28} className="mx-auto text-gray-400 mb-3 group-hover:text-red-700 transition-colors" />
                  <p className="font-bold text-[15px] text-gray-700 mb-1">Drag and drop files here</p>
                  <p className="text-sm text-gray-500">or click to browse (Max 10MB per file)</p>
                </div>
              </div>
              
              <div className="pt-6 flex justify-end border-t border-gray-100">
                <button type="button" className="bg-red-700 text-white px-8 py-3.5 rounded-full font-bold text-[15px] flex items-center gap-2 hover:bg-red-800 transition-colors shadow-sm">
                  Submit Support Request <ArrowRight size={18} />
                </button>
              </div>
            </form>
          </div>

          {/* Sidebar */}
          <div className="lg:col-span-4 space-y-8">
            {/* Request Preview */}
            <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm">
              <div className="bg-gray-50 px-6 py-4 border-b border-gray-200 flex justify-between items-center">
                <span className="font-bold text-[13px] text-gray-900 uppercase tracking-wider">Recent Request Preview</span>
                <span className="text-[11px] text-gray-500 font-mono tracking-wide">#KMS-2026-014B2</span>
              </div>
              <div className="p-6">
                <h4 className="font-bold text-[15px] text-gray-900 mb-3">API Timeout during sync</h4>
                <div className="flex gap-2 mb-8">
                  <span className="bg-gray-100 text-gray-700 text-[10px] px-2.5 py-1 rounded-full font-bold uppercase tracking-wider">Under Investigation</span>
                  <span className="bg-indigo-50 text-indigo-700 text-[10px] px-2.5 py-1 rounded-full font-bold uppercase tracking-wider">Medium Priority</span>
                </div>
                
                <div className="relative pl-7 space-y-8">
                  {/* Vertical Line */}
                  <div className="absolute left-[11px] top-2 bottom-2 w-px bg-gray-200 z-0"></div>
                  
                  {/* Step 1 */}
                  <div className="relative z-10 flex gap-4">
                    <div className="bg-red-700 text-white w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5">
                      <CheckCircle2 size={14} />
                    </div>
                    <div>
                      <h5 className="text-[13px] font-bold text-gray-900">Submitted</h5>
                      <p className="text-[11px] text-gray-500 mt-1">Oct 24, 09:15 AM</p>
                    </div>
                  </div>
                  
                  {/* Step 2 */}
                  <div className="relative z-10 flex gap-4">
                    <div className="bg-white border-2 border-red-700 text-red-700 w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5">
                      <Search size={12} strokeWidth={3} />
                    </div>
                    <div>
                      <h5 className="text-[13px] font-bold text-gray-900">Under Investigation</h5>
                      <p className="text-[11px] text-gray-500 mt-1">Assigned to Tech Support</p>
                    </div>
                  </div>
                  
                  {/* Step 3 */}
                  <div className="relative z-10 flex gap-4 opacity-40">
                    <div className="bg-white border-2 border-gray-300 w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5">
                    </div>
                    <div>
                      <h5 className="text-[13px] font-bold text-gray-900">Resolution</h5>
                    </div>
                  </div>
                </div>
              </div>
              <div className="border-t border-gray-100 p-4 text-center bg-gray-50 hover:bg-gray-100 transition-colors">
                <button className="text-[13px] text-red-700 font-bold hover:underline">View all requests</button>
              </div>
            </div>

            {/* SLAs */}
            <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm">
              <div className="p-6 border-b border-gray-100 flex items-center gap-2">
                <Activity size={18} className="text-gray-500" />
                <h4 className="font-bold text-[15px] text-gray-900">How Support Works (SLAs)</h4>
              </div>
              <div className="p-6 space-y-4">
                <div className="border border-gray-200 rounded-xl p-4 bg-gray-50 hover:border-gray-300 transition-colors">
                  <div className="flex justify-between items-center mb-1.5">
                    <span className="text-[13px] font-bold text-gray-900">Level 1: General</span>
                    <span className="text-[10px] bg-white border border-gray-200 px-2 py-0.5 rounded text-gray-600 font-mono">≤ 4h</span>
                  </div>
                  <p className="text-xs text-gray-500 leading-relaxed">Basic troubleshooting, password resets, access issues.</p>
                </div>
                
                <div className="border border-gray-200 rounded-xl p-4 bg-gray-50 hover:border-gray-300 transition-colors">
                  <div className="flex justify-between items-center mb-1.5">
                    <span className="text-[13px] font-bold text-gray-900">Level 2: Technical</span>
                    <span className="text-[10px] bg-white border border-gray-200 px-2 py-0.5 rounded text-gray-600 font-mono">≤ 8h</span>
                  </div>
                  <p className="text-xs text-gray-500 leading-relaxed">System errors, complex configurations, data anomalies.</p>
                </div>
                
                <div className="border border-gray-200 rounded-xl p-4 bg-gray-50 hover:border-gray-300 transition-colors">
                  <div className="flex justify-between items-center mb-1.5">
                    <span className="text-[13px] font-bold text-gray-900">Level 3: Engineering</span>
                    <span className="text-[10px] bg-white border border-gray-200 px-2 py-0.5 rounded text-gray-600 font-mono">≤ 24h</span>
                  </div>
                  <p className="text-xs text-gray-500 leading-relaxed">Bug fixes, deep integrations, database interventions.</p>
                </div>
              </div>
            </div>
            
          </div>
        </div>
      </main>

      <footer className="mt-auto border-t border-gray-200 py-8 md:py-10 px-6 lg:px-16 flex flex-col md:flex-row justify-between items-center bg-white gap-6 text-center md:text-left">
        <p className="text-gray-900 font-semibold">© 2026 KnowledgeBase System. All rights reserved.</p>
        <div className="flex flex-wrap justify-center gap-6 md:gap-8">
          <Link to="/" className="text-gray-600 text-sm font-medium hover:text-gray-900 transition-colors">Knowledge Base</Link>
          <Link to="/support" className="text-gray-600 text-sm font-medium hover:text-gray-900 transition-colors">Support</Link>
          <Link to="#" className="text-gray-600 text-sm font-medium hover:text-gray-900 transition-colors">System Status</Link>
          <Link to="#" className="text-gray-600 text-sm font-medium hover:text-gray-900 transition-colors">Privacy Policy</Link>
        </div>
      </footer>
    </div>
  );
};

export default SupportPage;
