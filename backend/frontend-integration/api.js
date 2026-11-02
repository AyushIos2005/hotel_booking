// Copy to: Hotel-Booking/src/api/api.js
// Frontend .env  ->  VITE_API_URL=http://localhost:5000/api
import axios from "axios";

const baseURL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

// Auth lives in httpOnly cookies, so the browser must send them: withCredentials = true
export const api = axios.create({ baseURL, withCredentials: true });

// When the 15-min access cookie is gone/expired, silently refresh once and retry the request.
let refreshing = null;
api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const { config, response } = error;
    const code = response?.data?.code;
    const refreshable = response?.status === 401 && (code === "TOKEN_EXPIRED" || code === "NO_TOKEN");
    if (refreshable && config && !config._retry && !config.url?.includes("/auth/")) {
      config._retry = true;
      refreshing ??= api.post("/auth/refresh").finally(() => { refreshing = null; });
      try {
        await refreshing;
        return api(config);
      } catch {
        window.dispatchEvent(new Event("auth:expired")); // AuthContext logs the user out in the UI
      }
    }
    return Promise.reject(error);
  }
);

// Keeps existing `const api = useApi()` code working
export const useApi = () => api;

export const errMsg = (e) => e?.response?.data?.message || "Something went wrong. Please try again.";
