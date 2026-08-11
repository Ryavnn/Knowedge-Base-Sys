import { getToken } from "../utils/auth"
import { BASE_URL as base_url } from "@/config"

export const registerUser = async (userData) => {
    const response = await fetch(`${base_url}/api/v1/auth/register`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(userData)
    });
    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.message || "Request failed");
    }
    return response.json()


}

export const loginUser = async (credential) => {
    const response = await fetch(`${base_url}/api/v1/auth/login`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(credential)
    
    });
    if (!response.ok){
        const errorData = await response.json()
        throw new Error(errorData.message || "Request failed")
    }
    return response.json()
}

export const logoutUser = async () => {
    const response = await fetch(`${base_url}/api/v1/auth/logout`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${getToken()}`
        }
    });
    if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || "Logout failed");
    }
    return response.json();
}