"use client";
import { useState, useEffect } from "react";

let listeners: Set<(isMobile: boolean) => void> = new Set();
let currentIsMobile = false;
let initialized = false;

function updateHandler() {
  const next = window.innerWidth < 768;
  if (next !== currentIsMobile) {
    currentIsMobile = next;
    listeners.forEach((fn) => fn(next));
  }
}

function init() {
  if (initialized || typeof window === "undefined") return;
  initialized = true;
  updateHandler();
  window.addEventListener("resize", updateHandler);
}

const useDeviceType = (breakpoint: number = 768) => {
  const [isMobile, setIsMobile] = useState<boolean>(
    typeof window !== "undefined" ? window.innerWidth < breakpoint : false,
  );

  useEffect(() => {
    init();

    const handler = (next: boolean) => {
      setIsMobile(window.innerWidth < breakpoint);
    };
    listeners.add(handler);

    return () => {
      listeners.delete(handler);
      if (listeners.size === 0) {
        if (typeof window !== "undefined") {
          window.removeEventListener("resize", updateHandler);
        }
        initialized = false;
        currentIsMobile = false;
      }
    };
  }, [breakpoint]);

  return isMobile;
};

export default useDeviceType;
