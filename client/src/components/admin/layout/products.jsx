import { useState, useEffect } from "react";
import {
  Search,
  Package,
  FolderTree,
  Plus,
  X,
  Tag,
  Trash2,
  AlertTriangle,
  Filter
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import productServices from "../../../services/productServices";

const Products = () => {
  const [searchTerm, setSearchTerm] = useState("");
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Modals state
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [productFormData, setProductFormData] = useState({ name: "", description: "" });
  const [categoryFormData, setCategoryFormData] = useState({ name: "", description: "", product_id: "" });
  const [deleteConfirmation, setDeleteConfirmation] = useState({ isOpen: false, type: null, id: null, name: "" });
  const [submitting, setSubmitting] = useState(false);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [prods, cats] = await Promise.all([
        productServices.getProducts(),
        productServices.getCategories()
      ]);
      setProducts(prods);
      setCategories(cats);
    } catch (err) {
      setError(err.message || "Failed to load products and categories");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleCreateProduct = async (e) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      await productServices.createProduct(productFormData);
      setIsProductModalOpen(false);
      setProductFormData({ name: "", description: "" });
      fetchData();
    } catch (err) {
      alert(err.message || "Failed to create product");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateCategory = async (e) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      await productServices.createCategory(categoryFormData);
      setIsCategoryModalOpen(false);
      setCategoryFormData({ name: "", description: "", product_id: "" });
      fetchData();
    } catch (err) {
      alert(err.message || "Failed to create category");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteProduct = (id, name) => {
    setDeleteConfirmation({ isOpen: true, type: 'product', id, name });
  };

  const handleDeleteCategory = (id, name) => {
    setDeleteConfirmation({ isOpen: true, type: 'category', id, name });
  };

  const confirmDelete = async () => {
    try {
      setSubmitting(true);
      if (deleteConfirmation.type === 'product') {
        await productServices.deleteProduct(deleteConfirmation.id);
      } else {
        await productServices.deleteCategory(deleteConfirmation.id);
      }
      setDeleteConfirmation({ isOpen: false, type: null, id: null, name: "" });
      fetchData();
    } catch (err) {
      alert(err.message || `Failed to delete ${deleteConfirmation.type}`);
    } finally {
      setSubmitting(false);
    }
  };

  const filteredProducts = products.filter(p => 
    p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (p.description && p.description.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  return (
    <div className="p-6 space-y-6 w-full max-w-[1600px] mx-auto animate-in fade-in duration-500 relative">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Products & Categories
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Manage your knowledge base products and their associated categories.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button 
            onClick={() => setIsCategoryModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-background border border-input text-foreground text-sm font-medium rounded-lg hover:bg-muted transition-colors shadow-sm"
          >
            <FolderTree className="size-4" />
            Add Category
          </button>
          <button 
            onClick={() => setIsProductModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground text-sm font-medium rounded-lg hover:bg-primary/90 transition-colors shadow-sm"
          >
            <Package className="size-4" />
            Add Product
          </button>
        </div>
      </div>

      {/* Search */}
      <div className="bg-card text-card-foreground border border-border rounded-xl p-4 shadow-sm flex flex-col sm:flex-row gap-4 justify-between items-center">
        <div className="relative w-full sm:w-96">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search products..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-background border border-input rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
          />
        </div>
      </div>

      {/* Loading & Error States */}
      {loading && (
        <div className="flex flex-col gap-2 p-6">
          <Skeleton className="h-10 w-full rounded-md" />
          <Skeleton className="h-10 w-full rounded-md" />
          <Skeleton className="h-10 w-full rounded-md" />
          <Skeleton className="h-10 w-full rounded-md" />
          <Skeleton className="h-10 w-full rounded-md" />
        </div>
      )}
      
      {error && !loading && (
        <div className="p-4 bg-rose-500/10 border border-rose-500/20 rounded-xl text-rose-600 text-sm text-center">
          {error}
        </div>
      )}

      {/* Products Grid */}
      {!loading && !error && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredProducts.map((product) => {
            const productCategories = categories.filter(c => c.product_id === product.id);
            return (
              <div 
                key={product.id}
                className="group bg-card border border-border rounded-xl p-5 shadow-sm hover:shadow-md hover:border-primary/20 transition-all duration-300 flex flex-col"
              >
                <div className="flex items-start gap-3 mb-3">
                  <div className="size-10 rounded-lg bg-primary/10 flex items-center justify-center text-primary shrink-0">
                    <Package className="size-5" />
                  </div>
                  <div className="flex-1">
                    <h3 className="font-semibold text-foreground tracking-tight group-hover:text-primary transition-colors">
                      {product.name}
                    </h3>
                    <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">
                      {product.description || "No description provided."}
                    </p>
                  </div>
                  <button 
                    onClick={() => handleDeleteProduct(product.id, product.name)}
                    className="p-1.5 text-muted-foreground hover:bg-rose-500/10 hover:text-rose-600 rounded-md transition-colors opacity-0 group-hover:opacity-100 focus:opacity-100"
                    title="Delete Product"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>

                <div className="mt-4 pt-4 border-t border-border flex-1">
                  <div className="flex items-center gap-1.5 mb-3 text-sm font-medium text-foreground">
                    <FolderTree className="size-4 text-muted-foreground" />
                    Categories ({productCategories.length})
                  </div>
                  {productCategories.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {productCategories.map(cat => (
                        <span key={cat.id} className="group/cat inline-flex items-center gap-1 px-2 py-1 rounded-md bg-muted text-muted-foreground text-xs font-medium border border-border/50">
                          <Tag className="size-3" />
                          {cat.name}
                          <button 
                            onClick={() => handleDeleteCategory(cat.id, cat.name)}
                            className="ml-1 -mr-0.5 p-0.5 text-muted-foreground/50 hover:text-rose-500 hover:bg-rose-500/10 rounded transition-colors opacity-0 group-hover/cat:opacity-100 focus:opacity-100"
                            title="Delete Category"
                          >
                            <Trash2 className="size-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground italic">No categories yet.</p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Empty State */}
      {!loading && !error && filteredProducts.length === 0 && (
        <div className="text-center py-12 bg-card border border-border rounded-xl border-dashed">
          <div className="size-12 rounded-full bg-muted flex items-center justify-center mx-auto mb-3">
            <Package className="size-6 text-muted-foreground" />
          </div>
          <h3 className="text-sm font-medium text-foreground">No products found</h3>
          <p className="text-xs text-muted-foreground mt-1">Add a product to get started</p>
        </div>
      )}

      {/* Add Product Modal */}
      {isProductModalOpen && (
        <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-card border border-border w-full max-w-md rounded-2xl shadow-xl animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between p-5 border-b border-border">
              <h2 className="font-semibold text-lg">Add New Product</h2>
              <button 
                onClick={() => setIsProductModalOpen(false)}
                className="p-1 text-muted-foreground hover:bg-muted hover:text-foreground rounded-md transition-colors"
              >
                <X className="size-5" />
              </button>
            </div>
            
            <form onSubmit={handleCreateProduct} className="p-5 space-y-4">
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-foreground">Product Name</label>
                <input
                  required
                  type="text"
                  placeholder="e.g. Platform API"
                  value={productFormData.name}
                  onChange={(e) => setProductFormData({...productFormData, name: e.target.value})}
                  className="w-full px-3 py-2 bg-background border border-input rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                />
              </div>
              
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-foreground">Description (Optional)</label>
                <textarea
                  placeholder="Brief description of the product..."
                  rows={3}
                  value={productFormData.description}
                  onChange={(e) => setProductFormData({...productFormData, description: e.target.value})}
                  className="w-full px-3 py-2 bg-background border border-input rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all resize-none"
                />
              </div>

              <div className="pt-4 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsProductModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-foreground hover:bg-muted rounded-lg transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground text-sm font-medium rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {submitting && <Loader2 className="size-4 animate-spin" />}
                  {submitting ? "Creating..." : "Create Product"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Category Modal */}
      {isCategoryModalOpen && (
        <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-card border border-border w-full max-w-md rounded-2xl shadow-xl animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between p-5 border-b border-border">
              <h2 className="font-semibold text-lg">Add New Category</h2>
              <button 
                onClick={() => setIsCategoryModalOpen(false)}
                className="p-1 text-muted-foreground hover:bg-muted hover:text-foreground rounded-md transition-colors"
              >
                <X className="size-5" />
              </button>
            </div>
            
            <form onSubmit={handleCreateCategory} className="p-5 space-y-4">
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-foreground">Select Product</label>
                <select
                  required
                  value={categoryFormData.product_id}
                  onChange={(e) => setCategoryFormData({...categoryFormData, product_id: e.target.value})}
                  className="w-full px-3 py-2 bg-background border border-input rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                >
                  <option value="" disabled>Select a product...</option>
                  {products.map(p => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium text-foreground">Category Name</label>
                <input
                  required
                  type="text"
                  placeholder="e.g. Getting Started"
                  value={categoryFormData.name}
                  onChange={(e) => setCategoryFormData({...categoryFormData, name: e.target.value})}
                  className="w-full px-3 py-2 bg-background border border-input rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                />
              </div>
              
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-foreground">Description (Optional)</label>
                <textarea
                  placeholder="Brief description of the category..."
                  rows={3}
                  value={categoryFormData.description}
                  onChange={(e) => setCategoryFormData({...categoryFormData, description: e.target.value})}
                  className="w-full px-3 py-2 bg-background border border-input rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all resize-none"
                />
              </div>

              <div className="pt-4 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsCategoryModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-foreground hover:bg-muted rounded-lg transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || !categoryFormData.product_id}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground text-sm font-medium rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {submitting && <Loader2 className="size-4 animate-spin" />}
                  {submitting ? "Creating..." : "Create Category"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Delete Confirmation Modal */}
      {deleteConfirmation.isOpen && (
        <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-card border border-border w-full max-w-md rounded-2xl shadow-xl animate-in zoom-in-95 duration-200">
            <div className="p-6 text-center space-y-4">
              <div className="mx-auto size-12 rounded-full bg-rose-500/10 flex items-center justify-center mb-4">
                <AlertTriangle className="size-6 text-rose-600" />
              </div>
              <h2 className="font-semibold text-xl text-foreground">Confirm Deletion</h2>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Are you sure you want to delete the {deleteConfirmation.type} <strong className="text-foreground">{deleteConfirmation.name}</strong>? 
                {deleteConfirmation.type === 'product' 
                  ? " All its categories and articles will also be permanently deleted." 
                  : " All its articles will be unlinked or deleted."}
                <br/><br/>This action cannot be undone.
              </p>
              
              <div className="pt-4 flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => setDeleteConfirmation({ isOpen: false, type: null, id: null, name: "" })}
                  className="px-4 py-2 text-sm font-medium text-foreground hover:bg-muted rounded-lg transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={confirmDelete}
                  disabled={submitting}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-rose-600 text-white text-sm font-medium rounded-lg hover:bg-rose-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {submitting && <Loader2 className="size-4 animate-spin" />}
                  {submitting ? "Deleting..." : "Delete"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Products;