import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar"
import { Separator } from "@/components/ui/separator";
import AppSidebar from "@/layout/ui/app-sidebar"
import DynamicBreadcrumb from "@/components/ui/DynamicBreadcrumb";
import { Database, User, Clock, Toolbox, MessageSquare } from "lucide-react";
import { Outlet } from "react-router-dom";

const adminSidebarData = [
  {
    title: "System Management",
    url: "#",
    items: [
      {
        title: "Dashboard",
        url: "/admin-dash/admin-preview",
        icon: Database,
      },
      {
        title: "Editors",
        url: "/admin-dash/editors-tab",
        icon: User,
      },
      {
        title: "Articles",
        url: "/admin-dash/articles-tab",
        icon: Clock,
      },
      {
        title: "Products",
        url: "/admin-dash/products-tab",
        icon: Toolbox,
      },
      {
        title: "Changelogs",
        url: "/admin-dash/changelogs-tab",
        icon: Toolbox,
      },
      {
        title: "Reviews & Feedback",
        url: "/admin-dash/reviews&feedback",
        icon: MessageSquare,
      },
    ],
  },
];
const AdminDashboard = () => {
  return (
    <SidebarProvider>
      <AppSidebar data={adminSidebarData}/>
      <SidebarInset>
        <header className="flex h-16 shrink-0 items-center gap-2 px-4 border-b">
          <SidebarTrigger className="ml-1" />
          <Separator orientation="vertical" className="mr-2 data-[orientation=vertical]:h-4" />
          <DynamicBreadcrumb />
        </header>
        <Outlet />
      </SidebarInset>
    </SidebarProvider>
  )
}

export default AdminDashboard