"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

type Box = { top: number; left: number; width: number; height: number };

export function NavIndicator({
  activeKey,
  className,
  variant,
  children,
}: {
  activeKey: string;
  className?: string;
  variant: "rail" | "tab";
  children: ReactNode;
}) {
  const navRef = useRef<HTMLElement>(null);
  const [box, setBox] = useState<Box | null>(null);
  const [ready, setReady] = useState(false);

  useLayoutEffect(() => {
    const nav = navRef.current;
    if (!nav) return;

    function measure() {
      const root = navRef.current;
      if (!root) return;
      const active = root.querySelector<HTMLElement>(`[data-nav="${CSS.escape(activeKey)}"]`);
      if (!active) {
        setBox(null);
        return;
      }
      const navBox = root.getBoundingClientRect();
      const item = active.getBoundingClientRect();
      setBox({
        top: item.top - navBox.top,
        left: item.left - navBox.left,
        width: item.width,
        height: item.height,
      });
      setReady(true);
    }

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(nav);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [activeKey]);

  return (
    <nav ref={navRef} className={`nav-indicator-host ${className ?? ""}`}>
      {box ? (
        <span
          aria-hidden
          className={`nav-indicator nav-indicator-${variant}${ready ? " is-ready" : ""}`}
          style={
            variant === "rail"
              ? { transform: `translate3d(0, ${box.top}px, 0)`, height: box.height }
              : { transform: `translate3d(${box.left + box.width / 2 - 9}px, 0, 0)` }
          }
        />
      ) : null}
      {children}
    </nav>
  );
}
