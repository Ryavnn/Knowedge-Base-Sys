import { useLocation } from "react-router-dom";

/**
 * Maps URL path segments to human-readable labels.
 * Add new routes here as the app grows.
 */
const SEGMENT_LABELS = {
  "editor-dash": "Editor Dashboard",
  "admin-dash": "Admin Dashboard",
  "viewer-page": "Knowledge Base",
  "articles": "Articles",
  "drafts": "Drafts",
  "reviews": "Pending Reviews",
  "submissions": "Submissions",
  "create-article": "Create Article",
  "edit-article": "Edit Article",
  "settings": "Settings",
};

/**
 * useBreadcrumbs
 *
 * Parses the current URL path into an array of breadcrumb segments.
 *
 * Each segment has:
 *   { label: string, href: string, isLast: boolean }
 *
 * Example:
 *   /editor-dash/create-article
 *   → [
 *       { label: "Editor Dashboard", href: "/editor-dash", isLast: false },
 *       { label: "Create Article",   href: "/editor-dash/create-article", isLast: true },
 *     ]
 */
export function useBreadcrumbs() {
  const { pathname } = useLocation();

  const segments = pathname.split("/").filter(Boolean);

  const crumbs = segments.map((segment, index) => {
    const href = "/" + segments.slice(0, index + 1).join("/");
    const label = SEGMENT_LABELS[segment] ?? segment
      .split("-")
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ");

    return {
      label,
      href,
      isLast: index === segments.length - 1,
    };
  });

  return crumbs;
}
