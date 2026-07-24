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
  SidebarMenuSub,
  SidebarMenuSubItem,
  SidebarMenuSubButton,
} from "@/components/ui/sidebar";
import { Collapsible, CollapsibleTrigger, CollapsibleContent } from "@/components/ui/collapsible";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../../hooks/authContext";
import { Separator } from "@/components/ui/separator";
import { Settings, LogOut, Activity, ChevronDown, ChevronRight, Home } from "lucide-react";

const AppSidebar = ({ data, categories = [], articles = [], products = [], selectedProduct, onSelectProduct }) => {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const currentSlug = searchParams.get("slug");

  const handleLogout = async () => {
    try {
      await logout();
      navigate("/");
    } catch (error) {
      console.error("Logout failed:", error);
    }
  };

  const handleHomeClick = () => {
    if (articles.length > 0) {
      navigate(`?slug=${articles[0].slug}`);
    } else {
      navigate("?");
    }
  };

  return (
    <Sidebar className="h-screen border-r">
      <SidebarHeader className="flex flex-col gap-4 p-4 pb-0">
        <div className="flex flex-row items-center gap-3">
            <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm shrink-0 font-bold">
            <Activity className="size-5" />
            </div>
            <h1 className="text-2xl font-bold text-foreground truncate tracking-tight">
            Knowledge<span className="text-primary">Base</span>
            </h1>
        </div>
      </SidebarHeader>

      <SidebarContent className="h-full flex flex-col px-2 mt-4 gap-4">
        {data ? (
          data.map((item) => (
            <SidebarGroup key={item.title}>
              <SidebarGroupLabel className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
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
                            <span className="truncate font-medium text-sm">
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
          ))
        ) : (
          <>
            {/* Home Button */}
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton 
                  onClick={handleHomeClick}
                  className="font-medium bg-primary/5 text-primary hover:bg-primary/10 transition-colors"
                >
                  <Home className="size-4" />
                  <span>Home</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>

            {/* Product Section */}
            {products.length > 0 && selectedProduct && (
              <SidebarGroup className="p-0">
                {/* Product Header / Selector */}
                <div className="px-2 mb-2">
                  <div className="relative">
                    <select
                        className="w-full appearance-none bg-transparent text-foreground border-none rounded-lg py-1.5 pl-2 pr-8 text-sm font-bold focus:ring-0 cursor-pointer outline-none hover:bg-accent transition-colors"
                        value={selectedProduct.id}
                        onChange={(e) => {
                            const prod = products.find(p => p.id === e.target.value);
                            if (prod) onSelectProduct(prod);
                        }}
                    >
                        {products.map(p => (
                            <option key={p.id} value={p.id}>{p.name}</option>
                        ))}
                    </select>
                    <ChevronDown className="absolute right-2 top-2 size-4 text-muted-foreground pointer-events-none" />
                  </div>
                </div>

                <SidebarMenu>
                  {categories.map((cat) => {
                    const catArticles = articles.filter(a => a.category_id === cat.id);
                    if (catArticles.length === 0) return null;
                    
                    return (
                      <Collapsible key={cat.id} defaultOpen className="group/collapsible">
                        <SidebarMenuItem>
                          <CollapsibleTrigger asChild>
                            <SidebarMenuButton className="w-full flex items-center justify-between font-medium text-sm text-muted-foreground hover:text-foreground">
                              {cat.name}
                              <ChevronRight className="size-4 transition-transform group-data-[state=open]/collapsible:rotate-90" />
                            </SidebarMenuButton>
                          </CollapsibleTrigger>
                          <CollapsibleContent>
                            <SidebarMenuSub>
                              {catArticles.map(art => (
                                <SidebarMenuSubItem key={art.slug}>
                                  <SidebarMenuSubButton asChild isActive={currentSlug === art.slug}>
                                    <Link to={`?slug=${art.slug}`}>{art.title}</Link>
                                  </SidebarMenuSubButton>
                                </SidebarMenuSubItem>
                              ))}
                            </SidebarMenuSub>
                          </CollapsibleContent>
                        </SidebarMenuItem>
                      </Collapsible>
                    );
                  })}
                  
                  {/* Uncategorized Articles */}
                  {articles.filter(a => !a.category_id).length > 0 && (
                    <Collapsible defaultOpen className="group/collapsible">
                        <SidebarMenuItem>
                          <CollapsibleTrigger asChild>
                            <SidebarMenuButton className="w-full flex items-center justify-between font-medium text-sm text-muted-foreground hover:text-foreground">
                              Uncategorized
                              <ChevronRight className="size-4 transition-transform group-data-[state=open]/collapsible:rotate-90" />
                            </SidebarMenuButton>
                          </CollapsibleTrigger>
                          <CollapsibleContent>
                            <SidebarMenuSub>
                              {articles.filter(a => !a.category_id).map(art => (
                                <SidebarMenuSubItem key={art.slug}>
                                  <SidebarMenuSubButton asChild isActive={currentSlug === art.slug}>
                                    <Link to={`?slug=${art.slug}`}>{art.title}</Link>
                                  </SidebarMenuSubButton>
                                </SidebarMenuSubItem>
                              ))}
                            </SidebarMenuSub>
                          </CollapsibleContent>
                        </SidebarMenuItem>
                      </Collapsible>
                  )}
                </SidebarMenu>
              </SidebarGroup>
            )}
          </>
        )}
      </SidebarContent>

      <SidebarFooter className="p-3">
        <SidebarMenu className="list-none">
          <SidebarMenuItem>
            <SidebarMenuButton asChild tooltip="Settings" className="rounded-md">
              <Link to="/settings" className="flex items-center gap-3">
                <Settings className="size-4 shrink-0 text-muted-foreground" />
                <span className="font-medium text-sm">Settings</span>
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
              <span className="font-medium text-sm">Log out</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
};

export default AppSidebar;
