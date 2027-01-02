"use client";

import { useEffect } from "react";

export function ScrollTop() {
  useEffect(() => {
    document.querySelector<HTMLElement>("[data-feed-scroll]")?.scrollTo({ top: 0 });
    window.scrollTo({ top: 0 });
  }, []);
  return null;
}
