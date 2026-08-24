import { useState, useEffect } from "react";
import AppSidebar from "@/layout/ui/app-sidebar";
import { SidebarProvider, SidebarInset, SidebarTrigger } from "@/components/ui/sidebar";
import { Separator } from "@/components/ui/separator";
import Navbar from "@/layout/ui/navbar";
import ArticleDisplay from "@/layout/ui/article-display";
import DocumentationHome from "@/layout/ui/DocumentationHome";
import DynamicBreadcrumb from "@/components/ui/DynamicBreadcrumb";
import { useSearchParams } from "react-router-dom";
import { Home } from "lucide-react";
import { BASE_URL } from "@/config";

const ViewerPage = () => {
  const [products, setProducts] = useState([]);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [categories, setCategories] = useState([]);
  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchProducts = async () => {
      try {
        const res = await fetch(`${BASE_URL}/api/v1/products`);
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
    const fetchContent = async () => {
      try {
        const catRes = await fetch(`${BASE_URL}/api/v1/categories`);
        const catData = await catRes.json();
        setCategories(catData);
        
        const token = localStorage.getItem("token");
        const headers = {};
        if (token) {
            headers["Authorization"] = `Bearer ${token}`;
        }
        
        const artRes = await fetch(`${BASE_URL}/api/v1/articles`, {
            headers
        });
        const artData = await artRes.json();
        
        // Ensure artData is array
        if (Array.isArray(artData)) {
            setArticles(artData);
        } else if (artData.articles) {
            setArticles(artData.articles);
        }
      } catch (err) {
        console.error(err);
      }
    };
    fetchContent();
  }, []);

  const [searchParams, setSearchParams] = useSearchParams();

  useEffect(() => {
    if (!searchParams.get("slug")) {
      const targetProduct = searchParams.get("product");
      const targetCategory = searchParams.get("category");
      
      let targetArticle = null;
      if (articles.length > 0) {
        if (targetCategory) {
           targetArticle = articles.find(a => a.category_id === targetCategory);
        } else if (targetProduct) {
           targetArticle = articles.find(a => a.product_id === targetProduct);
        } 
      }

      if (targetArticle) {
        setSearchParams({ slug: targetArticle.slug }, { replace: true });
      } else if (!targetCategory && !targetProduct) {
        setSearchParams({ slug: 'home' }, { replace: true });
      }
    }
  }, [articles, searchParams, setSearchParams]);

  const currentSlug = searchParams.get("slug");

  // Calculate custom breadcrumbs
  let customCrumbs = null;
  if (currentSlug === 'home') {
    customCrumbs = [
      { label: "", icon: <Home className="size-4" />, href: "/", isLast: false },
      { label: "Knowledge Base", isLast: true }
    ];
  } else if (currentSlug && articles.length > 0) {
    const currentArticle = articles.find(a => a.slug === currentSlug);
    if (currentArticle) {
      const currentCategory = categories.find(c => c.id === currentArticle.category_id);
      const currentProduct = products.find(p => p.id === currentArticle.product_id);
      
      customCrumbs = [
        { label: "", icon: <Home className="size-4" />, href: "/", isLast: false }
      ];
      
      if (currentProduct) {
        customCrumbs.push({ label: currentProduct.name, isLast: false });
      }
      
      if (currentCategory) {
        customCrumbs.push({ label: currentCategory.name, isLast: false });
      }
      
      customCrumbs.push({ label: currentArticle.title, isLast: true });
    }
  }

  return (
    <div>
      <SidebarProvider>
        <AppSidebar 
          categories={categories}
          articles={articles}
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
            <DynamicBreadcrumb customCrumbs={customCrumbs} />
          </header>
          <div className="flex w-full">
            {currentSlug === 'home' ? (
              <DocumentationHome products={products} articles={articles} />
            ) : (
              <ArticleDisplay />
            )}
          </div>
        </SidebarInset>
      </SidebarProvider>
    </div>
  );
};



export default ViewerPage;