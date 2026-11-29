import { isScreeningId } from "./seats.ts";

export function getAuthReturnTo(next: string | string[] | undefined) {
  if (next === "/my-tickets") return next;
  if (typeof next !== "string") return "/";

  const screeningId = /^\/screening\/([1-9][0-9]{0,9})\/book$/.exec(next)?.[1];
  return isScreeningId(Number(screeningId)) ? next : "/";
}

export function authPageHref(page: "/sign-in" | "/sign-up", returnTo: string) {
  return returnTo === "/" ? page : `${page}?next=${encodeURIComponent(returnTo)}`;
}
