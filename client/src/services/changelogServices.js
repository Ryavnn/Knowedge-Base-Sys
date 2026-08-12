import { getToken } from "../utils/auth";
import { BASE_URL as base_url } from "@/config";

const authHeaders = () => ({
  "Content-Type": "application/json",
  "Authorization": `Bearer ${getToken()}`
});

const changelogServices = {
    getChangelogs: async (category = null) => {
        const url = category 
            ? `${base_url}/api/v1/changelogs?category=${category}`
            : `${base_url}/api/v1/changelogs`;
        const response = await fetch(url);
        if (!response.ok) throw new Error("Failed to fetch changelogs");
        return response.json();
    },
    
    createChangelog: async (data) => {
        const response = await fetch(`${base_url}/api/v1/changelogs`, {
            method: "POST",
            headers: authHeaders(),
            body: JSON.stringify(data)
        });
        if (!response.ok) {
            const errData = await response.json().catch(() => ({}));
            throw new Error(errData.error || "Failed to create changelog");
        }
        return response.json();
    },

    updateChangelog: async (id, data) => {
        const response = await fetch(`${base_url}/api/v1/changelogs/${id}`, {
            method: "PUT",
            headers: authHeaders(),
            body: JSON.stringify(data)
        });
        if (!response.ok) throw new Error("Failed to update changelog");
        return response.json();
    },

    deleteChangelog: async (id) => {
        const response = await fetch(`${base_url}/api/v1/changelogs/${id}`, {
            method: "DELETE",
            headers: authHeaders()
        });
        if (!response.ok) throw new Error("Failed to delete changelog");
    }
};

export default changelogServices;
