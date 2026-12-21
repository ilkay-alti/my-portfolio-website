"use client";

import { Snowflake } from "lucide-react";
import { SITE_CONFIG } from "@/config/site";
import type { GitHubTelemetry } from "@/lib/telemetry";
import { useConsole } from "@/components/providers/ConsoleProvider";

export function ConsoleFooter({ telemetry }: { telemetry: GitHubTelemetry }) {
  const { dict, isNewYear, snowEnabled, toggleSnow } = useConsole();

  return (
    <footer
      className="bento-panel mt-6 flex flex-wrap items-center justify-between gap-3 px-4 py-3 font-mono text-[11px]"
      style={{ color: "var(--text-muted)" }}
    >
      <div className="flex flex-wrap items-center gap-3">
        <span style={{ color: "var(--text)" }}>
          {`${SITE_CONFIG.brand} // ${
            isNewYear ? SITE_CONFIG.seasonalRevision : SITE_CONFIG.serialNumber
          }`}
        </span>
        <span>·</span>
        <span>{dict.footer.builtWith}</span>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {isNewYear && (
          <>
            <button
              type="button"
              onClick={toggleSnow}
              className="inline-flex cursor-pointer items-center gap-1 hover:underline"
              style={{ color: snowEnabled ? "var(--festive-ice)" : "var(--text-muted)" }}
            >
              <Snowflake className="h-3 w-3" />
              <span>{snowEnabled ? dict.nav.snowOn : dict.nav.snowOff}</span>
            </button>
            <span>·</span>
          </>
        )}
        <a href="/llms.txt" className="hover:underline" style={{ color: "var(--signal)" }}>
          {dict.footer.agentManifest}
        </a>
        <span>·</span>
        <a href="/data/matrix-53x7.txt" className="hover:underline">
          HUB75 371B PAYLOAD
        </a>
        <span>·</span>
        <span>
          SYNC {telemetry.generatedAt.slice(0, 16).replace("T", " ")}Z
        </span>
      </div>
    </footer>
  );
}
