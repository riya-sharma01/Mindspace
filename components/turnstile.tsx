"use client";
import { useEffect, useRef } from "react";

declare global {
  interface Window { turnstile?: { render: (el: HTMLElement, o: { sitekey: string; theme?: string }) => string; remove: (id: string) => void } }
}

// Cloudflare Turnstile check. It renders nothing until NEXT_PUBLIC_TURNSTILE_SITE_KEY is set, so the app behaves the same without it.
// The widget adds a hidden "cf-turnstile-response" field to the surrounding form; the server passes it to Supabase, which verifies it.
export function TurnstileBox() {
  const ref = useRef<HTMLDivElement>(null);
  const key = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  useEffect(() => {
    if (!key || !ref.current) return;
    let id: string | undefined;
    let cancelled = false;
    const mount = () => { if (!cancelled && ref.current && window.turnstile) id = window.turnstile.render(ref.current, { sitekey: key, theme: "auto" }); };
    if (window.turnstile) mount();
    else {
      let s = document.getElementById("cf-turnstile-api") as HTMLScriptElement | null;
      if (!s) {
        s = document.createElement("script");
        s.id = "cf-turnstile-api"; s.async = true;
        s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
        document.head.appendChild(s);
      }
      s.addEventListener("load", mount);
    }
    return () => { cancelled = true; if (id && window.turnstile) window.turnstile.remove(id); };
  }, [key]);
  if (!key) return null;
  return <div ref={ref} className="min-h-[65px]" />;
}
