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
import { Settings, LogOut, FileText, Activity, ChevronDown } from "lucide-react";

const AppSidebar = ({ data, products = [], selectedProduct, onSelectProduct }) => {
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
    <Sidebar collapsible="icon" className="h-screen border-r">
      <SidebarHeader className="flex flex-col gap-4 p-4 pb-2">
        <div className="flex flex-row items-center gap-3">
            <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm shrink-0 font-bold">
            <Activity className="size-5" />
            </div>
            <h1 className="text-2xl font-bold text-foreground group-data-[collapsible=icon]:hidden truncate tracking-tight">
            Knowledge<span className="text-primary">Base</span>
            </h1>
        </div>
        
        {products.length > 0 && (
            <div className="group-data-[collapsible=icon]:hidden w-full relative">
                <select
                    className="w-full appearance-none bg-secondary text-secondary-foreground border-none rounded-lg p-2.5 pl-3 pr-8 text-sm font-semibold shadow-sm focus:ring-2 focus:ring-primary cursor-pointer outline-none"
                    value={selectedProduct?.id || ""}
                    onChange={(e) => {
                        const prod = products.find(p => p.id === e.target.value);
                        if (prod) onSelectProduct(prod);
                    }}
                >
                    {products.map(p => (
                        <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                </select>
                <ChevronDown className="absolute right-2 top-3 size-4 text-muted-foreground pointer-events-none" />
            </div>
        )}
      </SidebarHeader>

      <Separator className="my-2" />

      <SidebarContent className="h-full flex flex-col px-2">
        {data.map((item) => (
          <SidebarGroup key={item.title}>
            <SidebarGroupLabel className="group-data-[collapsible=icon]:hidden text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
              {item.title}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {item.items.map((subItem) => {
                  const ItemIcon = subItem.icon || FileText;
                  return (
                    <SidebarMenuItem key={subItem.url} className="list-none">
                      <SidebarMenuButton asChild tooltip={subItem.title} className="hover:bg-secondary/80 rounded-md transition-colors">
                        <Link to={subItem.url} className="flex items-center gap-3">
                          <ItemIcon className="size-4 shrink-0 text-muted-foreground" />
                          <span className="group-data-[collapsible=icon]:hidden truncate font-medium text-sm">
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

      <SidebarFooter className="p-3">
        <SidebarMenu className="list-none">
          <SidebarMenuItem>
            <SidebarMenuButton asChild tooltip="Settings" className="rounded-md">
              <Link to="/settings" className="flex items-center gap-3">
                <Settings className="size-4 shrink-0 text-muted-foreground" />
                <span className="group-data-[collapsible=icon]:hidden font-medium text-sm">Settings</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>

          <Separator className="my-2" />

          <SidebarMenuItem>
            <SidebarMenuButton
              onClick={handleLogout}
              tooltip="Log out"
              className="text-destructive hover:bg-destructive/10 hover:text-destructive flex items-center gap-3 rounded-md transition-colors"
            >
              <LogOut className="size-4 shrink-0" />
              <span className="group-data-[collapsible=icon]:hidden font-medium text-sm">Log out</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
};

export default AppSidebar;
