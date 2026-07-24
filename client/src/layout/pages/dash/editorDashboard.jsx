import {
  SidebarProvider,
  SidebarInset,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { Separator } from "@/components/ui/separator";
import AppSidebar from "@/layout/ui/app-sidebar";
import { Outlet } from "react-router-dom";
import DynamicBreadcrumb from "@/components/ui/DynamicBreadcrumb";
import {
  FilePlus,
  FileText,
  Clock,
  Send,
  Globe,
} from "lucide-react";

const editorSidebardata = [
  {
    title: "Article Management",
    url: "#",
    items: [
      {
        title: "Articles",
        url: "/editor-dash/articles",
        icon: FilePlus,
      },
      {
        title: "Drafts",
        url: "/editor-dash/drafts",
        icon: FileText,
      },
      {
        title: "Pending Reviews",
        url: "/editor-dash/reviews",
        icon: Clock,
      },
      {
        title: "Submissions",
        url: "/editor-dash/submissions",
        icon: Send,
      },
    ],
  },
  {
    title: "Public View",
    url: "#",
    items: [
      {
        title: "Knowledge Base",
        url: "/viewer-page",
        icon: Globe,
      },
    ],
  },
];

const EditorDashboard = () => {
  return (
    <SidebarProvider>
      <AppSidebar data={editorSidebardata} />
      <SidebarInset>
        <header className="flex h-16 shrink-0 items-center gap-2 px-4 border-b">
          <SidebarTrigger className="ml-1" />
          <Separator orientation="vertical" className="mr-2 data-[orientation=vertical]:h-4" />
          <DynamicBreadcrumb />
        </header>
        <Outlet />
      </SidebarInset>
    </SidebarProvider>
  );
};

export default EditorDashboard;
