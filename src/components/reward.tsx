"use client";

import { useEffect, useState } from "react";

export function RewardHost() {
  const [toast, setToast] = useState("");
  const [party, setParty] = useState(false);

  useEffect(() => {
    let hide = 0;
    let stop = 0;
    function onReward(event: Event) {
      const detail = (event as CustomEvent<{ message?: string; celebrate?: boolean }>).detail;
      if (!detail?.message) return;
      setToast(detail.message);
      if (detail.celebrate) setParty(true);
      window.clearTimeout(hide);
      window.clearTimeout(stop);
      hide = window.setTimeout(() => setToast(""), 2400);
      stop = window.setTimeout(() => setParty(false), 1400);
    }
    window.addEventListener("chef-reward", onReward);
    return () => {
      window.removeEventListener("chef-reward", onReward);
      window.clearTimeout(hide);
      window.clearTimeout(stop);
    };
  }, []);

  const bits = ["#E04F2E", "#F59E0B", "#FFFFFF", "#F6C7B8", "#1F3A32", "#E04F2E", "#F59E0B", "#fff"];
  return (
    <>
      {toast ? (
        <div className="fixed left-1/2 top-16 z-[70] rounded-full bg-ink px-4 py-2 text-sm font-semibold text-white shadow-xl" style={{ animation: "toast-in 0.25s ease" }}>
          {toast}
        </div>
      ) : null}
      {party ? (
        <div className="pointer-events-none fixed inset-x-0 top-0 z-[65] h-48 overflow-hidden" aria-hidden>
          {bits.map((color, index) => (
            <span
              key={`${color}-${index}`}
              className="absolute top-4 h-2.5 w-2.5 rounded-sm"
              style={{ left: `${8 + index * 11}%`, background: color, animation: `confetti 1.15s ease-out ${index * 0.04}s both` }}
            />
          ))}
        </div>
      ) : null}
    </>
  );
}
