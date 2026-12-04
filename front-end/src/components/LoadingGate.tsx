"use client";

import { ReactNode } from "react";
import { useLoadingStore } from "@/zustand/useLoadingStore";

export default function LoadingGate({ children }: { children: ReactNode }) {
  const loading = useLoadingStore((s) => s.loading);

  return (
    <div
      aria-busy={loading}
      style={{ visibility: loading ? "hidden" : "visible" }}
    >
      {children}
    </div>
  );
}
