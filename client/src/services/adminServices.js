import { getToken } from "../utils/auth";
import { BASE_URL as base_url } from "@/config";

const adminServices = {
    getUsers: async () => {
        const response = await fetch(`${base_url}/api/v1/admin/users`, {
            headers: {
                "Authorization": `Bearer ${getToken()}`
            }
        });
        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.message || "Failed to fetch users");
        }
        return response.json();
    },
    
    createEditor: async (formData) => {
        const response = await fetch(`${base_url}/api/v1/admin/users`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${getToken()}`
            },
            body: JSON.stringify(formData)
        });
        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.message || "Failed to create editor");
        }
        return response.json();
    },

    toggleUserActive: async (id) => {
        const response = await fetch(`${base_url}/api/v1/admin/users/${id}`, {
            method: "PATCH",
            headers: {
                "Authorization": `Bearer ${getToken()}`
            }
        });
        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.message || "Failed to toggle user status");
        }
        return response.json();
    }
};

export default adminServices;
