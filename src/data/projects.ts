import type { Locale } from "@/config/site";
import type { ProjectReleaseInfo } from "@/lib/portfolio-types";

export type ProjectCategory = "AI" | "3D" | "ESP32/IoT" | "Web";
export type ProjectStatus = "PROD" | "LTS" | "BETA" | "R&D";

export interface LocalizedText {
  tr: string;
  en: string;
}

export interface ProjectMetric {
  label: LocalizedText;
  value: string;
}

export interface ArchitectureBlock {
  layer: string;
  spec: LocalizedText;
}

export interface PortfolioProject {
  slug: string;
  serialCode: string;
  name: string;
  featured: boolean;
  category: ProjectCategory;
  status: ProjectStatus;
  year: number;
  impactScore: number; // stars or normalized impact for sorting
  stars?: number;
  summary: LocalizedText;
  headlineMetric: ProjectMetric;
  stack: string[]; // Canonical tech tags linked to Patch Bay
  repoUrl?: string;
  liveUrl?: string;
  releaseInfo?: ProjectReleaseInfo;
  caseStudy: {
    problem: LocalizedText;
    constraints: LocalizedText[];
    architecture: ArchitectureBlock[];
    telemetry: ProjectMetric[];
    outcomes: LocalizedText[];
  };
}

export const PORTFOLIO_PROJECTS: PortfolioProject[] = [
  {
    slug: "freshrss-tweet-bot",
    serialCode: "MOD-01",
    name: "FreshRssTweetBot",
    featured: true,
    category: "AI",
    status: "PROD",
    year: 2026,
    impactScore: 98,
    summary: {
      tr: "FreshRSS akışlarını yapay zeka ile analiz edip Telegram üzerinden yarı-otomatik X (Twitter) gönderi taslakları üreten Dockerize otomasyon botu.",
      en: "Dockerized automation bot analyzing FreshRSS feeds with AI to generate semi-automated X (Twitter) post drafts reviewed via Telegram.",
    },
    headlineMetric: {
      label: { tr: "OTOMASYON AKIŞI", en: "PIPELINE" },
      value: "RSS → AI → TG",
    },
    stack: ["Python", "Docker", "Gemini API", "SQLite", "Telegram Bot"],
    repoUrl: "https://github.com/ilkay-alti",
    caseStudy: {
      problem: {
        tr: "Çok sayıda teknik RSS kaynağını manuel taramak, filtrelemek ve tutarlı X (Twitter) paylaşımlarına dönüştürmek ciddi zaman kaybına yol açıyordu.",
        en: "Manually curating dozens of technical RSS feeds and turning them into crisp X (Twitter) posts consumed too much daily focus.",
      },
      constraints: [
        {
          tr: "Yayınlama kararı insan onayından (Telegram) geçerek yarı-otomatik kalmalı.",
          en: "Publishing must stay human-in-the-loop via Telegram approval actions.",
        },
        {
          tr: "Aynı haber veya içerik tekrar işlenmemeli; düşük kaynak tüketimiyle self-hosted çalışmalı.",
          en: "Must deduplicate processed items persistently while running lightweight inside Docker.",
        },
      ],
      architecture: [
        {
          layer: "INGEST // FRESHRSS POLLER",
          spec: {
            tr: "Python 3.12 zamanlayıcısı FreshRSS akışlarını periyodik çekip SQLite tablosunda tekilleştirir.",
            en: "Python 3.12 scheduler polls FreshRSS feeds and deduplicates entries in SQLite.",
          },
        },
        {
          layer: "INTELLIGENCE // GEMINI API",
          spec: {
            tr: "İçerikler Gemini API ile özetlenir, skorlanır ve yayına hazır kısa gönderi taslaklarına dönüştürülür.",
            en: "Articles are scored, summarized, and formatted into crisp post drafts using the Gemini API.",
          },
        },
        {
          layer: "REVIEW // TELEGRAM BOT",
          spec: {
            tr: "Taslaklar Telegram üzerinden onay, düzenleme veya reddetme butonlarıyla sunulur ve Docker konteynerinde 7/24 çalışır.",
            en: "Drafts land in Telegram with approve/edit/skip buttons inside a resilient Docker container.",
          },
        },
      ],
      telemetry: [
        { label: { tr: "ÇALIŞMA ORTAMI", en: "RUNTIME" }, value: "Python 3.12" },
        { label: { tr: "VERİTABANI", en: "STORAGE" }, value: "SQLite" },
        { label: { tr: "AI MOTORU", en: "AI ENGINE" }, value: "Gemini API" },
        { label: { tr: "DAĞITIM", en: "DEPLOY" }, value: "Docker" },
      ],
      outcomes: [
        {
          tr: "Günlük içerik tarama ve taslak oluşturma süresi dakikalara indirildi.",
          en: "Reduced daily feed curation and drafting overhead down to a few minutes.",
        },
        {
          tr: "İnsan onaylı Telegram akışıyla kalite kontrol korunarak süreklilik sağlandı.",
          en: "Preserved editorial quality through fast Telegram human-in-the-loop reviews.",
        },
      ],
    },
  },
  {
    slug: "harp-home-lab",
    serialCode: "MOD-02",
    name: "Harp Home Lab & Self-Hosted Altyapı",
    featured: true,
    category: "ESP32/IoT",
    status: "PROD",
    year: 2026,
    impactScore: 95,
    summary: {
      tr: "Kendi ağında çalışan; reklam engelleme, VPN, konteyner orkestrasyonu ve gizlilik odaklı tam kapsamlı ev sunucusu mimarisi.",
      en: "Self-hosted home server architecture delivering network-wide ad blocking, VPN mesh access, container orchestration, and privacy services.",
    },
    headlineMetric: {
      label: { tr: "ANA DÜĞÜM", en: "HOST NODE" },
      value: "Pi 5 · ARM64",
    },
    stack: [
      "Raspberry Pi",
      "Linux (Arch / Ubuntu)",
      "Docker",
      "Dokploy",
      "WireGuard",
      "Tailscale",
      "Pi-hole",
      "CrowdSec",
      "Tor Relay",
    ],
    caseStudy: {
      problem: {
        tr: "Üçüncü parti bulut servislerine bağımlılığı azaltmak, ev ağında gizlilik/güvenlik katmanı kurmak ve kişisel uygulamaları düşük güç tüketimiyle barındırmak gerekiyordu.",
        en: "Needed to reduce cloud lock-in, harden home network privacy, and host personal production apps with minimal power draw.",
      },
      constraints: [
        {
          tr: "Tüm servisler ARM64 üzerinde izole konteynerlerde ve düşük güç bütçesiyle çalışmalı.",
          en: "All services must run as isolated ARM64 containers within a low power envelope.",
        },
        {
          tr: "Uzaktan yönetim şifreli VPN tünelleri ve saldırı engelleme kurallarıyla korunmalı.",
          en: "Remote access must be gated behind encrypted VPN tunnels and active intrusion prevention.",
        },
      ],
      architecture: [
        {
          layer: "HOST // RASPBERRY PI 5 + UBUNTU ARM64",
          spec: {
            tr: "7/24 çalışan ARM64 Linux düğümü üzerinde Docker motoru ve Dokploy PaaS orkestrasyon katmanı.",
            en: "Always-on ARM64 Linux node running Docker engine orchestrated via Dokploy PaaS.",
          },
        },
        {
          layer: "NETWORK // PI-HOLE + WIREGUARD + TAILSCALE",
          spec: {
            tr: "DNS seviyesinde reklam/izleyici engelleme (Pi-hole), çekirdek seviyesinde WireGuard VPN ve sıfır yapılandırmalı Tailscale ağı.",
            en: "DNS-level filtering via Pi-hole paired with WireGuard kernel VPN and Tailscale mesh access.",
          },
        },
        {
          layer: "SECURITY // CROWDSEC + TOR RELAY",
          spec: {
            tr: "Otomatik IP itibar/saldırı engelleme için CrowdSec ve açık internete katkı sağlayan gizlilik odaklı Tor Relay.",
            en: "Automated threat mitigation with CrowdSec alongside a privacy-focused Tor Relay.",
          },
        },
      ],
      telemetry: [
        { label: { tr: "DONANIM", en: "HARDWARE" }, value: "RPi 5" },
        { label: { tr: "İŞLETİM SİSTEMİ", en: "OS" }, value: "Ubuntu ARM64" },
        { label: { tr: "ORKESTRASYON", en: "PAAS" }, value: "Dokploy" },
        { label: { tr: "AĞ GÜVENLİĞİ", en: "VPN" }, value: "WG + TS" },
      ],
      outcomes: [
        {
          tr: "Tüm kişisel projeler, DNS filtreleme ve VPN hizmetleri tek yerel düğümde birleştirildi.",
          en: "Consolidated personal web apps, DNS filtering, and encrypted VPN routing onto one local node.",
        },
        {
          tr: "Dokploy sayesinde Git üzerinden hızlı ve tekrarlanabilir self-hosted dağıtım hattı kuruldu.",
          en: "Enabled repeatable Git-driven self-hosted deployments with Dokploy.",
        },
      ],
    },
  },
  {
    slug: "ilkayaltinisik-com",
    serialCode: "MOD-03",
    name: "ilkayaltinisik.com",
    featured: true,
    category: "Web",
    status: "PROD",
    year: 2026,
    impactScore: 96,
    summary: {
      tr: "Kendi Raspberry Pi 5 sunucusu üzerinde self-hosted olarak barındırılan, modern ve ölçeklenebilir kişisel portfolyo platformu.",
      en: "Modern, scalable personal portfolio platform self-hosted on a private Raspberry Pi 5 server via Dokploy.",
    },
    headlineMetric: {
      label: { tr: "BARINDIRMA", en: "HOSTING" },
      value: "SELF-HOSTED",
    },
    stack: [
      "Next.js",
      "TypeScript",
      "React",
      "Tailwind CSS",
      "Prisma",
      "SQLite",
      "Dokploy",
      "Docker",
    ],
    liveUrl: "https://ilkayaltinisik.com",
    repoUrl: "https://github.com/ilkay-alti",
    caseStudy: {
      problem: {
        tr: "Projeleri, teknik yığını ve freelance hizmet paketlerini kod derlemeden yönetebileceğim; hem insanlara hem AI ajanlarına (/llms.txt) açık özgün bir portfolyo gerekiyordu.",
        en: "Needed an authentic portfolio with live admin CRUD over projects, stack, and services—legible to both visitors and AI agents (/llms.txt).",
      },
      constraints: [
        {
          tr: "Tüm içerik SSR HTML olarak sunulmalı ve GitHub OAuth ile korunan admin panelinden güncellenmeli.",
          en: "All content must be SSR HTML and managed through a GitHub OAuth-locked admin console.",
        },
      ],
      architecture: [
        {
          layer: "APP // NEXT.JS + PRISMA + SQLITE",
          spec: {
            tr: "Next.js App Router, TypeScript, Tailwind CSS ve ilişkisel Prisma SQLite veri katmanı ile sıfır dış bağımlı mimari.",
            en: "Next.js App Router, TypeScript, Tailwind CSS, and relational Prisma SQLite storage.",
          },
        },
        {
          layer: "OPS // DOCKER + DOKPLOY",
          spec: {
            tr: "Raspberry Pi 5 üzerinde Docker konteyneri olarak Dokploy üzerinden otomatik yayınlama ve sağlık kontrolü.",
            en: "Deployed as a Docker container on Raspberry Pi 5 orchestrated by Dokploy.",
          },
        },
      ],
      telemetry: [
        { label: { tr: "STACK", en: "STACK" }, value: "Next.js + TS" },
        { label: { tr: "VERİTABANI", en: "DB" }, value: "Prisma/SQLite" },
        { label: { tr: "SUNUCU", en: "SERVER" }, value: "RPi 5" },
        { label: { tr: "TEST KAPSAMA", en: "COVERAGE" }, value: "90%+" },
      ],
      outcomes: [
        {
          tr: "Tam otomatik test, secret-guard ve Husky kapılarıyla güvenli üretim platformu yayına alındı.",
          en: "Shipped a fully tested self-hosted platform guarded by secret checks, Vitest, and Playwright E2E.",
        },
      ],
    },
  },
  {
    slug: "algo-crypto-signal-bots",
    serialCode: "MOD-04",
    name: "Algoritmik Kripto & Sinyal Botları",
    featured: false,
    category: "AI",
    status: "PROD",
    year: 2026,
    impactScore: 88,
    summary: {
      tr: "Kripto piyasaları için teknik indikatörler ve hareketli ortalama kesişimleriyle çalışan otomatik strateji ve sinyal test araçları.",
      en: "Automated crypto strategy and signal backtesting bots powered by technical indicators and moving average crossovers.",
    },
    headlineMetric: {
      label: { tr: "STRATEJİ", en: "STRATEGY" },
      value: "SUPERTREND/ATR",
    },
    stack: ["Python", "Node.js", "CCXT", "Supertrend / ATR"],
    caseStudy: {
      problem: {
        tr: "Duygusal kararları ve manuel grafik takibini ortadan kaldırıp indikatör bazlı al-sat sinyallerini tutarlı şekilde test etmek gerekiyordu.",
        en: "Needed to eliminate manual chart watching and emotion by systematically testing indicator-based trading signals.",
      },
      constraints: [
        {
          tr: "Birden fazla borsaya tek soyutlama katmanıyla (CCXT) bağlanabilmeli.",
          en: "Must interface with multiple exchanges uniformly through CCXT.",
        },
      ],
      architecture: [
        {
          layer: "DATA // CCXT CONNECTOR",
          spec: {
            tr: "OHLCV mum verilerini Python/Node.js servisleriyle toplayıp normalize eden borsa adaptörü.",
            en: "Exchange adapter collecting and normalizing OHLCV candle streams via CCXT.",
          },
        },
        {
          layer: "SIGNAL // SUPERTREND & ATR",
          spec: {
            tr: "Supertrend, ATR volatilite filtresi ve hareketli ortalama kesişimleriyle deterministik sinyal üretimi.",
            en: "Deterministic signal generation combining Supertrend, ATR volatility filters, and MA crossovers.",
          },
        },
      ],
      telemetry: [
        { label: { tr: "MOTOR", en: "RUNTIME" }, value: "Python/Node" },
        { label: { tr: "BORSA KATMANI", en: "EXCHANGE" }, value: "CCXT" },
      ],
      outcomes: [
        {
          tr: "Çoklu paritede tekrarlanabilir strateji doğrulama ve anlık sinyal takibi elde edildi.",
          en: "Achieved repeatable multi-pair strategy validation and real-time signal alerting.",
        },
      ],
    },
  },
  {
    slug: "functional-3d-prototyping",
    serialCode: "MOD-05",
    name: "Fonksiyonel 3D Prototipleme & Aksesuarlar",
    featured: false,
    category: "3D",
    status: "PROD",
    year: 2026,
    impactScore: 84,
    summary: {
      tr: "Variable Layer Height optimizasyonu ile üretilen, günlük kullanıma ve özel donanımlara yönelik fonksiyonel 3D tasarımlar.",
      en: "Functional 3D printed parts and custom hardware accessories produced with Variable Layer Height optimization.",
    },
    headlineMetric: {
      label: { tr: "ÜRETİM HATTI", en: "PRINTER" },
      value: "P1S · AMS",
    },
    stack: ["Bambu Studio / OrcaSlicer", "Bambu Lab P1S / AMS"],
    caseStudy: {
      problem: {
        tr: "Ev sunucusu, masa düzeni ve özel elektronik projeler için hazır bulunmayan mekanik parçalara hızlı ve dayanıklı çözümler gerekiyordu.",
        en: "Needed rapid, durable mechanical enclosures and accessories unavailable off the shelf for home lab and daily setups.",
      },
      constraints: [
        {
          tr: "Yüzey kalitesi ve mekanik mukavemet, baskı süresini uzatmadan dengelenmeli.",
          en: "Balance surface finish and structural strength without excessive print duration.",
        },
      ],
      architecture: [
        {
          layer: "SLICING // VARIABLE LAYER HEIGHT",
          spec: {
            tr: "Bambu Studio ve OrcaSlicer üzerinde Variable Layer Height profilleri ve çoklu filament (AMS) yönetimi.",
            en: "Variable Layer Height profiles and multi-filament AMS workflows in Bambu Studio / OrcaSlicer.",
          },
        },
        {
          layer: "HARDWARE // BAMBU LAB P1S",
          spec: {
            tr: "Yüksek hızlı kapalı kasa CoreXY baskı ile toleransı sıkı, üretime hazır fonksiyonel parçalar.",
            en: "High-speed enclosed CoreXY manufacturing producing tight-tolerance functional parts.",
          },
        },
      ],
      telemetry: [
        { label: { tr: "YAZICI", en: "PRINTER" }, value: "Bambu P1S" },
        { label: { tr: "SLICER", en: "SLICER" }, value: "OrcaSlicer" },
      ],
      outcomes: [
        {
          tr: "Home lab montaj parçaları ve günlük aksesuarlarda fikirden fiziksel ürüne aynı gün geçiş sağlandı.",
          en: "Enabled same-day turnaround from CAD concept to physical functional parts.",
        },
      ],
    },
  },
];

export function getProjectBySlug(slug: string): PortfolioProject | undefined {
  return PORTFOLIO_PROJECTS.find((p) => p.slug === slug);
}

export function getFeaturedProjects(): PortfolioProject[] {
  return PORTFOLIO_PROJECTS.filter((p) => p.featured);
}

export function localize(text: LocalizedText, locale: Locale): string {
  return text[locale];
}
