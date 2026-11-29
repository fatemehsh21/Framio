import "server-only";
import { headers } from "next/headers";
import { cache } from "react";
import { auth } from "@/lib/auth";

export const getViewer = cache(async () => {
  const session = await auth.api.getSession({ headers: await headers() });
  return session?.user;
});

export async function getViewerId() {
  return (await getViewer())?.id;
}
