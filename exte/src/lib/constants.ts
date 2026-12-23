import env from "dotenv"
env.config();
export const backendUrl = (
  process.env.PLASMO_BACKEND_URL ?? "https://reviseheap.onrender.com"
).replace(/\/+$/, "");
