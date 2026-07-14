import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { Link } from "react-router-dom";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../hooks/authContext";
import { Separator } from "@/components/ui/separator";
import { Settings, LogOut, FileText, Activity } from "lucide-react";

const AppSidebar = ({ data }) => {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const handleLogout = async () => {
    try {
      await logout();
      navigate("/");
    } catch (error) {
      console.error("Logout failed:", error);
    }
  };

  return (
    <Sidebar collapsible="icon" className="h-screen">
      <SidebarHeader className="flex flex-row items-center gap-3 p-3">
        <div className="flex size-8 items-center justify-center rounded-lg bg-red-700 text-white shrink-0 font-bold">
          <Activity className="size-5" />
        </div>
        <h1 className="text-2xl font-bold text-foreground group-data-[collapsible=icon]:hidden truncate">
          tib<span className="text-red-600">ER</span>bu
        </h1>
      </SidebarHeader>

      <Separator />

      <SidebarContent className="h-full flex flex-col">
        {data.map((item) => (
          <SidebarGroup key={item.title}>
            <SidebarGroupLabel className="group-data-[collapsible=icon]:hidden">
              {item.title}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {item.items.map((subItem) => {
                  const ItemIcon = subItem.icon || FileText;
                  return (
                    <SidebarMenuItem key={subItem.title} className="list-none">
                      <SidebarMenuButton asChild tooltip={subItem.title}>
                        <Link to={subItem.url} className="flex items-center gap-3">
                          <ItemIcon className="size-4 shrink-0" />
                          <span className="group-data-[collapsible=icon]:hidden truncate">
                            {subItem.title}
                          </span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu className="list-none">
          <SidebarMenuItem>
            <SidebarMenuButton asChild tooltip="Settings">
              <Link to="/settings" className="flex items-center gap-3">
                <Settings className="size-4 shrink-0" />
                <span className="group-data-[collapsible=icon]:hidden">Settings</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>

          <Separator className="my-1" />

          <SidebarMenuItem>
            <SidebarMenuButton
              onClick={handleLogout}
              tooltip="Log out"
              className="text-destructive hover:bg-destructive/10 hover:text-destructive flex items-center gap-3"
            >
              <LogOut className="size-4 shrink-0" />
              <span className="group-data-[collapsible=icon]:hidden">Log out</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
};

export default AppSidebar;
