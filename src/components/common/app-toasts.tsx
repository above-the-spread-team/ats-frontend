"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { ToastContainer } from "react-toastify";

/**
 * The app's single toast outlet. It follows the active theme — the container used to be
 * fixed to "light", so toasts were bright white slabs on the dark UI — and sits above the
 * mobile tab bar instead of covering it.
 */
export default function AppToasts() {
  const { resolvedTheme } = useTheme();
  // The theme is only known in the browser; avoid a server/client mismatch
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  return (
    <ToastContainer
      position="bottom-right"
      autoClose={5000}
      hideProgressBar={false}
      newestOnTop
      closeOnClick
      rtl={false}
      theme={mounted && resolvedTheme === "dark" ? "dark" : "light"}
      toastClassName="rounded-lg border border-border shadow-lg"
      className="!bottom-[calc(var(--tab-bar-height)+0.5rem)] md:!bottom-4"
    />
  );
}
