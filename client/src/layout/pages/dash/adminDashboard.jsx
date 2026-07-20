import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import AppSidebar from "@/layout/ui/app-sidebar"
import { Clock, User, Database, Toolbox } from "lucide-react";
import { Outlet } from "react-router-dom";

const adminSidebarData = [
  {
    title: "System Management",
    url: "#",
    items: [
      {
        title: "Dashboard",
        url: "/editor-dash/drafts",
        icon: Database,
      },
      {
        title: "Editors",
        url: "/editor-dash/articles",
        icon: User,
      },
      {
        title: "Pending Reviews",
        url: "/editor-dash/reviews",
        icon: Clock,
      },
      {
        title: "Products",
        url: "/editor-dash/submissions",
        icon: Toolbox,
      },
    ],
  },
];
const AdminDashboard = () => {
  return (
    <SidebarProvider>
      <AppSidebar data={adminSidebarData}/>
      <SidebarInset>
        <Outlet />
      </SidebarInset>
    </SidebarProvider>
  )
}

export default AdminDashboard