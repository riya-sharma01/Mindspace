"use client";
import { useEffect, useState } from "react";

export function Greeting({ name }: { name: string }) {
  const [g, setG] = useState("Hello");
  useEffect(() => { const h = new Date().getHours(); setG(h < 5 ? "Good night" : h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening"); }, []);
  return (
    <>
      <p className="font-hand text-2xl leading-none text-accent">{g},</p>
      <h1 className="font-display text-4xl leading-none tracking-tight md:text-5xl">{name}.</h1>
    </>
  );
}
