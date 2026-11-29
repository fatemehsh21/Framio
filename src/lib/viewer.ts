import "server-only";
import { headers } from "next/headers";
import { cache } from "react";
import { auth } from "@/lib/auth";

export const getViewerSession = cache(async () =>
  auth.api.getSession({ headers: await headers() }),
);

export async function getViewerId() {
  return (await getViewerSession())?.user.id;
}
