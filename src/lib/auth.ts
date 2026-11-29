import { betterAuth } from "better-auth";
import pool from "@/lib/db";

const baseURL = process.env.BETTER_AUTH_URL;

if (process.env.NODE_ENV === "production" && !baseURL?.trim()) {
  throw new Error("BETTER_AUTH_URL is required in production");
}

export const auth = betterAuth({
  database: pool,
  baseURL,

  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
  },

  session: {
    expiresIn: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 24,
    deferSessionRefresh: true,
  },
});
