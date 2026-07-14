import {
  SidebarProvider,
  SidebarInset,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import AppSidebar from "@/layout/ui/app-sidebar";
import { Outlet } from "react-router-dom";
import {
  FilePlus,
  FileEdit,
  FileText,
  Clock,
  Send,
} from "lucide-react";

const editorSidebardata = [
  {
    title: "Article Management",
    url: "#",
    items: [
      {
        title: "Articles",
        url: "/editor-dash/article",
        icon: FilePlus,
      },
      {
        title: "Edit Article",
        url: "/editor-dash/edit-article",
        icon: FileEdit,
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
];
const EditorDashboard = () => {
  return (
    <SidebarProvider>
      <AppSidebar data={editorSidebardata} />
      <SidebarInset>
        <header className="flex h-16 shrink-0 items-center gap-2 px-4 border-b">
          <SidebarTrigger className="ml-1" />
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbLink>How to Get started</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator className="hidden md:block" />
              <BreadcrumbItem>
                <BreadcrumbPage>Getting started</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        </header>
        <Outlet />
      </SidebarInset>
    </SidebarProvider>
  );
};

export default EditorDashboard;
