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

  const [searchParams, setSearchParams] = useSearchParams();

  // Auto-route to first article if no slug is provided
  useEffect(() => {
    if (!searchParams.get("slug") && articles.length > 0) {
      setSearchParams({ slug: articles[0].slug }, { replace: true });
    }
  }, [articles, searchParams, setSearchParams]);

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
            <DynamicBreadcrumb />
          </header>
          <div className="flex w-full">
            <ArticleDisplay />
          </div>
        </SidebarInset>
      </SidebarProvider>
    </div>
  );
};



export default ViewerPage;