"use client";

import { Toaster } from "sonner";
import { useConsole } from "@/components/providers/ConsoleProvider";

export function ConsoleToaster() {
  const { theme } = useConsole();

  return (
    <Toaster
      theme={theme}
      position="bottom-right"
      offset={{ bottom: 64, right: 16 }}
      mobileOffset={{ bottom: 64, right: 12 }}
      visibleToasts={4}
      toastOptions={{
        style: {
          background: "var(--surface)",
          color: "var(--text)",
          border: "1px solid var(--border-strong)",
          borderRadius: "2px",
          fontFamily: "var(--font-jetbrains-mono), monospace",
          fontSize: "11px",
          letterSpacing: "0.04em",
          boxShadow:
            theme === "dark"
              ? "0 12px 32px -12px rgba(0, 0, 0, 0.55)"
              : "0 12px 28px -12px rgba(15, 23, 42, 0.22)",
        },
      }}
    />
  );
}
