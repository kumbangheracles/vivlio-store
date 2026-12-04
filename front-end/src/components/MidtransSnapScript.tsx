"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

const SNAP_SRC = "https://app.sandbox.midtrans.com/snap/snap.js";
const PAYMENT_PATHS = ["/cart", "/payment"];

/** Loads Midtrans Snap only on checkout-related routes (saves parse/network on other pages). */
export default function MidtransSnapScript() {
  const pathname = usePathname();

  useEffect(() => {
    const needsSnap = PAYMENT_PATHS.some((p) => pathname.startsWith(p));
    if (!needsSnap) return;

    const clientKey = process.env.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY;
    if (!clientKey) return;

    const existing = document.querySelector(`script[src="${SNAP_SRC}"]`);
    if (existing) return;

    const script = document.createElement("script");
    script.src = SNAP_SRC;
    script.setAttribute("data-client-key", clientKey);
    script.async = true;
    document.body.appendChild(script);

    return () => {
      script.remove();
    };
  }, [pathname]);

  return null;
}
