import { getToken } from "../utils/auth";
import { BASE_URL as base_url } from "@/config";

const authHeaders = () => ({
  "Content-Type": "application/json",
  "Authorization": `Bearer ${getToken()}`
});

const productServices = {
    getProducts: async () => {
        const response = await fetch(`${base_url}/api/v1/products`, {
            headers: authHeaders()
        });
        if (!response.ok) throw new Error("Failed to fetch products");
        return response.json();
    },
    
    createProduct: async (data) => {
        const response = await fetch(`${base_url}/api/v1/products`, {
            method: "POST",
            headers: authHeaders(),
            body: JSON.stringify(data)
        });
        if (!response.ok) throw new Error("Failed to create product");
        return response.json();
    },

    getCategories: async (productId = null) => {
        const url = productId 
            ? `${base_url}/api/v1/categories?product_id=${productId}`
            : `${base_url}/api/v1/categories`;
        const response = await fetch(url, {
            headers: authHeaders()
        });
        if (!response.ok) throw new Error("Failed to fetch categories");
        return response.json();
    },

    createCategory: async (data) => {
        const response = await fetch(`${base_url}/api/v1/categories`, {
            method: "POST",
            headers: authHeaders(),
            body: JSON.stringify(data)
        });
        if (!response.ok) throw new Error("Failed to create category");
        return response.json();
    },

    deleteProduct: async (id) => {
        const response = await fetch(`${base_url}/api/v1/products/${id}`, {
            method: "DELETE",
            headers: authHeaders()
        });
        if (!response.ok) throw new Error("Failed to delete product");
    },

    deleteCategory: async (id) => {
        const response = await fetch(`${base_url}/api/v1/categories/${id}`, {
            method: "DELETE",
            headers: authHeaders()
        });
        if (!response.ok) throw new Error("Failed to delete category");
    }
};

export default productServices;
