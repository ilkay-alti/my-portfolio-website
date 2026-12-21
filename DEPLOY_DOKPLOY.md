# ILKAY.DEV — Dokploy (Raspberry Pi 5 / ARM64) + PostgreSQL Dağıtım Rehberi

Bu proje yerelde **SQLite** (`prisma/schema.prisma`), canlı **Dokploy + Raspberry Pi 5** ortamında ise **PostgreSQL** (`prisma/schema.postgresql.prisma`) kullanacak şekilde çift şemalı olarak yapılandırılmıştır. `Dockerfile` derleme sırasında PostgreSQL şemasını otomatik aktif eder.

---

## 1. PostgreSQL Veritabanını Oluştur (Dokploy)
1. Dokploy panelinde **Projects → Proje Seç → Create Service → Database → PostgreSQL** oluştur.
2. Önerilen değerler:
   - **Database Name:** `ilkaydev`
   - **User:** `ilkay`
   - **Password:** Güçlü rastgele şifre
3. Servisi başlat ve Dokploy'un verdiği **Internal Connection URL** değerini kopyala:
   ```env
   DATABASE_URL="postgresql://ilkay:SIFRE@postgres-servis-adi:5432/ilkaydev?schema=public"
   ```
   *(Harici kendi PostgreSQL sunucunu bağlayacaksan aynı formatta onun adresini yazman yeterli.)*

---

## 2. Dokploy Uygulamasını (Application) Oluştur
1. **Create Service → Application** oluştur ve Git deposunu (`main` dalı) bağla.
2. **Build Type:** `Dockerfile` (`./Dockerfile`)
3. **Container Port:** `3000`
4. **Health Check Path:** `/api/health` (beklenen HTTP `200`, `{ "ok": true, "status": "SYS.OK", "db": "connected" }`)

---

## 3. Environment Variables (Ortam Değişkenleri)
Dokploy **Environment** sekmesine aşağıdaki değişkenleri ekle:

| Değişken | Örnek / Açıklama |
|---|---|
| `DATABASE_URL` | `postgresql://ilkay:SIFRE@host:5432/ilkaydev?schema=public` |
| `NEXT_PUBLIC_SITE_URL` | `https://ilkayaltinisik.com` *(sonda `/` olmasın)* |
| `ADMIN_GITHUB_LOGIN` | `ilkay-alti` |
| `ADMIN_SESSION_SECRET` | 32+ bayt hex (`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`) |
| `GITHUB_CLIENT_ID` | Canlı GitHub OAuth App Client ID |
| `GITHUB_CLIENT_SECRET` | Canlı GitHub OAuth App Client Secret |
| `GITHUB_OAUTH_INCLUDE_PRIVATE` | `false` *(private repoları import etmek istersen `true`)* |
| `CONTACT_WEBHOOK_URL` | *(Opsiyonel)* Discord/Slack/email relay webhook URL |

> **Önemli:** GitHub'da canlı ortam için **yeni bir OAuth App** oluştur (veya callback URL'ini güncelle):
> - **Homepage URL:** `https://ilkayaltinisik.com`
> - **Authorization callback URL:** `https://ilkayaltinisik.com/api/auth/github/callback`

---

## 4. Kalıcı Volume Bağlantıları (Persistent Mounts)
Container yeniden deploy edildiğinde yüklenen görseller, CV PDF ve güncel GitHub telemetri dosyalarının silinmemesi için Dokploy **Advanced → Volumes** bölümüne 2 mount ekle:

| Host / Volume | Container Path | Amaç |
|---|---|---|
| `ilkaydev-uploads` (Volume) | `/app/public/uploads` | Proje kapak görselleri ve CV PDF |
| `ilkaydev-data` (Volume) | `/app/public/data` | `github-telemetry.json` & `matrix-53x7.txt` |

---

## 5. Domain, HTTPS ve 301 Yönlendirme
1. **Domains** sekmesine `ilkayaltinisik.com` ekle ve **HTTPS (Let's Encrypt)** aç.
2. `www.ilkayaltinisik.com` için `301` redirect ile `https://ilkayaltinisik.com` kök domainine yönlendir.

---

## 6. Otomatik Şema & Veri Aktarımı
Konteyner her ayağa kalktığında [scripts/docker-entrypoint.sh](scripts/docker-entrypoint.sh) otomatik olarak:
1. `prisma db push --skip-generate` ile tabloları PostgreSQL'de oluşturur/günceller.
2. `node prisma/seed.mjs --if-empty` ile veritabanı **boşsa** ilk verilerini (`İlkay Altınışık`, 5 proje, 23 etiket, 3 hizmet paketi) yükler. Veritabanı doluysa **hiçbir kayda dokunmaz**.

> **Yerel Verileri Canlıya Taşıma (Opsiyonel):** Yerelde `/admin/settings` → **JSON Yedek İndir** ile yedeğini alıp canlı `https://ilkayaltinisik.com/admin/settings` ekranından tek tıkla geri yükleyebilirsin.

---

## 7. İlk Kurulum Sonrası Kontrol Listesi
- `https://ilkayaltinisik.com/api/health` → `200 SYS.OK`
- `https://ilkayaltinisik.com/robots.txt` ve `/sitemap.xml` → `200`
- `https://ilkayaltinisik.com/admin` → GitHub `@ilkay-alti` ile giriş
- **Admin → Genel Bakış → GitHub Verisini Şimdi Çek** (canlı katkı grafiğini güncelle)
- **Google Search Console** & **Bing Webmaster Tools** → `https://ilkayaltinisik.com/sitemap.xml` gönder
