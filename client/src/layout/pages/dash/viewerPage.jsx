import { useState, useEffect } from "react";
import AppSidebar from "@/layout/ui/app-sidebar";
import { SidebarProvider, SidebarInset, SidebarTrigger } from "@/components/ui/sidebar";
import { Separator } from "@/components/ui/separator";
import Navbar from "@/layout/ui/navbar";
import ArticleDisplay from "@/layout/ui/article-display";
import DynamicBreadcrumb from "@/components/ui/DynamicBreadcrumb";
import { useSearchParams } from "react-router-dom";

const ViewerPage = () => {
  const [products, setProducts] = useState([]);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [categories, setCategories] = useState([]);
  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchProducts = async () => {
      try {
        const res = await fetch("http://localhost:5000/api/v1/products");
        const data = await res.json();
        setProducts(data);
        if (data.length > 0) {
          setSelectedProduct(data[0]);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchProducts();
  }, []);

  useEffect(() => {
    if (!selectedProduct) return;
    const fetchContent = async () => {
      try {
        const catRes = await fetch(`http://localhost:5000/api/v1/categories?product_id=${selectedProduct.id}`);
        const catData = await catRes.json();
        setCategories(catData);
        
        const artRes = await fetch(`http://localhost:5000/api/v1/articles`, {
            headers: {
                "Authorization": `Bearer ${localStorage.getItem("token") || ""}`,
            }
        });
        const artData = await artRes.json();
        
        // Ensure artData is array and filter by product_id
        if (Array.isArray(artData)) {
            setArticles(artData.filter(a => a.product_id === selectedProduct.id));
        } else if (artData.articles) {
            setArticles(artData.articles.filter(a => a.product_id === selectedProduct.id));
        }
      } catch (err) {
        console.error(err);
      }
    };
    fetchContent();
  }, [selectedProduct]);

  const sidebarData = categories.map(cat => {
    const catArticles = articles.filter(a => a.category_id === cat.id);
    return {
      title: cat.name,
      items: catArticles.map(a => ({
        title: a.title,
        url: `?slug=${a.slug}`,
      }))
    };
  });
  
  // Articles without category
  const uncategorized = articles.filter(a => !a.category_id);
  if (uncategorized.length > 0) {
      sidebarData.push({
          title: "Uncategorized",
          items: uncategorized.map(a => ({
              title: a.title,
              url: `?slug=${a.slug}`
          }))
      });
  }
  
  const finalSidebarData = [
    {
      title: "Overview",
      items: [
        {
          title: "Product Overview",
          url: `?product_overview=${selectedProduct?.id}`,
        }
      ]
    },
    ...sidebarData
  ];

  return (
    <div>
      <SidebarProvider>
        <AppSidebar 
          data={finalSidebarData} 
          products={products}
          selectedProduct={selectedProduct}
          onSelectProduct={setSelectedProduct}
        />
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
          <div className="flex w-full">
            <MainContent selectedProduct={selectedProduct} categories={categories} articles={articles} />
          </div>
        </SidebarInset>
      </SidebarProvider>
    </div>
  );
};

const MainContent = ({ selectedProduct, categories, articles }) => {
  const [searchParams] = useSearchParams();
  if (searchParams.get("product_overview") || !searchParams.get("slug")) {
    return (
      <div className="p-8 w-full max-w-5xl mx-auto animate-in fade-in duration-500">
        <div className="flex items-center gap-4 mb-8">
            <div className="h-16 w-16 bg-primary/10 rounded-2xl flex items-center justify-center">
                <span className="text-3xl font-bold text-primary">{selectedProduct?.name?.charAt(0)}</span>
            </div>
            <div>
                <h1 className="text-4xl font-extrabold tracking-tight text-foreground">{selectedProduct?.name}</h1>
                <p className="text-lg text-muted-foreground mt-2">{selectedProduct?.description || "Welcome to the official documentation."}</p>
            </div>
        </div>
        
        <Separator className="my-8" />
        
        <h2 className="text-2xl font-bold mb-6 tracking-tight">Modules & Categories</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {categories.map(cat => {
            const catArticles = articles.filter(a => a.category_id === cat.id);
            return (
                <div key={cat.id} className="p-6 border bg-card text-card-foreground rounded-2xl shadow-sm hover:shadow-md hover:border-primary/50 transition-all duration-300">
                <h3 className="text-xl font-bold mb-3">{cat.name}</h3>
                <p className="text-muted-foreground text-sm mb-6 line-clamp-2 min-h-[40px]">{cat.description || "No description provided."}</p>
                
                <div className="space-y-3">
                    {catArticles.slice(0, 3).map(a => (
                        <a key={a.id} href={`?slug=${a.slug}`} className="block text-sm text-primary hover:underline truncate">
                            • {a.title}
                        </a>
                    ))}
                    {catArticles.length > 3 && (
                        <p className="text-xs text-muted-foreground pt-2">+{catArticles.length - 3} more articles</p>
                    )}
                    {catArticles.length === 0 && (
                        <p className="text-xs text-muted-foreground italic">No articles yet</p>
                    )}
                </div>
                </div>
            )
          })}
        </div>
      </div>
    );
  }
  return <ArticleDisplay />;
};

export default ViewerPage;