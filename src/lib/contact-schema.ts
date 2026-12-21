import { z } from "zod";

export const contactPayloadSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(100),
  email: z.string().trim().email("Valid email address required").max(160),
  packageId: z.string().trim().max(64).default("custom"),
  budget: z.string().trim().max(64).optional().default(""),
  message: z
    .string()
    .trim()
    .min(12, "Please provide at least 12 characters of project context")
    .max(3000),
  locale: z.enum(["tr", "en"]).optional().default("tr"),
  // Anti-spam honeypot (must stay empty)
  website: z.string().max(0).optional().default(""),
});

export type ContactPayload = z.infer<typeof contactPayloadSchema>;

export function localizeContactIssue(
  issue: { path: PropertyKey[]; message: string } | undefined,
  locale: "tr" | "en"
): string {
  if (!issue) {
    return locale === "tr"
      ? "Form alanlarını kontrol edip tekrar deneyin."
      : "Please verify the form fields and try again.";
  }
  if (locale === "en") return issue.message;

  const field = String(issue.path[0] ?? "");
  if (field === "name") return "Ad soyad en az 2 karakter olmalıdır.";
  if (field === "email") return "Geçerli bir e-posta adresi girin.";
  if (field === "message") return "Proje kapsamı en az 12 karakter olmalıdır.";
  return "Form alanlarını kontrol edip tekrar deneyin.";
}

