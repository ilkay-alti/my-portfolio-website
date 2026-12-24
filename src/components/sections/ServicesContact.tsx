"use client";

import React, { useState } from "react";
import { toast } from "sonner";
import { Check, CheckCircle2, Clock, Send } from "lucide-react";
import { SERVICE_PACKAGES, type ServicePackage } from "@/data/services";
import { contactPayloadSchema, localizeContactIssue } from "@/lib/contact-schema";
import { useConsole } from "@/components/providers/ConsoleProvider";
import { handleSpotlightMove } from "@/components/motion/RevealSection";
import { playSfxSuccess, playSfxToggle } from "@/lib/sfx";

export function ServicesContact({
  services = SERVICE_PACKAGES,
}: {
  services?: ServicePackage[];
} = {}) {
  const { locale, dict, sfxEnabled, selectedPackageId, setSelectedPackageId } = useConsole();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [budget, setBudget] = useState("$1K – $2.5K");
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const packageId = selectedPackageId;

  function handleSelectPackage(id: string) {
    setSelectedPackageId(id);
    setSubmitted(false);
    if (sfxEnabled) playSfxToggle(true);
    const pkg = services.find((p) => p.id === id);
    if (pkg) {
      toast(`${dict.toasts.packageSelected} // ${pkg.code} · ${pkg.name[locale]}`);
    }
    const formEl = document.getElementById("contact-brief-form");
    if (formEl && window.innerWidth < 1024) {
      formEl.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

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
    <section id="ch-06" aria-label={dict.ch06.channelLabel} className="scroll-mt-16">
      <div className="bento-panel p-5 sm:p-6">
        <div
          className="border-b pb-4"
          style={{ borderColor: "var(--border)" }}
        >
          <span className="channel-tag">{dict.ch06.channelLabel}</span>
          <p className="mt-1.5 text-sm" style={{ color: "var(--text-muted)" }}>
            {dict.ch06.subtitle}
          </p>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Freelance Service Packages */}
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3 lg:col-span-7 lg:grid-cols-1 xl:grid-cols-3">
            {services.map((pkg) => {
              const isSelected = packageId === pkg.id;
              return (
                <div
                  key={pkg.id}
                  onPointerMove={handleSpotlightMove}
                  className={`bento-panel spotlight-card stagger-item flex flex-col justify-between p-4 ${
                    isSelected ? "bento-panel-highlight" : ""
                  }`}
                >
                  <div>
                    <div
                      className="flex items-center justify-between border-b pb-2 font-mono text-[11px]"
                      style={{ borderColor: "var(--border)" }}
                    >
                      <span className="font-bold" style={{ color: "var(--signal)" }}>
                        {pkg.code}
                      </span>
                      <span
                        className="inline-flex items-center gap-1 text-[10px]"
                        style={{ color: "var(--text-muted)" }}
                      >
                        <Clock className="h-3 w-3" />
                        {pkg.turnaround[locale]}
                      </span>
                    </div>

                    <h3 className="mt-3 text-base font-semibold tracking-tight">
                      {pkg.name[locale]}
                    </h3>
                    <p
                      className="mt-1.5 text-xs leading-relaxed"
                      style={{ color: "var(--text-muted)" }}
                    >
                      {pkg.tagline[locale]}
                    </p>

                    <div
                      className="bento-inset mt-3 px-2.5 py-1.5 font-mono text-xs font-semibold"
                      style={{ color: "var(--signal)" }}
                    >
                      {pkg.priceGuide[locale]}
                    </div>

                    <div className="mt-3.5">
                      <span className="channel-tag block mb-2">
                        {dict.ch06.deliverables}
                      </span>
                      <ul className="space-y-1.5 text-xs leading-relaxed">
                        {pkg.deliverables.map((item, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <Check
                              className="mt-0.5 h-3.5 w-3.5 shrink-0"
                              style={{ color: "var(--signal)" }}
                            />
                            <span style={{ color: "var(--text-muted)" }}>
                              {item[locale]}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleSelectPackage(pkg.id)}
                    className={`mech-btn mt-4 h-8 w-full ${
                      isSelected ? "mech-btn-signal" : ""
                    }`}
                  >
                    {isSelected ? dict.ch06.selectedPackage : dict.ch06.selectPackage}
                  </button>
                </div>
              );
            })}
          </div>

          {/* Validated Contact Form */}
          <div
            id="contact-brief-form"
            className="bento-inset flex flex-col justify-between p-4 sm:p-5 lg:col-span-5"
          >
            <div>
              <span className="channel-tag">{dict.ch06.formTitle}</span>
              <p className="mt-1 text-xs leading-relaxed" style={{ color: "var(--text-muted)" }}>
                {dict.ch06.formSubtitle}
              </p>
            </div>

            {submitted ? (
              <div
                className="panel-expand my-auto mt-5 border p-4"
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
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-3" noValidate>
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

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="block">
                    <span className="channel-tag block mb-1">{dict.ch06.fields.name}</span>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder={dict.ch06.fields.namePlaceholder}
                      className="w-full rounded-[2px] border px-3 py-2 text-sm"
                      style={{
                        borderColor: "var(--border)",
                        backgroundColor: "var(--surface)",
                      }}
                    />
                  </label>

                  <label className="block">
                    <span className="channel-tag block mb-1">{dict.ch06.fields.email}</span>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={dict.ch06.fields.emailPlaceholder}
                      className="w-full rounded-[2px] border px-3 py-2 text-sm"
                      style={{
                        borderColor: "var(--border)",
                        backgroundColor: "var(--surface)",
                      }}
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="block">
                    <span className="channel-tag block mb-1">{dict.ch06.fields.package}</span>
                    <select
                      value={packageId}
                      onChange={(e) => setSelectedPackageId(e.target.value)}
                      className="w-full rounded-[2px] border px-2.5 py-2 font-mono text-xs"
                      style={{
                        borderColor: "var(--border)",
                        backgroundColor: "var(--surface)",
                      }}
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
                    <span className="channel-tag block mb-1">{dict.ch06.fields.budget}</span>
                    <select
                      value={budget}
                      onChange={(e) => setBudget(e.target.value)}
                      className="w-full rounded-[2px] border px-2.5 py-2 font-mono text-xs"
                      style={{
                        borderColor: "var(--border)",
                        backgroundColor: "var(--surface)",
                      }}
                    >
                      <option value="$1K – $2.5K">$1K – $2.5K</option>
                      <option value="$2.5K – $5K">$2.5K – $5K</option>
                      <option value="$5K – $10K">$5K – $10K</option>
                      <option value="$10K+">$10K+</option>
                    </select>
                  </label>
                </div>

                <label className="block">
                  <span className="channel-tag block mb-1">{dict.ch06.fields.message}</span>
                  <textarea
                    required
                    rows={4}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder={dict.ch06.fields.messagePlaceholder}
                    className="w-full resize-y rounded-[2px] border px-3 py-2 text-sm"
                    style={{
                      borderColor: "var(--border)",
                      backgroundColor: "var(--surface)",
                    }}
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
                  className="mech-btn mech-btn-signal mt-1 h-10 w-full disabled:opacity-60"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>{submitting ? dict.ch06.fields.submitting : dict.ch06.fields.submit}</span>
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
