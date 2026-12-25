# Akashvani

**Akashvani** is a modern, always-available, end-to-end encrypted real-time messaging web & mobile app (PWA) powered by **React**, **Vercel Serverless Functions**, **Supabase (PostgreSQL + Realtime)**, and **Cloudinary**.

---

## Key Features

- **Always Available (Serverless)**: Hosted on **Vercel** + **Supabase** — zero Render cold starts or sleeping servers.
- **2-Way End-to-End Encryption (E2EE)**:
  - Uses browser-native **Web Crypto API** (`ECDH P-256` + `AES-GCM 256`).
  - **Seamless Multi-Device Sync**: Your private key is encrypted with a PBKDF2 key derived from your password and backed up in Supabase, so logging in on any desktop or mobile device automatically decrypts all your past and future chats.
- **Real-Time Messaging**: Instant message delivery, typing indicators, online/offline presence, read receipts, emoji reactions, replies, and message deletion via **Supabase Realtime**.
- **Media & Voice Messages**: Direct browser uploads to **Cloudinary** using signed upload parameters.
- **Installable PWA & Push Notifications**: Installable on Desktop (Chrome/Edge) and Mobile (Android/iOS) with the Akashvani logo as the app icon and favicon, plus WhatsApp-style Web Push notifications.

---

## Tech Stack

- **Frontend**: React 19, Vite, Tailwind CSS v4, `@supabase/supabase-js`, Web Crypto API
- **Backend / API**: Vercel Serverless Functions (`api/`), `bcryptjs`, `jsonwebtoken`, `web-push`
- **Database & Realtime**: Supabase (PostgreSQL + Realtime)
- **Media Storage**: Cloudinary

---

## Documentation

- See [installation.md](installation.md) for the complete step-by-step **Supabase**, **Cloudinary**, **VAPID**, and **Vercel** setup and deployment guide.
