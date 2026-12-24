"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";
import { CheckCircle2, Mail, Send, X } from "lucide-react";
import { SITE_CONFIG } from "@/config/site";
import { SERVICE_PACKAGES, type ServicePackage } from "@/data/services";
import { useConsole } from "@/components/providers/ConsoleProvider";
import { contactPayloadSchema, localizeContactIssue } from "@/lib/contact-schema";
import { playSfxSuccess } from "@/lib/sfx";

function QuoteDrawerContent({
  initialPackageId,
  initialMessage,
  services,
  contactEmail,
}: {
  initialPackageId: string;
  initialMessage: string;
  services: ServicePackage[];
  contactEmail: string;
}) {
  const { locale, dict, sfxEnabled, closeQuoteDrawer } = useConsole();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [packageId, setPackageId] = useState(initialPackageId);
  const [budget, setBudget] = useState("$1K – $2.5K");
  const [message, setMessage] = useState(initialMessage);
  const [website, setWebsite] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    const parsed = contactPayloadSchema.safeParse({
      name,
      email,
      packageId,
      budget,
      message,
      locale,
      website,
    });

    if (!parsed.success) {
      setErrorMsg(localizeContactIssue(parsed.error.issues[0], locale));
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error || dict.ch06.errorGeneric);
      } else {
        setSubmitted(true);
        setName("");
        setEmail("");
        setMessage("");
        if (sfxEnabled) playSfxSuccess();
        toast.success(`${dict.toasts.briefSent} // #${json.dispatchId ?? "MF-OK"}`);
      }
    } catch {
      setErrorMsg(dict.ch06.errorGeneric);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <motion.div
      initial={{ x: "100%", opacity: 0.6 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: "100%", opacity: 0.4 }}
      transition={{ type: "spring", stiffness: 380, damping: 36 }}
      className="flex h-full w-full max-w-md flex-col overflow-y-auto border-l p-5"
      style={{
        backgroundColor: "var(--surface)",
        borderColor: "var(--border-strong)",
      }}
    >
      <div
        className="flex items-start justify-between gap-4 border-b pb-4"
        style={{ borderColor: "var(--border)" }}
      >
        <div>
          <div className="channel-tag flex items-center gap-2">
            <span className="sys-led inline-block" />
            <span>{"CH.06 // DISPATCH"}</span>
          </div>
          <h2 className="mt-1.5 text-lg font-semibold tracking-tight">
            {dict.drawer.title}
          </h2>
          <p className="mt-1 text-xs leading-relaxed" style={{ color: "var(--text-muted)" }}>
            {dict.drawer.subtitle}
          </p>
        </div>
        <button
          type="button"
          onClick={closeQuoteDrawer}
          className="mech-btn h-8 px-2"
          aria-label={dict.drawer.close}
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div
        className="mt-4 flex items-center justify-between border px-3 py-2 font-mono text-xs"
        style={{ borderColor: "var(--border)", backgroundColor: "var(--surface-2)" }}
      >
        <span style={{ color: "var(--text-muted)" }}>{dict.drawer.directEmail}</span>
        <a
          href={`mailto:${contactEmail}`}
          className="inline-flex items-center gap-1.5 font-medium hover:underline"
          style={{ color: "var(--signal)" }}
        >
          <Mail className="h-3.5 w-3.5" />
          {contactEmail}
        </a>
      </div>

      {submitted ? (
        <div
          className="panel-expand mt-6 border p-4"
          style={{
            borderColor: "var(--signal)",
            backgroundColor: "var(--signal-dim)",
          }}
        >
          <div
            className="flex items-center gap-2 font-mono text-xs font-bold"
            style={{ color: "var(--signal)" }}
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>{dict.ch06.successTitle}</span>
          </div>
          <p className="mt-2 text-sm leading-relaxed">{dict.ch06.successBody}</p>
          <button
            type="button"
            onClick={closeQuoteDrawer}
            className="mech-btn mt-4 h-9 w-full"
          >
            {dict.drawer.close}
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-5 flex flex-1 flex-col gap-3.5" noValidate>
          <input
            type="text"
            name="website"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
            tabIndex={-1}
            autoComplete="off"
            className="hidden"
            aria-hidden="true"
          />

          <label className="block">
            <span className="channel-tag mb-1.5 block">{dict.ch06.fields.name}</span>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={dict.ch06.fields.namePlaceholder}
              className="bento-inset w-full px-3 py-2 text-sm"
            />
          </label>

          <label className="block">
            <span className="channel-tag mb-1.5 block">{dict.ch06.fields.email}</span>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={dict.ch06.fields.emailPlaceholder}
              className="bento-inset w-full px-3 py-2 text-sm"
            />
          </label>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="channel-tag mb-1.5 block">{dict.ch06.fields.package}</span>
              <select
                value={packageId}
                onChange={(e) => setPackageId(e.target.value)}
                className="bento-inset w-full px-2.5 py-2 font-mono text-xs"
              >
                {services.map((pkg) => (
                  <option key={pkg.id} value={pkg.id}>
                    {pkg.code} · {pkg.name[locale]}
                  </option>
                ))}
                <option value="custom">{dict.ch06.fields.packageGeneral}</option>
              </select>
            </label>

            <label className="block">
              <span className="channel-tag mb-1.5 block">{dict.ch06.fields.budget}</span>
              <select
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                className="bento-inset w-full px-2.5 py-2 font-mono text-xs"
              >
                <option value="$1K – $2.5K">$1K – $2.5K</option>
                <option value="$2.5K – $5K">$2.5K – $5K</option>
                <option value="$5K – $10K">$5K – $10K</option>
                <option value="$10K+">$10K+</option>
              </select>
            </label>
          </div>

          <label className="block flex-1">
            <span className="channel-tag mb-1.5 block">{dict.ch06.fields.message}</span>
            <textarea
              required
              rows={5}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={dict.ch06.fields.messagePlaceholder}
              className="bento-inset w-full resize-y px-3 py-2 text-sm"
            />
          </label>

          {errorMsg && (
            <div
              className="border px-3 py-2 font-mono text-xs"
              style={{
                borderColor: "var(--status-danger-border)",
                backgroundColor: "var(--status-danger-bg)",
                color: "var(--status-danger)",
              }}
              role="alert"
            >
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="mech-btn mech-btn-signal mt-auto h-10 w-full disabled:opacity-60"
          >
            <Send className="h-3.5 w-3.5" />
            <span>{submitting ? dict.ch06.fields.submitting : dict.ch06.fields.submit}</span>
          </button>
        </form>
      )}
    </motion.div>
  );
}

export function QuoteDrawer({
  services = SERVICE_PACKAGES,
  contactEmail = SITE_CONFIG.email,
}: {
  services?: ServicePackage[];
  contactEmail?: string;
} = {}) {
  const {
    dict,
    quoteDrawerOpen,
    quoteSessionId,
    quotePrefill,
    selectedPackageId,
    closeQuoteDrawer,
  } = useConsole();

  useEffect(() => {
    if (!quoteDrawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeQuoteDrawer();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [quoteDrawerOpen, closeQuoteDrawer]);

  return (
    <AnimatePresence>
      {quoteDrawerOpen && (
        <motion.div
          key="quote-drawer-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label={dict.drawer.title}
          onClick={(e) => {
            if (e.target === e.currentTarget) closeQuoteDrawer();
          }}
        >
          <QuoteDrawerContent
            key={quoteSessionId}
            initialPackageId={quotePrefill.packageId || selectedPackageId || "custom"}
            initialMessage={quotePrefill.message || ""}
            services={services}
            contactEmail={contactEmail}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
