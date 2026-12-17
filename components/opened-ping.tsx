"use client";
import { useEffect } from "react";

export function OpenedPing({ id }: { id: string }) {
  useEffect(() => { try { navigator.sendBeacon("/api/opened", id); } catch { /* not critical */ } }, [id]);
  return null;
}
