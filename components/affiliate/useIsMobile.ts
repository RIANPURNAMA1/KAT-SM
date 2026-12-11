"use client";

import { useEffect, useState } from "react";

/** true bila lebar layar < 1024px (breakpoint lg). Untuk memilih versi kaca hanya di mobile tanpa mengubah desktop. */
export function useIsMobile() {
  const [m, setM] = useState(false);
  useEffect(() => {
    const q = window.matchMedia("(max-width: 1023.98px)");
    const on = () => setM(q.matches);
    on();
    q.addEventListener("change", on);
    return () => q.removeEventListener("change", on);
  }, []);
  return m;
}
