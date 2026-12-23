const defaultBackendUrl = import.meta.env.DEV
  ? "http://localhost:5000"
  : "https://reviseheap.onrender.com";

export const backendUrl = (
  import.meta.env.VITE_API_URL || defaultBackendUrl
).replace(/\/+$/, "");
console.log(backendUrl);