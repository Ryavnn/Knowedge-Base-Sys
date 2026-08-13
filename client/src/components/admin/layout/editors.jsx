import { useState, useEffect } from "react";
import {
  Search,
  Mail,
  Shield,
  Clock,
  Filter,
  UserPlus,
  Loader2,
  X,
  Power,
  MoreVertical
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import adminServices from "../../../services/adminServices";

const bgColors = [
  "bg-indigo-500/15 text-indigo-600 dark:text-indigo-400",
  "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
  "bg-amber-500/15 text-amber-600 dark:text-amber-400",
  "bg-rose-500/15 text-rose-600 dark:text-rose-400",
  "bg-cyan-500/15 text-cyan-600 dark:text-cyan-400",
  "bg-purple-500/15 text-purple-600 dark:text-purple-400"
];

const getAvatarBg = (name) => {
  if (!name) return bgColors[0];
  const charCode = name.charCodeAt(0);
  return bgColors[charCode % bgColors.length];
};

const formatTimeAgo = (dateString) => {
  if (!dateString) return "Never";
  const date = new Date(dateString);
  const now = new Date();
  const diffInSeconds = Math.floor((now - date) / 1000);
  
  if (diffInSeconds < 60) return "Just now";
  if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)}m ago`;
  if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)}h ago`;
  return `${Math.floor(diffInSeconds / 86400)}d ago`;
};

const Editors = () => {
  const [searchTerm, setSearchTerm] = useState("");
  const [editors, setEditors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  // Add Editor Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState({ full_name: "", email: "", password: "" });
  const [submitting, setSubmitting] = useState(false);

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const data = await adminServices.getUsers();
      // Filter out 'viewer' to only show team members, or show all. Let's show admins and editors.
      const team = data.filter(u => u.role === "admin" || u.role === "editor");
      setEditors(team);
    } catch (err) {
      setError(err.message || "Failed to load team members");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleCreateEditor = async (e) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      await adminServices.createEditor(formData);
      setIsModalOpen(false);
      setFormData({ full_name: "", email: "", password: "" });
      fetchUsers(); // Refresh the list
    } catch (err) {
      alert(err.message || "Failed to create editor");
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (id) => {
    try {
      await adminServices.toggleUserActive(id);
      fetchUsers(); // Refresh to reflect changes
    } catch (err) {
      alert(err.message || "Failed to toggle user status");
    }
  };

  const filteredEditors = editors.filter(editor => 
    editor.full_name.toLowerCase().includes(searchTerm.toLowerCase()) || 
    editor.role.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="p-6 space-y-6 w-full max-w-[1600px] mx-auto animate-in fade-in duration-500 relative">
      {/* Header Section */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Editors & Team
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Manage your editorial team, roles, and content permissions.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button 
            onClick={() => setIsModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground text-sm font-medium rounded-lg hover:bg-primary/90 transition-colors shadow-sm"
          >
            <UserPlus className="size-4" />
            Add Editor
          </button>
        </div>
      </div>

      {/* Filters and Search */}
      <div className="bg-card text-card-foreground border border-border rounded-xl p-4 shadow-sm flex flex-col sm:flex-row gap-4 justify-between items-center">
        <div className="relative w-full sm:w-96">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search editors by name or role..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-background border border-input rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
          />
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <button className="inline-flex items-center gap-2 px-3 py-2 bg-background border border-input rounded-lg text-sm font-medium hover:bg-muted transition-colors w-full sm:w-auto justify-center">
            <Filter className="size-4" />
            Filters
          </button>
        </div>
      </div>

      {/* Loading & Error States */}
      {loading && (
        <div className="flex flex-col gap-2 p-6">
          <Skeleton className="h-10 w-full rounded-md" />
          <Skeleton className="h-10 w-full rounded-md" />
          <Skeleton className="h-10 w-full rounded-md" />
          <Skeleton className="h-10 w-full rounded-md" />
          <Skeleton className="h-10 w-full rounded-md" />
        </div>
      )}
      
      {error && !loading && (
        <div className="p-4 bg-rose-500/10 border border-rose-500/20 rounded-xl text-rose-600 text-sm text-center">
          {error}
        </div>
      )}

      {/* Editors Grid */}
      {!loading && !error && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredEditors.map((editor) => (
            <div 
              key={editor.id}
              className={`group bg-card border border-border rounded-xl p-5 shadow-sm hover:shadow-md hover:border-primary/20 transition-all duration-300 flex flex-col ${!editor.is_active ? 'opacity-70' : ''}`}
            >
              {/* Card Header */}
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className={`size-12 rounded-full flex items-center justify-center font-bold text-lg shrink-0 ${getAvatarBg(editor.full_name)}`}>
                    {editor.full_name.split(" ").slice(0,2).map(n => n[0]).join("").toUpperCase()}
                  </div>
                  <div>
                    <h3 className="font-semibold text-foreground tracking-tight group-hover:text-primary transition-colors">
                      {editor.full_name}
                    </h3>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <Shield className="size-3 text-muted-foreground" />
                      <span className="text-xs text-muted-foreground font-medium capitalize">
                        {editor.role}
                      </span>
                    </div>
                  </div>
                </div>
                
                <button 
                  onClick={() => handleToggleStatus(editor.id)}
                  title={editor.is_active ? "Deactivate User" : "Activate User"}
                  className={`p-1.5 rounded-md transition-colors ${editor.is_active ? 'text-muted-foreground hover:bg-rose-500/10 hover:text-rose-600' : 'text-rose-500 bg-rose-500/10 hover:bg-emerald-500/10 hover:text-emerald-600'}`}
                >
                  <Power className="size-4" />
                </button>
              </div>

              {/* Card Body */}
              <div className="space-y-3 mb-5 flex-1">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Mail className="size-4 shrink-0" />
                  <span className="truncate">{editor.email}</span>
                </div>
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Clock className="size-4 shrink-0" />
                  <span>Joined {new Date(editor.created_at).toLocaleDateString()}</span>
                </div>
              </div>

              {/* Card Footer */}
              <div className="pt-4 border-t border-border flex items-center justify-between mt-auto">
                <div className="flex items-center gap-2">
                  <span className={`flex size-2 rounded-full ${
                    editor.is_active ? 'bg-emerald-500' : 'bg-rose-500'
                  }`} />
                  <span className="text-xs font-medium text-muted-foreground">
                    {editor.is_active ? 'Active' : 'Inactive'}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Clock className="size-3" />
                  {formatTimeAgo(editor.last_login_at)}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {!loading && !error && filteredEditors.length === 0 && (
        <div className="text-center py-12 bg-card border border-border rounded-xl border-dashed">
          <div className="size-12 rounded-full bg-muted flex items-center justify-center mx-auto mb-3">
            <Search className="size-6 text-muted-foreground" />
          </div>
          <h3 className="text-sm font-medium text-foreground">No team members found</h3>
          <p className="text-xs text-muted-foreground mt-1">Try adjusting your search criteria</p>
        </div>
      )}

      {/* Add Editor Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-card border border-border w-full max-w-md rounded-2xl shadow-xl animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between p-5 border-b border-border">
              <h2 className="font-semibold text-lg">Add New Editor</h2>
              <button 
                onClick={() => setIsModalOpen(false)}
                className="p-1 text-muted-foreground hover:bg-muted hover:text-foreground rounded-md transition-colors"
              >
                <X className="size-5" />
              </button>
            </div>
            
            <form onSubmit={handleCreateEditor} className="p-5 space-y-4">
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-foreground">Full Name</label>
                <input
                  required
                  type="text"
                  placeholder="Jane Doe"
                  value={formData.full_name}
                  onChange={(e) => setFormData({...formData, full_name: e.target.value})}
                  className="w-full px-3 py-2 bg-background border border-input rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                />
              </div>
              
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-foreground">Email Address</label>
                <input
                  required
                  type="email"
                  placeholder="jane@example.com"
                  value={formData.email}
                  onChange={(e) => setFormData({...formData, email: e.target.value})}
                  className="w-full px-3 py-2 bg-background border border-input rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium text-foreground">Password</label>
                <input
                  required
                  minLength={8}
                  type="password"
                  placeholder="••••••••"
                  value={formData.password}
                  onChange={(e) => setFormData({...formData, password: e.target.value})}
                  className="w-full px-3 py-2 bg-background border border-input rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                />
                <p className="text-xs text-muted-foreground">Must be at least 8 characters long.</p>
              </div>

              <div className="pt-4 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-foreground hover:bg-muted rounded-lg transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground text-sm font-medium rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {submitting && <Loader2 className="size-4 animate-spin" />}
                  {submitting ? "Creating..." : "Create Editor"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Editors;