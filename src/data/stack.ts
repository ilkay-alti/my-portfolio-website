export type StackGroupKey = "frontend3d" | "backendAi" | "embeddedIot" | "infraOps";

export interface StackSocket {
  tag: string; // Must match PortfolioProject.stack entries
  code: string;
  group: StackGroupKey;
  spec: string;
}

export const STACK_SOCKETS: StackSocket[] = [
  // 01 // Frontend & 3D Prototyping
  { tag: "Next.js", code: "J-01", group: "frontend3d", spec: "App Router · SSR/RSC" },
  { tag: "TypeScript", code: "J-02", group: "frontend3d", spec: "Strict · End-to-End" },
  { tag: "React", code: "J-03", group: "frontend3d", spec: "Hooks · UI Systems" },
  { tag: "Tailwind CSS", code: "J-04", group: "frontend3d", spec: "Tokenized Styling" },
  {
    tag: "Bambu Studio / OrcaSlicer",
    code: "J-05",
    group: "frontend3d",
    spec: "P1S · AMS · VLH",
  },

  // 02 // Backend, Data & AI
  { tag: "Python", code: "J-06", group: "backendAi", spec: "3.12 · Automation · Bots" },
  { tag: "Node.js", code: "J-07", group: "backendAi", spec: "APIs · Event Streams" },
  { tag: "Prisma", code: "J-08", group: "backendAi", spec: "Type-Safe ORM" },
  { tag: "SQLite", code: "J-09", group: "backendAi", spec: "Embedded · Zero-Ops" },
  { tag: "Gemini API", code: "J-10", group: "backendAi", spec: "LLM Analysis · Drafts" },

  // 03 // Hardware, Linux & Networking
  { tag: "Raspberry Pi", code: "J-11", group: "embeddedIot", spec: "Pi 5 · ARM64 Home Lab" },
  { tag: "Linux (Arch / Ubuntu)", code: "J-12", group: "embeddedIot", spec: "Systemd · Hardening" },
  { tag: "WireGuard", code: "J-13", group: "embeddedIot", spec: "Encrypted Kernel VPN" },
  { tag: "Tailscale", code: "J-14", group: "embeddedIot", spec: "Zero-Config Mesh VPN" },

  // 04 // Self-Hosted & DevOps
  { tag: "Docker", code: "J-15", group: "infraOps", spec: "Containers · Compose" },
  { tag: "Dokploy", code: "J-16", group: "infraOps", spec: "Self-Hosted PaaS" },
];
