"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Command } from "cmdk";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";
import {
  ArrowUpRight,
  Copy,
  FileCode2,
  Flame,
  Globe,
  Hash,
  Moon,
  Radio,
  Search,
  Shield,
  Snowflake,
  Sparkles,
  Sun,
  Terminal,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { SITE_CONFIG, SNOW_LEVEL_PRESETS } from "@/config/site";
import { PORTFOLIO_PROJECTS, type PortfolioProject } from "@/data/projects";
import { useConsole } from "@/components/providers/ConsoleProvider";
import { playSfxClick, playSfxLaunch } from "@/lib/sfx";

export function CommandConsole({
  projects = PORTFOLIO_PROJECTS,
  contactEmail = SITE_CONFIG.email,
}: {
  projects?: PortfolioProject[];
  contactEmail?: string;
} = {}) {
  const router = useRouter();
  const {
    dict,
    theme,
    isNewYear,
    snowEnabled,
    snowLevel,
    sfxEnabled,
    activePatchTag,
    commandOpen,
    closeCommandConsole,
    toggleCommandConsole,
    toggleEdition,
    toggleTheme,
    toggleSignal,
    toggleSnow,
    cycleSnowLevel,
    toggleSfx,
    toggleLocale,
    setActivePatchTag,
    openQuoteDrawer,
  } = useConsole();

  // Global Cmd+K / Ctrl+K shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        toggleCommandConsole();
      } else if (e.key === "Escape" && commandOpen) {
        closeCommandConsole();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [commandOpen, toggleCommandConsole, closeCommandConsole]);

  const runAction = (fn: () => void) => {
    if (sfxEnabled) playSfxClick();
    closeCommandConsole();
    fn();
  };

  return (
    <AnimatePresence>
      {commandOpen && (
        <motion.div
          key="cmdk-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/65 px-3 pt-[12vh] backdrop-blur-[3px]"
          role="dialog"
          aria-modal="true"
          aria-label="MatrixFolio Command Console"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeCommandConsole();
          }}
        >
          <motion.div
            initial={{ opacity: 0, y: -14, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.97 }}
            transition={{ type: "spring", stiffness: 460, damping: 34 }}
            className="w-full max-w-xl overflow-hidden border shadow-2xl"
            style={{
              backgroundColor: "var(--surface)",
              borderColor: "var(--border-strong)",
              borderRadius: "2px",
            }}
          >
            <Command label="MatrixFolio Command Console" loop>
              {/* Search Input Header */}
              <div
                className="flex items-center gap-2.5 border-b px-3.5 py-3"
                style={{ borderColor: "var(--border)" }}
              >
                <Terminal className="h-4 w-4 shrink-0" style={{ color: "var(--signal)" }} />
                <Command.Input
                  autoFocus
                  placeholder={dict.cmdk.placeholder}
                  className="w-full bg-transparent font-mono text-xs outline-none placeholder:text-[var(--text-muted)]"
                  style={{ color: "var(--text)" }}
                />
                <button
                  type="button"
                  onClick={closeCommandConsole}
                  className="mech-btn h-6 px-1.5 text-[10px]"
                  aria-label="Close command console"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>

              {/* Results List */}
              <Command.List className="max-h-[380px] overflow-y-auto p-2">
                <Command.Empty
                  className="py-8 text-center font-mono text-xs"
                  style={{ color: "var(--text-muted)" }}
                >
                  <Search className="mx-auto mb-2 h-4 w-4 opacity-50" />
                  {dict.cmdk.empty}
                </Command.Empty>

                {/* Quick Actions */}
                <Command.Group heading={dict.cmdk.groups.actions} className="cmdk-group">
                  <Command.Item
                    onSelect={() => runAction(() => openQuoteDrawer())}
                    className="cmdk-item"
                  >
                    <ArrowUpRight className="h-3.5 w-3.5" style={{ color: "var(--signal)" }} />
                    <span>{dict.cmdk.items.openQuote}</span>
                    <kbd className="cmdk-kbd">CH.06</kbd>
                  </Command.Item>

                  <Command.Item
                    onSelect={() =>
                      runAction(async () => {
                        try {
                          await navigator.clipboard.writeText(contactEmail);
                          toast(`${dict.toasts.emailCopied} // ${contactEmail}`);
                        } catch {
                          window.location.href = `mailto:${contactEmail}`;
                        }
                      })
                    }
                    className="cmdk-item"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    <span>{dict.cmdk.items.copyEmail}</span>
                    <kbd className="cmdk-kbd">{contactEmail}</kbd>
                  </Command.Item>

                  {isNewYear && (
                    <>
                      <Command.Item
                        onSelect={() =>
                          runAction(() => {
                            if (sfxEnabled) playSfxLaunch();
                            window.dispatchEvent(new CustomEvent("matrixfolio:ignite-2027"));
                            document
                              .getElementById("ch-02")
                              ?.scrollIntoView({ behavior: "smooth", block: "center" });
                          })
                        }
                        className="cmdk-item"
                      >
                        <Flame className="h-3.5 w-3.5" style={{ color: "var(--signal)" }} />
                        <span>{dict.cmdk.items.ignite2027}</span>
                        <kbd className="cmdk-kbd">2027</kbd>
                      </Command.Item>

                      <Command.Item
                        onSelect={() => runAction(cycleSnowLevel)}
                        className="cmdk-item"
                      >
                        <Snowflake className="h-3.5 w-3.5" style={{ color: "var(--signal-review)" }} />
                        <span>
                          {dict.nav.snowOn === "KAR"
                            ? "Kar Şiddetini Değiştir (0°C · -5°C · -20°C)"
                            : "Cycle Snow Intensity (0°C · -5°C · -20°C)"}
                        </span>
                        <kbd className="cmdk-kbd">
                          {SNOW_LEVEL_PRESETS[snowLevel].tempLabel}
                        </kbd>
                      </Command.Item>
                    </>
                  )}

                  {activePatchTag && (
                    <Command.Item
                      onSelect={() =>
                        runAction(() => {
                          setActivePatchTag(null);
                          toast(dict.toasts.patchCleared);
                        })
                      }
                      className="cmdk-item"
                    >
                      <X className="h-3.5 w-3.5" style={{ color: "var(--signal)" }} />
                      <span>
                        {dict.cmdk.items.clearPatch} ({activePatchTag})
                      </span>
                    </Command.Item>
                  )}

                  <Command.Item
                    value="sos morse sinyal gizli secret decode ... --- ..."
                    onSelect={() =>
                      runAction(() => {
                        window.dispatchEvent(new CustomEvent("matrixfolio:decode-morse"));
                      })
                    }
                    className="cmdk-item"
                  >
                    <Radio className="h-3.5 w-3.5" style={{ color: "var(--festive-gold, var(--signal))" }} />
                    <span>
                      {dict.nav.snowOn === "KAR"
                        ? "Mors Sinyalini Çöz (... --- ...)"
                        : "Decode Morse Signal (... --- ...)"}
                    </span>
                    <kbd className="cmdk-kbd">SOS</kbd>
                  </Command.Item>

                  <Command.Item
                    value="lamp test diagnostic led tarama hardware"
                    onSelect={() =>
                      runAction(() => {
                        window.dispatchEvent(new CustomEvent("matrixfolio:lamp-test"));
                      })
                    }
                    className="cmdk-item"
                  >
                    <Terminal className="h-3.5 w-3.5" />
                    <span>
                      {dict.nav.snowOn === "KAR"
                        ? "Donanım LED Lamp Test Çalıştır"
                        : "Run Hardware LED Lamp Test"}
                    </span>
                    <kbd className="cmdk-kbd">DIAG</kbd>
                  </Command.Item>

                  <Command.Item
                    onSelect={() => runAction(() => window.open("/llms.txt", "_blank"))}
                    className="cmdk-item"
                  >
                    <FileCode2 className="h-3.5 w-3.5" />
                    <span>{dict.cmdk.items.openLlms}</span>
                    <kbd className="cmdk-kbd">TXT</kbd>
                  </Command.Item>

                  <Command.Item
                    value="admin kontrol paneli yönetim github dashboard"
                    onSelect={() => runAction(() => router.push("/admin"))}
                    className="cmdk-item"
                  >
                    <Shield className="h-3.5 w-3.5" style={{ color: "var(--signal)" }} />
                    <span>
                      {dict.nav.snowOn === "KAR"
                        ? "Admin Kontrol Paneli (/admin)"
                        : "Admin Control Panel (/admin)"}
                    </span>
                    <kbd className="cmdk-kbd">ADM</kbd>
                  </Command.Item>
                </Command.Group>

                {/* Console Channels */}
                <Command.Group heading={dict.cmdk.groups.channels} className="cmdk-group">
                  {dict.nav.channels.map((ch) => (
                    <Command.Item
                      key={ch.id}
                      value={`${ch.code} ${ch.label}`}
                      onSelect={() =>
                        runAction(() => {
                          const target = document.getElementById(ch.id);
                          if (target) {
                            target.scrollIntoView({ behavior: "smooth", block: "start" });
                          } else {
                            router.push(`/#${ch.id}`);
                          }
                        })
                      }
                      className="cmdk-item"
                    >
                      <Hash className="h-3.5 w-3.5" style={{ color: "var(--signal)" }} />
                      <span>
                        {ch.code} — {ch.label}
                      </span>
                    </Command.Item>
                  ))}
                </Command.Group>

                {/* Hardware & Display Controls */}
                <Command.Group heading={dict.cmdk.groups.hardware} className="cmdk-group">
                  <Command.Item
                    onSelect={() => runAction(toggleEdition)}
                    className="cmdk-item"
                  >
                    <Sparkles className="h-3.5 w-3.5" style={{ color: "var(--signal)" }} />
                    <span>{dict.cmdk.items.toggleEdition}</span>
                    <kbd className="cmdk-kbd">{isNewYear ? "NYE'27" : "STD"}</kbd>
                  </Command.Item>

                  {isNewYear && (
                    <Command.Item
                      onSelect={() => runAction(toggleSnow)}
                      className="cmdk-item"
                    >
                      <Snowflake className="h-3.5 w-3.5" />
                      <span>{dict.cmdk.items.toggleSnow}</span>
                      <kbd className="cmdk-kbd">{snowEnabled ? "ON" : "OFF"}</kbd>
                    </Command.Item>
                  )}

                  <Command.Item
                    onSelect={() => runAction(toggleSfx)}
                    className="cmdk-item"
                  >
                    {sfxEnabled ? (
                      <Volume2 className="h-3.5 w-3.5" style={{ color: "var(--signal)" }} />
                    ) : (
                      <VolumeX className="h-3.5 w-3.5" />
                    )}
                    <span>{dict.cmdk.items.toggleSfx}</span>
                    <kbd className="cmdk-kbd">{sfxEnabled ? "ON" : "OFF"}</kbd>
                  </Command.Item>

                  <Command.Item
                    onSelect={() => runAction(toggleTheme)}
                    className="cmdk-item"
                  >
                    {theme === "dark" ? (
                      <Sun className="h-3.5 w-3.5" />
                    ) : (
                      <Moon className="h-3.5 w-3.5" />
                    )}
                    <span>{dict.cmdk.items.toggleTheme}</span>
                    <kbd className="cmdk-kbd">{theme.toUpperCase()}</kbd>
                  </Command.Item>

                  <Command.Item
                    onSelect={() => runAction(toggleSignal)}
                    className="cmdk-item"
                  >
                    <Radio className="h-3.5 w-3.5" style={{ color: "var(--signal)" }} />
                    <span>{dict.cmdk.items.toggleSignal}</span>
                  </Command.Item>

                  <Command.Item
                    onSelect={() => runAction(toggleLocale)}
                    className="cmdk-item"
                  >
                    <Globe className="h-3.5 w-3.5" />
                    <span>{dict.cmdk.items.toggleLang}</span>
                  </Command.Item>
                </Command.Group>

                {/* Project Modules */}
                <Command.Group heading={dict.cmdk.groups.modules} className="cmdk-group">
                  {projects.map((project) => (
                    <Command.Item
                      key={project.slug}
                      value={`${project.serialCode} ${project.name} ${project.category} ${project.stack.join(" ")}`}
                      onSelect={() =>
                        runAction(() => {
                          router.push(`/projects/${project.slug}`);
                        })
                      }
                      className="cmdk-item"
                    >
                      <span
                        className="font-mono text-[10px] font-bold"
                        style={{ color: "var(--signal)" }}
                      >
                        {project.serialCode}
                      </span>
                      <span className="truncate">{project.name}</span>
                      <kbd className="cmdk-kbd">{project.category}</kbd>
                    </Command.Item>
                  ))}
                </Command.Group>
              </Command.List>

              {/* Footer Key Legend */}
              <div
                className="flex items-center justify-between border-t px-3.5 py-2 font-mono text-[10px]"
                style={{
                  borderColor: "var(--border)",
                  backgroundColor: "var(--surface-2)",
                  color: "var(--text-muted)",
                }}
              >
                <span>MATRIXFOLIO // CMD.K</span>
                <span>{dict.cmdk.footerHint}</span>
              </div>
            </Command>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
