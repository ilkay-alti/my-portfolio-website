#!/usr/bin/env node
/**
 * Idempotent Prisma SQLite seed for ILKAY.DEV (İlkay Altınışık).
 * Seeds 16 Patch Bay tags + 7 project-specific tags, 5 projects, 3 service packages, and profile settings.
 */
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const INITIAL_TAGS = [
  // 01 // Frontend & 3D Prototyping (Patch Bay visible)
  { name: "Next.js", code: "J-01", group: "frontend3d", spec: "App Router · SSR/RSC", showInPatchBay: true, sortOrder: 1 },
  { name: "TypeScript", code: "J-02", group: "frontend3d", spec: "Strict · End-to-End", showInPatchBay: true, sortOrder: 2 },
  { name: "React", code: "J-03", group: "frontend3d", spec: "Hooks · UI Systems", showInPatchBay: true, sortOrder: 3 },
  { name: "Tailwind CSS", code: "J-04", group: "frontend3d", spec: "Tokenized Styling", showInPatchBay: true, sortOrder: 4 },
  { name: "Bambu Studio / OrcaSlicer", code: "J-05", group: "frontend3d", spec: "P1S · AMS · VLH", showInPatchBay: true, sortOrder: 5 },

  // 02 // Backend, Data & AI (Patch Bay visible)
  { name: "Python", code: "J-06", group: "backendAi", spec: "3.12 · Automation · Bots", showInPatchBay: true, sortOrder: 6 },
  { name: "Node.js", code: "J-07", group: "backendAi", spec: "APIs · Event Streams", showInPatchBay: true, sortOrder: 7 },
  { name: "Prisma", code: "J-08", group: "backendAi", spec: "Type-Safe ORM", showInPatchBay: true, sortOrder: 8 },
  { name: "SQLite", code: "J-09", group: "backendAi", spec: "Embedded · Zero-Ops", showInPatchBay: true, sortOrder: 9 },
  { name: "Gemini API", code: "J-10", group: "backendAi", spec: "LLM Analysis · Drafts", showInPatchBay: true, sortOrder: 10 },

  // 03 // Hardware, Linux & Net (Patch Bay visible)
  { name: "Raspberry Pi", code: "J-11", group: "embeddedIot", spec: "Pi 5 · ARM64 Home Lab", showInPatchBay: true, sortOrder: 11 },
  { name: "Linux (Arch / Ubuntu)", code: "J-12", group: "embeddedIot", spec: "Systemd · Hardening", showInPatchBay: true, sortOrder: 12 },
  { name: "WireGuard", code: "J-13", group: "embeddedIot", spec: "Encrypted Kernel VPN", showInPatchBay: true, sortOrder: 13 },
  { name: "Tailscale", code: "J-14", group: "embeddedIot", spec: "Zero-Config Mesh VPN", showInPatchBay: true, sortOrder: 14 },

  // 04 // Self-Hosted & DevOps (Patch Bay visible)
  { name: "Docker", code: "J-15", group: "infraOps", spec: "Containers · Compose", showInPatchBay: true, sortOrder: 15 },
  { name: "Dokploy", code: "J-16", group: "infraOps", spec: "Self-Hosted PaaS", showInPatchBay: true, sortOrder: 16 },

  // Extra project-specific tags (hidden from main 16-jack Patch Bay)
  { name: "Telegram Bot", code: "X-01", group: "backendAi", spec: "Review Workflow", showInPatchBay: false, sortOrder: 101 },
  { name: "Pi-hole", code: "X-02", group: "embeddedIot", spec: "DNS Filtering", showInPatchBay: false, sortOrder: 102 },
  { name: "CrowdSec", code: "X-03", group: "infraOps", spec: "IPS & Threat Defense", showInPatchBay: false, sortOrder: 103 },
  { name: "Tor Relay", code: "X-04", group: "embeddedIot", spec: "Privacy Relay", showInPatchBay: false, sortOrder: 104 },
  { name: "CCXT", code: "X-05", group: "backendAi", spec: "Crypto Exchange API", showInPatchBay: false, sortOrder: 105 },
  { name: "Supertrend / ATR", code: "X-06", group: "backendAi", spec: "Trend & Volatility", showInPatchBay: false, sortOrder: 106 },
  { name: "Bambu Lab P1S / AMS", code: "X-07", group: "frontend3d", spec: "CoreXY Multi-Color", showInPatchBay: false, sortOrder: 107 },
];

const INITIAL_PROJECTS = [
  {
    slug: "freshrss-tweet-bot",
    serialCode: "MOD-01",
    name: "FreshRssTweetBot",
    featured: true,
    published: true,
    sortOrder: 1,
    category: "AI",
    status: "PROD",
    year: 2026,
    impactScore: 98,
    stars: 0,
    repoUrl: "https://github.com/ilkay-alti",
    summaryTr:
      "FreshRSS akışlarını yapay zeka ile analiz edip Telegram üzerinden yarı-otomatik X (Twitter) gönderi taslakları üreten Dockerize otomasyon botu.",
    summaryEn:
      "Dockerized automation bot analyzing FreshRSS feeds with AI to generate semi-automated X (Twitter) post drafts reviewed via Telegram.",
    headlineLabelTr: "OTOMASYON AKIŞI",
    headlineLabelEn: "PIPELINE",
    headlineValue: "RSS → AI → TG",
    stack: ["Python", "Docker", "Gemini API", "SQLite", "Telegram Bot"],
    caseStudy: {
      problem: {
        tr: "Çok sayıda teknik RSS kaynağını manuel taramak, filtrelemek ve tutarlı X (Twitter) paylaşımlarına dönüştürmek ciddi zaman kaybına yol açıyordu.",
        en: "Manually curating dozens of technical RSS feeds and turning them into crisp X (Twitter) posts consumed too much daily focus.",
      },
      constraints: [
        { tr: "Yayınlama kararı insan onayından (Telegram) geçerek yarı-otomatik kalmalı.", en: "Publishing must stay human-in-the-loop via Telegram approval actions." },
        { tr: "Aynı haber tekrar işlenmemeli; düşük kaynak tüketimiyle self-hosted çalışmalı.", en: "Must deduplicate processed items persistently while running lightweight inside Docker." },
      ],
      architecture: [
        { layer: "INGEST // FRESHRSS POLLER", spec: { tr: "Python 3.12 zamanlayıcısı FreshRSS akışlarını periyodik çekip SQLite tablosunda tekilleştirir.", en: "Python 3.12 scheduler polls FreshRSS feeds and deduplicates entries in SQLite." } },
        { layer: "INTELLIGENCE // GEMINI API", spec: { tr: "İçerikler Gemini API ile özetlenir, skorlanır ve yayına hazır kısa gönderi taslaklarına dönüştürülür.", en: "Articles are scored, summarized, and formatted into crisp post drafts using the Gemini API." } },
        { layer: "REVIEW // TELEGRAM BOT", spec: { tr: "Taslaklar Telegram üzerinden onay, düzenleme veya reddetme butonlarıyla sunulur ve Docker konteynerinde 7/24 çalışır.", en: "Drafts land in Telegram with approve/edit/skip buttons inside a resilient Docker container." } },
      ],
      telemetry: [
        { label: { tr: "ÇALIŞMA ORTAMI", en: "RUNTIME" }, value: "Python 3.12" },
        { label: { tr: "VERİTABANI", en: "STORAGE" }, value: "SQLite" },
        { label: { tr: "AI MOTORU", en: "AI ENGINE" }, value: "Gemini API" },
        { label: { tr: "DAĞITIM", en: "DEPLOY" }, value: "Docker" },
      ],
      outcomes: [
        { tr: "Günlük içerik tarama ve taslak oluşturma süresi dakikalara indirildi.", en: "Reduced daily feed curation and drafting overhead down to a few minutes." },
        { tr: "İnsan onaylı Telegram akışıyla kalite kontrol korunarak süreklilik sağlandı.", en: "Preserved editorial quality through fast Telegram human-in-the-loop reviews." },
      ],
    },
  },
  {
    slug: "harp-home-lab",
    serialCode: "MOD-02",
    name: "Harp Home Lab & Self-Hosted Altyapı",
    featured: true,
    published: true,
    sortOrder: 2,
    category: "ESP32/IoT",
    status: "PROD",
    year: 2026,
    impactScore: 95,
    stars: 0,
    summaryTr:
      "Kendi ağında çalışan; reklam engelleme, VPN, konteyner orkestrasyonu ve gizlilik odaklı tam kapsamlı ev sunucusu mimarisi.",
    summaryEn:
      "Self-hosted home server architecture delivering network-wide ad blocking, VPN mesh access, container orchestration, and privacy services.",
    headlineLabelTr: "ANA DÜĞÜM",
    headlineLabelEn: "HOST NODE",
    headlineValue: "Pi 5 · ARM64",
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
        { tr: "Tüm servisler ARM64 üzerinde izole konteynerlerde ve düşük güç bütçesiyle çalışmalı.", en: "All services must run as isolated ARM64 containers within a low power envelope." },
        { tr: "Uzaktan yönetim şifreli VPN tünelleri ve saldırı engelleme kurallarıyla korunmalı.", en: "Remote access must be gated behind encrypted VPN tunnels and active intrusion prevention." },
      ],
      architecture: [
        { layer: "HOST // RASPBERRY PI 5 + UBUNTU ARM64", spec: { tr: "7/24 çalışan ARM64 Linux düğümü üzerinde Docker motoru ve Dokploy PaaS orkestrasyon katmanı.", en: "Always-on ARM64 Linux node running Docker engine orchestrated via Dokploy PaaS." } },
        { layer: "NETWORK // PI-HOLE + WIREGUARD + TAILSCALE", spec: { tr: "DNS seviyesinde reklam/izleyici engelleme (Pi-hole), çekirdek seviyesinde WireGuard VPN ve sıfır yapılandırmalı Tailscale ağı.", en: "DNS-level filtering via Pi-hole paired with WireGuard kernel VPN and Tailscale mesh access." } },
        { layer: "SECURITY // CROWDSEC + TOR RELAY", spec: { tr: "Otomatik IP itibar/saldırı engelleme için CrowdSec ve açık internete katkı sağlayan gizlilik odaklı Tor Relay.", en: "Automated threat mitigation with CrowdSec alongside a privacy-focused Tor Relay." } },
      ],
      telemetry: [
        { label: { tr: "DONANIM", en: "HARDWARE" }, value: "RPi 5" },
        { label: { tr: "İŞLETİM SİSTEMİ", en: "OS" }, value: "Ubuntu ARM64" },
        { label: { tr: "ORKESTRASYON", en: "PAAS" }, value: "Dokploy" },
        { label: { tr: "AĞ GÜVENLİĞİ", en: "VPN" }, value: "WG + TS" },
      ],
      outcomes: [
        { tr: "Tüm kişisel projeler, DNS filtreleme ve VPN hizmetleri tek yerel düğümde birleştirildi.", en: "Consolidated personal web apps, DNS filtering, and encrypted VPN routing onto one local node." },
        { tr: "Dokploy sayesinde Git üzerinden hızlı ve tekrarlanabilir self-hosted dağıtım hattı kuruldu.", en: "Enabled repeatable Git-driven self-hosted deployments with Dokploy." },
      ],
    },
  },
  {
    slug: "ilkayaltinisik-com",
    serialCode: "MOD-03",
    name: "ilkayaltinisik.com",
    featured: true,
    published: true,
    sortOrder: 3,
    category: "Web",
    status: "PROD",
    year: 2026,
    impactScore: 96,
    stars: 0,
    liveUrl: "https://ilkayaltinisik.com",
    repoUrl: "https://github.com/ilkay-alti",
    summaryTr:
      "Kendi Raspberry Pi 5 sunucusu üzerinde self-hosted olarak barındırılan, modern ve ölçeklenebilir kişisel portfolyo platformu.",
    summaryEn:
      "Modern, scalable personal portfolio platform self-hosted on a private Raspberry Pi 5 server via Dokploy.",
    headlineLabelTr: "BARINDIRMA",
    headlineLabelEn: "HOSTING",
    headlineValue: "SELF-HOSTED",
    stack: ["Next.js", "TypeScript", "React", "Tailwind CSS", "Prisma", "SQLite", "Dokploy", "Docker"],
    caseStudy: {
      problem: {
        tr: "Projeleri, teknik yığını ve freelance hizmet paketlerini kod derlemeden yönetebileceğim; hem insanlara hem AI ajanlarına (/llms.txt) açık özgün bir portfolyo gerekiyordu.",
        en: "Needed an authentic portfolio with live admin CRUD over projects, stack, and services—legible to both visitors and AI agents (/llms.txt).",
      },
      constraints: [
        { tr: "Tüm içerik SSR HTML olarak sunulmalı ve GitHub OAuth ile korunan admin panelinden güncellenmeli.", en: "All content must be SSR HTML and managed through a GitHub OAuth-locked admin console." },
      ],
      architecture: [
        { layer: "APP // NEXT.JS + PRISMA + SQLITE", spec: { tr: "Next.js App Router, TypeScript, Tailwind CSS ve ilişkisel Prisma SQLite veri katmanı ile sıfır dış bağımlı mimari.", en: "Next.js App Router, TypeScript, Tailwind CSS, and relational Prisma SQLite storage." } },
        { layer: "OPS // DOCKER + DOKPLOY", spec: { tr: "Raspberry Pi 5 üzerinde Docker konteyneri olarak Dokploy üzerinden otomatik yayınlama ve sağlık kontrolü.", en: "Deployed as a Docker container on Raspberry Pi 5 orchestrated by Dokploy." } },
      ],
      telemetry: [
        { label: { tr: "STACK", en: "STACK" }, value: "Next.js + TS" },
        { label: { tr: "VERİTABANI", en: "DB" }, value: "Prisma/SQLite" },
        { label: { tr: "SUNUCU", en: "SERVER" }, value: "RPi 5" },
        { label: { tr: "TEST KAPSAMA", en: "COVERAGE" }, value: "90%+" },
      ],
      outcomes: [
        { tr: "Tam otomatik test, secret-guard ve Husky kapılarıyla güvenli üretim platformu yayına alındı.", en: "Shipped a fully tested self-hosted platform guarded by secret checks, Vitest, and Playwright E2E." },
      ],
    },
  },
  {
    slug: "algo-crypto-signal-bots",
    serialCode: "MOD-04",
    name: "Algoritmik Kripto & Sinyal Botları",
    featured: false,
    published: true,
    sortOrder: 4,
    category: "AI",
    status: "PROD",
    year: 2026,
    impactScore: 88,
    stars: 0,
    summaryTr:
      "Kripto piyasaları için teknik indikatörler ve hareketli ortalama kesişimleriyle çalışan otomatik strateji ve sinyal test araçları.",
    summaryEn:
      "Automated crypto strategy and signal backtesting bots powered by technical indicators and moving average crossovers.",
    headlineLabelTr: "STRATEJİ",
    headlineLabelEn: "STRATEGY",
    headlineValue: "SUPERTREND/ATR",
    stack: ["Python", "Node.js", "CCXT", "Supertrend / ATR"],
    caseStudy: {
      problem: {
        tr: "Duygusal kararları ve manuel grafik takibini ortadan kaldırıp indikatör bazlı al-sat sinyallerini tutarlı şekilde test etmek gerekiyordu.",
        en: "Needed to eliminate manual chart watching and emotion by systematically testing indicator-based trading signals.",
      },
      constraints: [
        { tr: "Birden fazla borsaya tek soyutlama katmanıyla (CCXT) bağlanabilmeli.", en: "Must interface with multiple exchanges uniformly through CCXT." },
      ],
      architecture: [
        { layer: "DATA // CCXT CONNECTOR", spec: { tr: "OHLCV mum verilerini Python/Node.js servisleriyle toplayıp normalize eden borsa adaptörü.", en: "Exchange adapter collecting and normalizing OHLCV candle streams via CCXT." } },
        { layer: "SIGNAL // SUPERTREND & ATR", spec: { tr: "Supertrend, ATR volatilite filtresi ve hareketli ortalama kesişimleriyle deterministik sinyal üretimi.", en: "Deterministic signal generation combining Supertrend, ATR volatility filters, and MA crossovers." } },
      ],
      telemetry: [
        { label: { tr: "MOTOR", en: "RUNTIME" }, value: "Python/Node" },
        { label: { tr: "BORSA KATMANI", en: "EXCHANGE" }, value: "CCXT" },
      ],
      outcomes: [
        { tr: "Çoklu paritede tekrarlanabilir strateji doğrulama ve anlık sinyal takibi elde edildi.", en: "Achieved repeatable multi-pair strategy validation and real-time signal alerting." },
      ],
    },
  },
  {
    slug: "functional-3d-prototyping",
    serialCode: "MOD-05",
    name: "Fonksiyonel 3D Prototipleme & Aksesuarlar",
    featured: false,
    published: true,
    sortOrder: 5,
    category: "3D",
    status: "PROD",
    year: 2026,
    impactScore: 84,
    stars: 0,
    summaryTr:
      "Variable Layer Height optimizasyonu ile üretilen, günlük kullanıma ve özel donanımlara yönelik fonksiyonel 3D tasarımlar.",
    summaryEn:
      "Functional 3D printed parts and custom hardware accessories produced with Variable Layer Height optimization.",
    headlineLabelTr: "ÜRETİM HATTI",
    headlineLabelEn: "PRINTER",
    headlineValue: "P1S · AMS",
    stack: ["Bambu Studio / OrcaSlicer", "Bambu Lab P1S / AMS"],
    caseStudy: {
      problem: {
        tr: "Ev sunucusu, masa düzeni ve özel elektronik projeler için hazır bulunmayan mekanik parçalara hızlı ve dayanıklı çözümler gerekiyordu.",
        en: "Needed rapid, durable mechanical enclosures and accessories unavailable off the shelf for home lab and daily setups.",
      },
      constraints: [
        { tr: "Yüzey kalitesi ve mekanik mukavemet, baskı süresini uzatmadan dengelenmeli.", en: "Balance surface finish and structural strength without excessive print duration." },
      ],
      architecture: [
        { layer: "SLICING // VARIABLE LAYER HEIGHT", spec: { tr: "Bambu Studio ve OrcaSlicer üzerinde Variable Layer Height profilleri ve çoklu filament (AMS) yönetimi.", en: "Variable Layer Height profiles and multi-filament AMS workflows in Bambu Studio / OrcaSlicer." } },
        { layer: "HARDWARE // BAMBU LAB P1S", spec: { tr: "Yüksek hızlı kapalı kasa CoreXY baskı ile toleransı sıkı, üretime hazır fonksiyonel parçalar.", en: "High-speed enclosed CoreXY manufacturing producing tight-tolerance functional parts." } },
      ],
      telemetry: [
        { label: { tr: "YAZICI", en: "PRINTER" }, value: "Bambu P1S" },
        { label: { tr: "SLICER", en: "SLICER" }, value: "OrcaSlicer" },
      ],
      outcomes: [
        { tr: "Home lab montaj parçaları ve günlük aksesuarlarda fikirden fiziksel ürüne aynı gün geçiş sağlandı.", en: "Enabled same-day turnaround from CAD concept to physical functional parts." },
      ],
    },
  },
];

const INITIAL_SERVICES = [
  {
    slug: "pkg-web-mvp",
    code: "PKG.01",
    nameTr: "Web & MVP Sprint",
    nameEn: "Web & MVP Sprint",
    taglineTr:
      "Next.js, TypeScript ve veritabanı altyapısıyla hızlı, ölçeklenebilir web uygulaması veya portfolyo/kurumsal ürün geliştirme.",
    taglineEn:
      "Fast, scalable web apps, portfolios, and business products built on Next.js, TypeScript, and modern databases.",
    priceGuideTr: "Sabit Kapsam · $1.5K+",
    priceGuideEn: "Fixed Scope · $1.5K+",
    turnaroundTr: "2 – 3 HAFTA",
    turnaroundEn: "2 – 3 WEEKS",
    highlighted: false,
    sortOrder: 1,
    deliverables: [
      { tr: "SSR Next.js App Router + TypeScript & Tailwind CSS arayüzü", en: "SSR Next.js App Router + TypeScript & Tailwind CSS frontend" },
      { tr: "Prisma + SQLite/PostgreSQL şema, API uçları ve yönetim paneli", en: "Prisma + SQLite/PostgreSQL schema, API routes, and admin console" },
      { tr: "CI/CD, teknik SEO, llms.txt ve canlı yayına alma (Dokploy/Docker)", en: "CI/CD, technical SEO, llms.txt, and live deployment (Dokploy/Docker)" },
    ],
  },
  {
    slug: "pkg-ai-automation",
    code: "PKG.02",
    nameTr: "AI & Otomasyon Sistemleri",
    nameEn: "AI & Automation Systems",
    taglineTr:
      "LLM entegrasyonlu Telegram/Discord botları, RSS/veri akışı otomasyonları ve özel iş akışı (workflow) kurulumları.",
    taglineEn:
      "LLM-powered Telegram/Discord bots, RSS/data stream automation, and custom production workflow pipelines.",
    priceGuideTr: "Milestone Bazlı · $2.5K+",
    priceGuideEn: "Milestone-Based · $2.5K+",
    turnaroundTr: "3 – 4 HAFTA",
    turnaroundEn: "3 – 4 WEEKS",
    highlighted: true,
    sortOrder: 2,
    deliverables: [
      { tr: "Gemini API / LLM tabanlı içerik analizi ve özetleme hattı", en: "Gemini API / LLM content analysis and synthesis pipeline" },
      { tr: "Telegram/Discord onay mekanizmalı yarı-otomatik veya tam otomatik bot", en: "Semi- or fully automated Telegram/Discord approval bot flows" },
      { tr: "Dockerize kurulum, SQLite kayıt takibi ve hata izleme dokümantasyonu", en: "Dockerized deployment, SQLite state tracking, and error monitoring docs" },
    ],
  },
  {
    slug: "pkg-selfhost-3d",
    code: "PKG.03",
    nameTr: "Self-Hosted Altyapı & 3D Prototipleme",
    nameEn: "Self-Hosted Infra & 3D Prototyping",
    taglineTr:
      "Docker/Dokploy tabanlı özel sunucu mimarisi, güvenli ağ (VPN/Pi-hole) kurulumu veya fonksiyonel 3D baskı prototip üretimi.",
    taglineEn:
      "Docker/Dokploy private server setup, secure networking (VPN/Pi-hole), or functional 3D printed prototyping.",
    priceGuideTr: "Özel Kapsam · $1K+",
    priceGuideEn: "Custom Scope · $1K+",
    turnaroundTr: "1 – 2 HAFTA",
    turnaroundEn: "1 – 2 WEEKS",
    highlighted: false,
    sortOrder: 3,
    deliverables: [
      { tr: "Raspberry Pi / Linux VPS üzerinde Dokploy + Docker konteyner kurulumu", en: "Dokploy + Docker container stack on Raspberry Pi or Linux VPS" },
      { tr: "WireGuard / Tailscale VPN, Pi-hole DNS ve CrowdSec güvenlik sıkılaştırma", en: "WireGuard / Tailscale VPN, Pi-hole DNS, and CrowdSec hardening" },
      { tr: "Bambu Lab P1S / OrcaSlicer ile optimize edilmiş fonksiyonel 3D baskı parçaları", en: "Optimized functional 3D printed parts via Bambu Lab P1S / OrcaSlicer" },
    ],
  },
];

async function main() {
  if (process.argv.includes("--if-empty")) {
    const [pCount, sCount] = await Promise.all([
      prisma.project.count(),
      prisma.siteSetting.count(),
    ]);
    if (pCount > 0 || sCount > 0) {
      console.log("Seed skipped (database already initialized).");
      return;
    }
  }

  const tagMap = new Map();

  for (const tag of INITIAL_TAGS) {
    const saved = await prisma.techTag.upsert({
      where: { name: tag.name },
      update: {},
      create: tag,
    });
    tagMap.set(saved.name, saved.id);
  }

  for (const proj of INITIAL_PROJECTS) {
    const existing = await prisma.project.findUnique({ where: { slug: proj.slug } });
    if (existing) continue;

    const { stack, caseStudy, ...fields } = proj;
    await prisma.project.create({
      data: {
        ...fields,
        caseStudyJson: JSON.stringify(caseStudy),
        tags: {
          create: stack
            .map((name) => tagMap.get(name))
            .filter(Boolean)
            .map((tagId) => ({ tagId })),
        },
      },
    });
  }

  for (const svc of INITIAL_SERVICES) {
    const { deliverables, ...fields } = svc;
    await prisma.servicePackage.upsert({
      where: { slug: svc.slug },
      update: {},
      create: {
        ...fields,
        deliverablesJson: JSON.stringify(deliverables),
      },
    });
  }

  await prisma.siteSetting.upsert({
    where: { key: "profile" },
    update: {},
    create: {
      key: "profile",
      valueJson: JSON.stringify({
        fullName: "İlkay Altınışık",
        monogram: "İA",
        githubUsername: "ilkay-alti",
        roleTr: "Full-Stack · AI · Sistem & 3D Geliştirici",
        roleEn: "Full-Stack · AI · Systems & 3D Engineer",
        taglineTr:
          "Modern web uygulamaları, yapay zeka destekli otomasyon botları ve self-hosted sunucu mimarileri geliştiriyorum. Yazılımı donanım ve 3D üretim süreçleriyle birleştirerek uçtan uca çalışan, ölçeklenebilir sistemler kuruyorum.",
        taglineEn:
          "Building modern web applications, AI-powered automation bots, and self-hosted server architectures. Combining software with hardware and 3D manufacturing to ship end-to-end scalable systems.",
        locationTr: "Ankara, TR · Remote",
        locationEn: "Ankara, TR · Remote",
        availabilityTr: "MÜSAİT / PROJELERE AÇIK",
        availabilityEn: "AVAILABLE / OPEN FOR PROJECTS",
        email: "ilkayalti@hotmail.com",
        githubUrl: "https://github.com/ilkay-alti",
        linkedinUrl: "https://www.linkedin.com/in/ilkay-alti/",
        xUrl: "https://x.com/ilkay_alti",
        defaultEdition: "newyear-2027",
        resumeUrl: "",
      }),
    },
  });

  const [projCount, tagCount, patchBayCount, svcCount] = await Promise.all([
    prisma.project.count(),
    prisma.techTag.count(),
    prisma.techTag.count({ where: { showInPatchBay: true } }),
    prisma.servicePackage.count(),
  ]);
  console.log(
    `Seed complete: ${projCount} projects, ${tagCount} tech tags (${patchBayCount} in Patch Bay), ${svcCount} service packages.`
  );
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
