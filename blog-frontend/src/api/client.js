import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "/api",
  timeout: 10000
});

api.interceptors.response.use(
  (response) => response.data,
  (error) => {
    const message =
      error?.response?.data?.message || error?.message || "请求失败";
    const wrapped = new Error(message);
    wrapped.status = error?.response?.status;
    return Promise.reject(wrapped);
  }
);

export default api;
