# ExtremeSolutions Academy (`academy.extremesolutions.com.ng`)

Production cohort learning, Monnify tuition settlement, proctored assessment, and executive administration platform for **ExtremeSolutions**.

## Architecture

- **`backend/`**: Node.js + TypeScript + Express + Prisma ORM (PostgreSQL)
  - Argon2id password hashing
  - HTTP-only `Secure` `SameSite=Strict` JWT access cookies + rotated refresh tokens with reuse detection
  - Double-submit CSRF protection (`X-CSRF-Token` vs `es_csrf` cookie)
  - Helmet strict CSP, strict CORS locked to `academy.extremesolutions.com.ng`, tiered rate limiters
  - Monnify OAuth token caching + HMAC-SHA512 webhook verification (`crypto.timingSafeEqual`) + mandatory server-to-server v2 transaction verification
  - Server-authoritative exam timers (+5s grace buffer), asynchronous answer auto-save, 2-strike proctoring violation termination
  - Transactional SMTP email (`academy@extremesolutions.com.ng`) + WhatsApp Cloud API / `wa.me` deep-link outreach with full `CommunicationLogs` history
- **`frontend/`**: React 19 + TypeScript + Vite + Tailwind CSS v4
  - 100% visual continuity with `extremesolutions.com.ng` (`#0a192f`, `#0c1f3a`, `#1e3a5f`, `#00ff88`, `#00994d`, `Inter`)
  - Zero emojis, zero pulsing/blinking dots, zero neon gradients
  - Print-ready Certificate of Proficiency with Founder signature & scannable QR verification code
- **`deploy/`**: Production PM2 cluster config (`ecosystem.config.cjs`) and hardened Nginx reverse-proxy config (`nginx-academy.extremesolutions.com.ng.conf`)

## Quick Setup

### 1. Backend
```bash
cd academy/backend
cp .env.example .env
# Populate DATABASE_URL, JWT_SECRET, JWT_REFRESH_SECRET, MONNIFY_*, SMTP_*
npm install
npx prisma generate
npx prisma migrate deploy
npm run prisma:seed
npm run build
npm test
```

### 2. Frontend
```bash
cd academy/frontend
npm install
npm run build
```

### 3. Production Deployment (PM2 + Nginx)
1. Copy `deploy/nginx-academy.extremesolutions.com.ng.conf` to `/etc/nginx/sites-available/academy.extremesolutions.com.ng` and symlink into `sites-enabled`.
2. Provision TLS with `certbot --nginx -d academy.extremesolutions.com.ng`.
3. Start the API cluster: `pm2 start deploy/ecosystem.config.cjs && pm2 save`.
