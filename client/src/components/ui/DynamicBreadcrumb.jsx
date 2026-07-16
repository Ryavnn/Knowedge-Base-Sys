import { Link } from "react-router-dom";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { useBreadcrumbs } from "@/hooks/useBreadcrumbs";

/**
 * DynamicBreadcrumb
 *
 * Renders a live breadcrumb trail that updates automatically as the user
 * navigates. Non-final segments are clickable links; the final segment is
 * shown as the current page (non-clickable).
 *
 * Usage:
 *   <DynamicBreadcrumb />
 */
const DynamicBreadcrumb = () => {
  const crumbs = useBreadcrumbs();

  if (crumbs.length === 0) return null;

  return (
    <Breadcrumb>
      <BreadcrumbList>
        {crumbs.map((crumb, index) => (
          <span key={crumb.href} className="flex items-center gap-1.5">
            {/* Separator before every item except the first */}
            {index > 0 && <BreadcrumbSeparator className="hidden md:block" />}

            <BreadcrumbItem>
              {crumb.isLast ? (
                <BreadcrumbPage>{crumb.label}</BreadcrumbPage>
              ) : (
                <Link
                  to={crumb.href}
                  className="transition-colors hover:text-foreground text-muted-foreground text-sm"
                >
                  {crumb.label}
                </Link>
              )}
            </BreadcrumbItem>
          </span>
        ))}
      </BreadcrumbList>
    </Breadcrumb>
  );
};

export default DynamicBreadcrumb;
