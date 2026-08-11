import { getToken } from "@/utils/auth"
import { BASE_URL } from "@/config"

export const apiClient = async(endpoint, options={}) => {
    const token = getToken()

    const defaultHeaders = {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {})
    }

    const config = {
        method: options.method || 'GET',
        ...options,
        headers:{
            ...defaultHeaders,
            ...options.headers,
        }
    }

    if (options.body && typeof options.body === "object" && !(options.body instanceof FormData)){
        config.body = JSON.stringify(options.body)
    }

    if (options.body instanceof FormData){
        delete config.headers["Content-Type"]
    }

    const url = endpoint.startsWith("http") ? endpoint : `${BASE_URL.replace(/\/$/, '')}/${endpoint.replace(/^\//, '')}`
    const response = await fetch(url, config)

    if(!response.ok){
        let errorMessage = "Request failed"
        try {
            const errorData =  await response.json()
            errorMessage = errorData.message || errorData.error || errorMessage
        } catch {
            errorMessage =  `server error: HTTP${response.status}`
        }

        throw new Error(errorMessage)
    }

    if (response === 204){
        return null
    }
    return response.json()
}

export default apiClient