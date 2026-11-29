export function getInitials(name?: string | null, email?: string | null) {
  const initial = (text: string) =>
    Array.from((text.match(/[\p{L}\p{N}]/u)?.[0] ?? "").toUpperCase())[0];
  const initials = (name ?? "").normalize().split(/\s+/u).map(initial).filter(Boolean);

  if (initials.length > 1) return initials[0] + initials[initials.length - 1];
  return initials[0] ?? initial((email ?? "").split("@")[0]) ?? "U";
}
