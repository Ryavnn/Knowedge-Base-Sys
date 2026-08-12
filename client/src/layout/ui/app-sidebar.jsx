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
import { Link, useNavigate, useSearchParams, useLocation } from "react-router-dom";
import { useAuth } from "../../hooks/authContext";
import { Separator } from "@/components/ui/separator";
import { Settings, LogOut, Activity, ChevronDown, ChevronRight, Home } from "lucide-react";

const AppSidebar = ({ data, categories = [], articles = [], products = [], selectedProduct, onSelectProduct }) => {
  const { logout, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const currentPath = location.pathname;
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
        <Link to="/" className="flex flex-row items-center px-1 hover:opacity-80 transition-opacity w-fit">
            <h1 className="text-3xl font-bold text-foreground">
              tib<span className="text-red-700">ER</span>bu
            </h1>
        </Link>
      </SidebarHeader>

      <SidebarContent className="flex-1 overflow-y-auto overflow-x-hidden px-2 mt-4 gap-4">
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
                        <SidebarMenuButton 
                          asChild 
                          isActive={currentPath === subItem.url || (currentPath.startsWith(subItem.url) && subItem.url !== '/')} 
                          tooltip={subItem.title} 
                          className="hover:bg-secondary/80 rounded-md transition-colors"
                        >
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
            {products.length > 0 && articles.length > 0 && (
              <SidebarGroup className="p-0 mt-2">
                <SidebarMenu>
                  {products.map(prod => {
                    const activeArticle = articles.find(a => a.slug === currentSlug);
                    const isProductActive = activeArticle?.product_id === prod.id;
                    
                    return (
                    <Collapsible key={prod.id} defaultOpen={isProductActive} className="group/collapsible-prod mb-2">
                      <SidebarMenuItem>
                        <CollapsibleTrigger asChild>
                          <SidebarMenuButton className="w-full flex items-center justify-between font-bold text-sm text-foreground">
                            {prod.name}
                            <ChevronRight className="size-4 transition-transform group-data-[state=open]/collapsible-prod:rotate-90" />
                          </SidebarMenuButton>
                        </CollapsibleTrigger>
                        <CollapsibleContent>
                          <SidebarMenuSub className="pr-0 mr-0 border-l ml-3 mt-1 space-y-1">
                            {categories.filter(c => c.product_id === prod.id).map(cat => {
                              const catArticles = articles.filter(a => a.category_id === cat.id);
                              if (catArticles.length === 0) return null;
                              
                              const isCategoryActive = activeArticle?.category_id === cat.id;

                              return (
                                <Collapsible key={cat.id} defaultOpen={isCategoryActive || isProductActive} className="group/collapsible-cat">
                                  <SidebarMenuItem>
                                    <CollapsibleTrigger asChild>
                                      <SidebarMenuButton className="w-full flex items-center justify-between font-semibold text-sm text-muted-foreground hover:text-foreground">
                                        {cat.name}
                                        <ChevronDown className="size-3 transition-transform group-data-[state=closed]/collapsible-cat:-rotate-90" />
                                      </SidebarMenuButton>
                                    </CollapsibleTrigger>
                                    <CollapsibleContent>
                                      <SidebarMenuSub className="border-l ml-2 mt-1 space-y-1">
                                        {catArticles.map(art => (
                                          <SidebarMenuSubItem key={art.slug}>
                                            <SidebarMenuSubButton asChild isActive={currentSlug === art.slug}>
                                              <Link to={`?slug=${art.slug}`} title={art.title}>
                                                <span className="truncate block w-full text-left">{art.title}</span>
                                              </Link>
                                            </SidebarMenuSubButton>
                                          </SidebarMenuSubItem>
                                        ))}
                                      </SidebarMenuSub>
                                    </CollapsibleContent>
                                  </SidebarMenuItem>
                                </Collapsible>
                              );
                            })}
                          </SidebarMenuSub>
                        </CollapsibleContent>
                      </SidebarMenuItem>
                    </Collapsible>
                  )})}
                </SidebarMenu>
              </SidebarGroup>
            )}
          </>
        )}
      </SidebarContent>

      {user ? (
        <SidebarFooter className="p-3">
          <SidebarMenu className="list-none">
            <SidebarMenuItem>
              <SidebarMenuButton asChild isActive={currentPath.startsWith('/settings')} tooltip="Settings" className="rounded-md">
                <Link to="/settings" className="w-full flex items-center gap-3">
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
                className="w-full text-destructive hover:bg-destructive/10 hover:text-destructive flex items-center gap-3 rounded-md transition-colors"
              >
                <LogOut className="size-4 shrink-0" />
                <span className="font-medium text-sm">Log out</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarFooter>
      ) : (
        <SidebarFooter className="p-3">
          <SidebarMenu className="list-none">
            <SidebarMenuItem>
              <SidebarMenuButton asChild tooltip="Log in" className="rounded-md bg-primary text-primary-foreground hover:bg-primary/90 transition-colors">
                <Link to="/login" className="w-full flex items-center justify-center gap-2">
                  <span className="font-medium text-sm">Log in</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarFooter>
      )}
    </Sidebar>
  );
};

export default AppSidebar;
