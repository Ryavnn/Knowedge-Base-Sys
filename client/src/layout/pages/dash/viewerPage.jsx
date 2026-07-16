import AppSidebar from "@/layout/ui/app-sidebar";
import { SidebarProvider, SidebarInset, SidebarTrigger } from "@/components/ui/sidebar";
import { Separator } from "@/components/ui/separator";
import Navbar from "@/layout/ui/navbar";
import ArticleDisplay from "@/layout/ui/article-display";
import DynamicBreadcrumb from "@/components/ui/DynamicBreadcrumb";
import { HeartPulse, Activity, UserCheck, Stethoscope, Network } from "lucide-react";

const viewerSidebarData = [
  {
    title: "Products",
    url: "#",
    items: [
      {
        title: "Taifa care",
        url: "#",
        icon: HeartPulse,
      },
      {
        title: "DHA care",
        url: "#",
        icon: Activity,
      },
      {
        title: "Afya Yangu",
        url: "#",
        icon: UserCheck,
      },
      {
        title: "TibERbu",
        url: "#",
        icon: Stethoscope,
      },
      {
        title: "Konvergenz",
        url: "#",
        icon: Network,
      },
    ],
  },
];

const ViewerPage = () => {
  return (
    <div>
      <SidebarProvider>
        <AppSidebar data={viewerSidebarData} />
        <SidebarInset>
          <Navbar />
          <header className="flex h-14 items-center gap-2 px-4 border-b">
            <SidebarTrigger className="ml-1" />
            <Separator
              orientation="vertical"
              className="mr-2 data-[orientation=vertical]:h-4"
            />
            <DynamicBreadcrumb />
          </header>
          <div className="flex">
            <ArticleDisplay />
          </div>
        </SidebarInset>
      </SidebarProvider>
    </div>
  );
};

export default ViewerPage;