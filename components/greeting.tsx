"use client";
import { useEffect, useState } from "react";

export function Greeting({ name }: { name: string }) {
  const [g, setG] = useState("Hello");
  useEffect(() => { const h = new Date().getHours(); setG(h < 5 ? "Good night" : h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening"); }, []);
  return <h1 className="font-display text-2xl leading-tight tracking-tight md:text-3xl">{g}, <span className="capitalize">{name}</span>.</h1>;
}
