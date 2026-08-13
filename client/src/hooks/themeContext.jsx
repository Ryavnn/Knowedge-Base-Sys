import { createContext, useContext, useEffect, useState } from "react";

const ThemeContext = createContext();

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState("system");

  useEffect(() => {
    // Load preference from our unified settings
    const loadTheme = () => {
      try {
        const savedPrefs = localStorage.getItem("kb_editor_prefs");
        if (savedPrefs) {
          const parsed = JSON.parse(savedPrefs);
          if (parsed.theme) {
            setTheme(parsed.theme);
            return;
          }
        }
      } catch (e) {}
    };
    loadTheme();
    
    // Listen for storage changes in case settings are updated in another tab or same window
    const handleStorage = () => loadTheme();
    window.addEventListener("storage", handleStorage);
    // Custom event to trigger re-render on save
    window.addEventListener("kb_prefs_updated", handleStorage);
    
    return () => {
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener("kb_prefs_updated", handleStorage);
    };
  }, []);

  useEffect(() => {
    const root = window.document.documentElement;
    root.classList.remove("light", "dark");

    if (theme === "system") {
      const systemTheme = window.matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light";
      root.classList.add(systemTheme);
      return;
    }

    root.classList.add(theme);
  }, [theme]);

  return (
    <ThemeContext.Provider value={{ theme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export const useTheme = () => useContext(ThemeContext);
