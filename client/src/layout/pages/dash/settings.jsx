import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/authContext";
import { Button } from "@/components/ui/button";
import {
  User,
  Settings as SettingsIcon,
  Bell,
  Shield,
  ArrowLeft,
  Save,
  CheckCircle2,
  Mail,
  Smartphone,
  Globe,
  Palette,
  Eye,
  LogOut
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

const Settings = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("profile");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  // Form states (mocked preferences)
  const [prefs, setPrefs] = useState({
    emailNotifs: true,
    pushNotifs: false,
    autoSave: true,
    defaultView: "overview",
    theme: "system"
  });

  useEffect(() => {
    // Simulate loading user settings
    const timer = setTimeout(() => {
      const savedPrefs = localStorage.getItem("kb_editor_prefs");
      if (savedPrefs) {
        try {
          setPrefs(JSON.parse(savedPrefs));
        } catch (e) {
          // fallback to defaults
        }
      }
      setLoading(false);
    }, 600);
    return () => clearTimeout(timer);
  }, []);

  const handleSave = () => {
    setSaving(true);
    setTimeout(() => {
      localStorage.setItem("kb_editor_prefs", JSON.stringify(prefs));
      window.dispatchEvent(new Event("kb_prefs_updated"));
      setSaving(false);
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    }, 800);
  };

  const handleLogout = async () => {
    try {
      await logout();
      navigate("/login");
    } catch (e) {
      console.error(e);
    }
  };

  const handleBack = () => {
    if (user?.role === "admin") navigate("/admin-dash");
    else if (user?.role === "editor") navigate("/editor-dash");
    else navigate("/");
  };

  return (
    <div className="min-h-screen bg-background/50 flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-4 border-b bg-background/80 backdrop-blur px-6 shadow-sm">
        <Button variant="ghost" size="icon" onClick={handleBack} className="rounded-full">
          <ArrowLeft className="size-5" />
        </Button>
        <div className="flex items-center gap-2 font-semibold text-lg">
          <SettingsIcon className="size-5 text-primary" />
          System Settings
        </div>
        <div className="ml-auto flex items-center gap-4">
          <Button variant="outline" onClick={handleLogout} className="text-destructive hover:bg-destructive/10 hover:text-destructive border-destructive/20">
            <LogOut className="size-4 mr-2" />
            Log out
          </Button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto p-4 md:p-8 grid grid-cols-1 md:grid-cols-4 gap-8">
        
        {/* Sidebar Navigation */}
        <div className="md:col-span-1 space-y-1">
          <nav className="flex flex-col gap-1">
            <button
              onClick={() => setActiveTab("profile")}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all font-medium text-sm ${
                activeTab === "profile" 
                  ? "bg-primary text-primary-foreground shadow-md" 
                  : "hover:bg-muted text-muted-foreground hover:text-foreground"
              }`}
            >
              <User className="size-4" />
              Profile Details
            </button>
            <button
              onClick={() => setActiveTab("preferences")}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all font-medium text-sm ${
                activeTab === "preferences" 
                  ? "bg-primary text-primary-foreground shadow-md" 
                  : "hover:bg-muted text-muted-foreground hover:text-foreground"
              }`}
            >
              <SlidersIcon active={activeTab === "preferences"} />
              Editor Preferences
            </button>
            <button
              onClick={() => setActiveTab("notifications")}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all font-medium text-sm ${
                activeTab === "notifications" 
                  ? "bg-primary text-primary-foreground shadow-md" 
                  : "hover:bg-muted text-muted-foreground hover:text-foreground"
              }`}
            >
              <Bell className="size-4" />
              Notifications
            </button>
            <button
              onClick={() => setActiveTab("security")}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all font-medium text-sm ${
                activeTab === "security" 
                  ? "bg-primary text-primary-foreground shadow-md" 
                  : "hover:bg-muted text-muted-foreground hover:text-foreground"
              }`}
            >
              <Shield className="size-4" />
              Security
            </button>
          </nav>
        </div>

        {/* Main Content Area */}
        <div className="md:col-span-3">
          {loading ? (
            <div className="space-y-6">
              <Skeleton className="h-10 w-1/3 rounded-lg" />
              <div className="space-y-4 bg-card border rounded-2xl p-6">
                <Skeleton className="h-6 w-1/4 rounded" />
                <Skeleton className="h-10 w-full rounded-md" />
                <Skeleton className="h-10 w-full rounded-md" />
                <Skeleton className="h-10 w-2/3 rounded-md" />
              </div>
            </div>
          ) : (
            <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
              
              {/* PROFILE TAB */}
              {activeTab === "profile" && (
                <div className="space-y-6">
                  <div>
                    <h2 className="text-2xl font-bold tracking-tight text-foreground">Profile Details</h2>
                    <p className="text-muted-foreground">Manage your personal information and identity.</p>
                  </div>
                  
                  <div className="bg-card border border-border shadow-sm rounded-2xl p-6 space-y-6">
                    <div className="flex items-center gap-6">
                      <div className="size-20 rounded-full bg-primary/10 flex items-center justify-center text-primary border-2 border-primary/20">
                        <User className="size-10" />
                      </div>
                      <div>
                        <h3 className="font-semibold text-lg">{user?.full_name || "User Name"}</h3>
                        <p className="text-sm text-muted-foreground capitalize">{user?.role || "Editor"} Account</p>
                      </div>
                    </div>

                    <div className="grid gap-4 md:grid-cols-2 pt-4 border-t border-border/50">
                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Full Name</label>
                        <input 
                          type="text" 
                          disabled 
                          value={user?.full_name || ""}
                          className="flex h-10 w-full rounded-md border border-input bg-muted px-3 py-2 text-sm text-muted-foreground cursor-not-allowed"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Email Address</label>
                        <input 
                          type="email" 
                          disabled 
                          value={user?.email || ""}
                          className="flex h-10 w-full rounded-md border border-input bg-muted px-3 py-2 text-sm text-muted-foreground cursor-not-allowed"
                        />
                      </div>
                    </div>
                    <p className="text-xs text-muted-foreground flex items-center gap-1.5 mt-2">
                      <Shield className="size-3" /> Identity details are managed by system administrators.
                    </p>
                  </div>
                </div>
              )}

              {/* PREFERENCES TAB */}
              {activeTab === "preferences" && (
                <div className="space-y-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-2xl font-bold tracking-tight text-foreground">Editor Preferences</h2>
                      <p className="text-muted-foreground">Customize your authoring and dashboard experience.</p>
                    </div>
                    <Button onClick={handleSave} disabled={saving} className="gap-2 rounded-xl">
                      {saving ? (
                        <div className="size-4 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
                      ) : saved ? (
                        <CheckCircle2 className="size-4" />
                      ) : (
                        <Save className="size-4" />
                      )}
                      {saved ? "Saved!" : "Save Preferences"}
                    </Button>
                  </div>
                  
                  <div className="bg-card border border-border shadow-sm rounded-2xl p-6 space-y-8">
                    
                    {/* Auto Save */}
                    <div className="flex items-start justify-between gap-4">
                      <div className="space-y-1">
                        <h4 className="font-medium text-foreground flex items-center gap-2">
                          <Save className="size-4 text-primary" /> Auto-save Drafts
                        </h4>
                        <p className="text-sm text-muted-foreground">Automatically save your work in the article editor every 30 seconds to prevent data loss.</p>
                      </div>
                      <label className="relative inline-flex items-center cursor-pointer shrink-0">
                        <input 
                          type="checkbox" 
                          className="sr-only peer" 
                          checked={prefs.autoSave}
                          onChange={(e) => setPrefs({...prefs, autoSave: e.target.checked})}
                        />
                        <div className="w-11 h-6 bg-muted peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
                      </label>
                    </div>
                    
                    <hr className="border-border/50" />

                    {/* Default View */}
                    <div className="space-y-3">
                      <h4 className="font-medium text-foreground flex items-center gap-2">
                        <Eye className="size-4 text-primary" /> Default Dashboard View
                      </h4>
                      <p className="text-sm text-muted-foreground">Choose which page opens automatically when you log into the editor dashboard.</p>
                      
                      <div className="grid grid-cols-2 gap-4 mt-2">
                        <button 
                          onClick={() => setPrefs({...prefs, defaultView: "overview"})}
                          className={`p-4 rounded-xl border text-left transition-all ${prefs.defaultView === "overview" ? "border-primary bg-primary/5 ring-1 ring-primary" : "border-border hover:border-primary/50 bg-background"}`}
                        >
                          <div className="font-medium text-sm mb-1 text-foreground">Metrics Overview</div>
                          <div className="text-xs text-muted-foreground">See charts and performance metrics first.</div>
                        </button>
                        <button 
                          onClick={() => setPrefs({...prefs, defaultView: "articles"})}
                          className={`p-4 rounded-xl border text-left transition-all ${prefs.defaultView === "articles" ? "border-primary bg-primary/5 ring-1 ring-primary" : "border-border hover:border-primary/50 bg-background"}`}
                        >
                          <div className="font-medium text-sm mb-1 text-foreground">Articles List</div>
                          <div className="text-xs text-muted-foreground">Jump straight into writing and managing articles.</div>
                        </button>
                      </div>
                    </div>

                    <hr className="border-border/50" />

                    {/* Appearance */}
                    <div className="space-y-3">
                      <h4 className="font-medium text-foreground flex items-center gap-2">
                        <Palette className="size-4 text-primary" /> Appearance Theme
                      </h4>
                      <p className="text-sm text-muted-foreground">Select your preferred visual theme for the system.</p>
                      
                      <div className="flex gap-2">
                        {["light", "dark", "system"].map(t => (
                          <button
                            key={t}
                            onClick={() => setPrefs({...prefs, theme: t})}
                            className={`px-4 py-2 rounded-lg text-sm font-medium capitalize border transition-all ${prefs.theme === t ? "bg-primary text-primary-foreground border-primary" : "bg-background text-foreground border-border hover:bg-muted"}`}
                          >
                            {t}
                          </button>
                        ))}
                      </div>
                    </div>

                  </div>
                </div>
              )}

              {/* NOTIFICATIONS TAB */}
              {activeTab === "notifications" && (
                <div className="space-y-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-2xl font-bold tracking-tight text-foreground">Notification Settings</h2>
                      <p className="text-muted-foreground">Manage how the system communicates with you.</p>
                    </div>
                    <Button onClick={handleSave} disabled={saving} className="gap-2 rounded-xl">
                      {saving ? (
                        <div className="size-4 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
                      ) : saved ? (
                        <CheckCircle2 className="size-4" />
                      ) : (
                        <Save className="size-4" />
                      )}
                      {saved ? "Saved!" : "Save Changes"}
                    </Button>
                  </div>
                  
                  <div className="bg-card border border-border shadow-sm rounded-2xl p-6 space-y-8">
                    <div className="flex items-start justify-between gap-4">
                      <div className="space-y-1">
                        <h4 className="font-medium text-foreground flex items-center gap-2">
                          <Mail className="size-4 text-primary" /> Email Notifications
                        </h4>
                        <p className="text-sm text-muted-foreground">Receive daily digests of new reader feedback and editorial reviews directly to your email.</p>
                      </div>
                      <label className="relative inline-flex items-center cursor-pointer shrink-0">
                        <input 
                          type="checkbox" 
                          className="sr-only peer" 
                          checked={prefs.emailNotifs}
                          onChange={(e) => setPrefs({...prefs, emailNotifs: e.target.checked})}
                        />
                        <div className="w-11 h-6 bg-muted peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
                      </label>
                    </div>
                    
                    <hr className="border-border/50" />
                    
                    <div className="flex items-start justify-between gap-4">
                      <div className="space-y-1">
                        <h4 className="font-medium text-foreground flex items-center gap-2">
                          <Globe className="size-4 text-primary" /> In-App Alerts
                        </h4>
                        <p className="text-sm text-muted-foreground">Show notification dots in the sidebar when your drafts are approved or rejected by an admin.</p>
                      </div>
                      <label className="relative inline-flex items-center cursor-pointer shrink-0">
                        <input 
                          type="checkbox" 
                          className="sr-only peer" 
                          checked={prefs.pushNotifs}
                          onChange={(e) => setPrefs({...prefs, pushNotifs: e.target.checked})}
                        />
                        <div className="w-11 h-6 bg-muted peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
                      </label>
                    </div>
                  </div>
                </div>
              )}

              {/* SECURITY TAB */}
              {activeTab === "security" && (
                <div className="space-y-6">
                  <div>
                    <h2 className="text-2xl font-bold tracking-tight text-foreground">Security & Access</h2>
                    <p className="text-muted-foreground">Manage your account security parameters.</p>
                  </div>
                  
                  <div className="bg-card border border-border shadow-sm rounded-2xl p-6 space-y-6">
                    <div className="space-y-3">
                      <h4 className="font-medium text-foreground">Password Authentication</h4>
                      <p className="text-sm text-muted-foreground">If you need to update your password, you can initiate a reset link to your email address.</p>
                      <Button variant="outline" className="mt-2" onClick={() => navigate('/reset-password')}>
                        Request Password Reset
                      </Button>
                    </div>

                    <hr className="border-border/50" />

                    <div className="space-y-3">
                      <h4 className="font-medium text-foreground">Active Sessions</h4>
                      <p className="text-sm text-muted-foreground">You are currently logged in from this browser. If you suspect unauthorized access, log out of all devices.</p>
                      <Button variant="destructive" className="mt-2" onClick={handleLogout}>
                        Sign out everywhere
                      </Button>
                    </div>
                  </div>
                </div>
              )}

            </div>
          )}
        </div>
      </main>
    </div>
  );
};

// Helper for dynamic icon in tabs
function SlidersIcon({ active }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <line x1="4" x2="20" y1="21" y2="14" />
      <line x1="4" x2="20" y1="10" y2="3" />
      <line x1="12" x2="12" y1="21" y2="12" />
      <line x1="12" x2="12" y1="8" y2="3" />
      <circle cx="12" cy="10" r="2" fill={active ? "currentColor" : "none"} />
    </svg>
  );
}

export default Settings;