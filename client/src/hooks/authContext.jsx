import {  createContext, useContext, useState } from "react";
import { removeToken, saveToken } from "../utils/auth";
import {registerUser, loginUser, logoutUser} from "../services/authServices"

const AuthContext = createContext();

export const AuthProvider = ({children}) =>{
    const [user, setUser] = useState(null)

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
        await logoutUser();
        removeToken();
        setUser(null);
    }

    return(
        <AuthContext.Provider value={{
            user,
            register,
            login,
            logout
        }}>
            {children}
        </AuthContext.Provider>
    )
}

export const useAuth = () => useContext(AuthContext)