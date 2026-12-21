import { execSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const BLOCKED_FILE_PATTERNS = [
  /^\.env$/,
  /^\.env\.(?!example$).+/,
  /^prisma\/dev\.db(-journal)?$/,
  /^prisma\/test\.db(-journal)?$/,
  /\.pem$/i,
  /\.key$/i,
];

const SECRET_LINE_PATTERNS = [
  { label: "GitHub classic token (ghp_)", regex: /\bghp_[A-Za-z0-9]{20,}\b/ },
  { label: "GitHub fine-grained PAT (github_pat_)", regex: /\bgithub_pat_[A-Za-z0-9_]{20,}\b/ },
  { label: "GitHub OAuth App Client ID (Ov23li)", regex: /\bOv23li[A-Za-z0-9]{10,}\b/ },
  {
    label: "Hardcoded GITHUB_CLIENT_SECRET",
    regex: /GITHUB_CLIENT_SECRET\s*=\s*["']?[A-Za-z0-9_-]{16,}["']?/,
  },
  {
    label: "Hardcoded ADMIN_SESSION_SECRET",
    regex: /ADMIN_SESSION_SECRET\s*=\s*["']?[A-Za-z0-9_-]{16,}["']?/,
  },
];

const IGNORED_DIFF_PATHS = [
  /^\.env\.example$/,
  /^tests\//,
  /^scripts\/secret-guard\.mjs$/,
];

export function findBlockedStagedFiles(files) {
  return files
    .map((f) => f.trim().replaceAll("\\", "/"))
    .filter(Boolean)
    .filter((file) => BLOCKED_FILE_PATTERNS.some((pattern) => pattern.test(file)));
}

export function findSecretsInDiff(diffText) {
  const findings = [];
  let currentFile = "";

  for (const rawLine of diffText.split(/\r?\n/)) {
    if (rawLine.startsWith("+++ b/")) {
      currentFile = rawLine.slice(6).trim();
      continue;
    }
    if (!rawLine.startsWith("+") || rawLine.startsWith("+++")) {
      continue;
    }
    if (IGNORED_DIFF_PATHS.some((re) => re.test(currentFile))) {
      continue;
    }
    const content = rawLine.slice(1);
    for (const rule of SECRET_LINE_PATTERNS) {
      if (rule.regex.test(content)) {
        findings.push({
          file: currentFile || "(unknown)",
          rule: rule.label,
        });
      }
    }
  }

  return findings;
}

function runCli() {
  let stagedFilesRaw = "";
  let stagedDiffRaw = "";
  try {
    stagedFilesRaw = execSync("git diff --cached --name-only --diff-filter=ACMR", {
      encoding: "utf8",
      maxBuffer: 50 * 1024 * 1024,
      stdio: ["ignore", "pipe", "pipe"],
    });
    stagedDiffRaw = execSync("git diff --cached -U0 --diff-filter=ACMR", {
      encoding: "utf8",
      maxBuffer: 50 * 1024 * 1024,
      stdio: ["ignore", "pipe", "pipe"],
    });
  } catch (err) {
    console.error("[secret-guard] git diff okunamadı:", err?.message || err);
    process.exit(1);
  }

  const files = stagedFilesRaw.split(/\r?\n/).filter(Boolean);
  const blockedFiles = findBlockedStagedFiles(files);
  const secretFindings = findSecretsInDiff(stagedDiffRaw);

  if (blockedFiles.length > 0 || secretFindings.length > 0) {
    console.error("\n[secret-guard] COMMIT ENGELLENDİ — Hassas dosya/anahtar tespit edildi:\n");
    for (const f of blockedFiles) {
      console.error(`  • Yasaklı dosya: ${f}`);
    }
    for (const hit of secretFindings) {
      console.error(`  • ${hit.file}: ${hit.rule}`);
    }
    console.error("\nLütfen bu dosyaları/anahtarları stage'den çıkarıp tekrar deneyin.\n");
    process.exit(1);
  }
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isMain) {
  runCli();
}
