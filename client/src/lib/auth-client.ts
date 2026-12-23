import { createAuthClient } from "better-auth/react";
import { backendUrl } from "./constants";

export const authClient = createAuthClient({
  baseURL: backendUrl,
});