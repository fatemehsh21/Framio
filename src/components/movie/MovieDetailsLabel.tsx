"use client";

import { useLinkStatus } from "next/link";

export default function MovieDetailsLabel() {
  const { pending } = useLinkStatus();

  return <span role="status" className="min-w-12 text-center">{pending ? "Loading…" : "Details"}</span>;
}
