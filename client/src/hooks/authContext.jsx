import {  createContext, useContext, useState, useEffect } from "react";
import { removeToken, saveToken, getToken } from "../utils/auth";
import {registerUser, loginUser, logoutUser} from "../services/authServices"
import { BASE_URL as base_url } from "@/config";

const AuthContext = createContext();

export const AuthProvider = ({children}) =>{
    const [user, setUser] = useState(null)
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        const restoreSession = async () => {
            const token = getToken()
            if (!token) {
                setLoading(false)
                return
            }
            try {
                const response = await fetch(`${base_url}/api/v1/auth/me`, {
                    headers: { "Authorization": `Bearer ${token}` }
                })
                if (response.ok) {
                    const data = await response.json()
                    setUser(data.user ?? data)
                } else {
                    removeToken()
                }
            } catch {
                removeToken()
            } finally {
                setLoading(false)
            }
        }
        restoreSession()
    }, [])

    const register = async (userData) =>{
        return await registerUser(userData);
    }
    const login = async (credentials) =>{
        const data = await loginUser(credentials)

        saveToken(data.token)
        setUser(data.user)
        return data
    }

    const logout = async () => {
        try {
            await logoutUser();
        } catch (error) {
            console.error("Backend logout failed:", error);
        } finally {
            removeToken();
            setUser(null);
        }
    }

    if (loading) return null

    return(
        <AuthContext.Provider value={{
            user,
            loading,
            register,
            login,
            logout
        }}>
            {children}
        </AuthContext.Provider>
    )
}

export const useAuth = () => useContext(AuthContext)