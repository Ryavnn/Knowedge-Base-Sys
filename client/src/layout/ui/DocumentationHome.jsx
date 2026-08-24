import { useNavigate } from "react-router-dom";
import { ArrowRight, Package, FileText, ChevronRight } from "lucide-react";

const DocumentationHome = ({ products, articles }) => {
  const navigate = useNavigate();
  
  // Get recently updated articles
  const recentArticles = [...articles]
    .sort((a, b) => new Date(b.updated_at || b.published_at) - new Date(a.updated_at || a.published_at))
    .slice(0, 5);

  return (
    <div className="w-full max-w-5xl mx-auto py-10 px-6 sm:px-8">
      <div className="mb-12">
        <h1 className="text-4xl font-extrabold text-foreground tracking-tight mb-4">
          Welcome to the TaifaCare Knowledge Base
        </h1>
        <p className="text-lg text-muted-foreground">
          Find guides, procedures, and documentation for the products and services available in TaifaCare.
        </p>
      </div>

      <div className="mb-12">
        <h2 className="text-2xl font-bold text-foreground mb-6">Products</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {products.map((product) => (
            <div 
              key={product.id} 
              className="bg-card border border-border/60 rounded-xl p-6 transition-all hover:-translate-y-1 hover:shadow-md flex flex-col group cursor-pointer"
              onClick={() => navigate(`?product=${product.id}`)}
            >
              <div className="bg-primary/10 w-12 h-12 rounded-xl flex items-center justify-center mb-4 text-primary group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                <Package size={24} />
              </div>
              <h3 className="text-xl font-bold mb-2 text-foreground group-hover:text-primary transition-colors">
                {product.name}
              </h3>
              <p className="text-muted-foreground text-sm flex-grow mb-4 line-clamp-3">
                {product.description || "Explore documentation and guides for this product."}
              </p>
              <div className="flex items-center text-primary font-medium text-sm group-hover:underline mt-auto">
                Explore {product.name} <ArrowRight className="ml-1 size-4" />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div>
        <h2 className="text-2xl font-bold text-foreground mb-6">Recently Updated</h2>
        <div className="bg-card border border-border/60 rounded-xl overflow-hidden">
          {recentArticles.length > 0 ? (
            <div className="divide-y divide-border/60">
              {recentArticles.map((article) => (
                <div 
                  key={article.id}
                  className="p-4 hover:bg-muted/50 transition-colors cursor-pointer flex items-center justify-between group"
                  onClick={() => navigate(`?slug=${article.slug}`)}
                >
                  <div className="flex items-start gap-3">
                    <FileText className="size-5 text-muted-foreground mt-0.5 group-hover:text-primary" />
                    <div>
                      <h4 className="font-medium text-foreground group-hover:text-primary transition-colors">
                        {article.title}
                      </h4>
                      <div className="text-xs text-muted-foreground flex items-center gap-2 mt-1">
                        <span>{new Date(article.updated_at || article.published_at).toLocaleDateString()}</span>
                        {article.article_type && (
                          <>
                            <span>•</span>
                            <span className="uppercase">{article.article_type}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="size-4 text-muted-foreground group-hover:text-primary group-hover:translate-x-1 transition-all" />
                </div>
              ))}
            </div>
          ) : (
            <div className="p-8 text-center text-muted-foreground">
              No recent updates found.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default DocumentationHome;
