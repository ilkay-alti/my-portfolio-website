import type { LocalizedText } from "./projects";

export interface ServicePackage {
  id: string;
  code: string;
  name: LocalizedText;
  tagline: LocalizedText;
  priceGuide: LocalizedText;
  turnaround: LocalizedText;
  highlighted?: boolean;
  deliverables: LocalizedText[];
}

export const SERVICE_PACKAGES: ServicePackage[] = [
  {
    id: "pkg-web-mvp",
    code: "PKG.01",
    name: {
      tr: "Web & MVP Sprint",
      en: "Web & MVP Sprint",
    },
    tagline: {
      tr: "Next.js, TypeScript ve veritabanı altyapısıyla hızlı, ölçeklenebilir web uygulaması veya portfolyo/kurumsal ürün geliştirme.",
      en: "Fast, scalable web apps, portfolios, and business products built on Next.js, TypeScript, and modern databases.",
    },
    priceGuide: {
      tr: "Sabit Kapsam · $1.5K+",
      en: "Fixed Scope · $1.5K+",
    },
    turnaround: {
      tr: "2 – 3 HAFTA",
      en: "2 – 3 WEEKS",
    },
    deliverables: [
      {
        tr: "SSR Next.js App Router + TypeScript & Tailwind CSS arayüzü",
        en: "SSR Next.js App Router + TypeScript & Tailwind CSS frontend",
      },
      {
        tr: "Prisma + SQLite/PostgreSQL şema, API uçları ve yönetim paneli",
        en: "Prisma + SQLite/PostgreSQL schema, API routes, and admin console",
      },
      {
        tr: "CI/CD, teknik SEO, llms.txt ve canlı yayına alma (Dokploy/Docker)",
        en: "CI/CD, technical SEO, llms.txt, and live deployment (Dokploy/Docker)",
      },
    ],
  },
  {
    id: "pkg-ai-automation",
    code: "PKG.02",
    name: {
      tr: "AI & Otomasyon Sistemleri",
      en: "AI & Automation Systems",
    },
    tagline: {
      tr: "LLM entegrasyonlu Telegram/Discord botları, RSS/veri akışı otomasyonları ve özel iş akışı (workflow) kurulumları.",
      en: "LLM-powered Telegram/Discord bots, RSS/data stream automation, and custom production workflow pipelines.",
    },
    priceGuide: {
      tr: "Milestone Bazlı · $2.5K+",
      en: "Milestone-Based · $2.5K+",
    },
    turnaround: {
      tr: "3 – 4 HAFTA",
      en: "3 – 4 WEEKS",
    },
    highlighted: true,
    deliverables: [
      {
        tr: "Gemini API / LLM tabanlı içerik analizi ve özetleme hattı",
        en: "Gemini API / LLM content analysis and synthesis pipeline",
      },
      {
        tr: "Telegram/Discord onay mekanizmalı yarı-otomatik veya tam otomatik bot",
        en: "Semi- or fully automated Telegram/Discord approval bot flows",
      },
      {
        tr: "Dockerize kurulum, SQLite kayıt takibi ve hata izleme dokümantasyonu",
        en: "Dockerized deployment, SQLite state tracking, and error monitoring docs",
      },
    ],
  },
  {
    id: "pkg-selfhost-3d",
    code: "PKG.03",
    name: {
      tr: "Self-Hosted Altyapı & 3D Prototipleme",
      en: "Self-Hosted Infra & 3D Prototyping",
    },
    tagline: {
      tr: "Docker/Dokploy tabanlı özel sunucu mimarisi, güvenli ağ (VPN/Pi-hole) kurulumu veya fonksiyonel 3D baskı prototip üretimi.",
      en: "Docker/Dokploy private server setup, secure networking (VPN/Pi-hole), or functional 3D printed prototyping.",
    },
    priceGuide: {
      tr: "Özel Kapsam · $1K+",
      en: "Custom Scope · $1K+",
    },
    turnaround: {
      tr: "1 – 2 HAFTA",
      en: "1 – 2 WEEKS",
    },
    deliverables: [
      {
        tr: "Raspberry Pi / Linux VPS üzerinde Dokploy + Docker konteyner kurulumu",
        en: "Dokploy + Docker container stack on Raspberry Pi or Linux VPS",
      },
      {
        tr: "WireGuard / Tailscale VPN, Pi-hole DNS ve CrowdSec güvenlik sıkılaştırma",
        en: "WireGuard / Tailscale VPN, Pi-hole DNS, and CrowdSec hardening",
      },
      {
        tr: "Bambu Lab P1S / OrcaSlicer ile optimize edilmiş fonksiyonel 3D baskı parçaları",
        en: "Optimized functional 3D printed parts via Bambu Lab P1S / OrcaSlicer",
      },
    ],
  },
];
