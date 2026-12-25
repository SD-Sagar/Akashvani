# Akashvani — Complete Installation & Deployment Guide (Supabase + Vercel)

This guide walks you through every step required to set up **Supabase**, **Cloudinary**, **Web Push (VAPID)**, and **Vercel** for this branch of Akashvani.

---

## 1. Supabase Setup (Database + Realtime)

1. Go to [https://supabase.com](https://supabase.com) and create a **New Project**.
2. Wait for the database to finish provisioning.
3. In the left sidebar, open **SQL Editor** → **New Query**.
4. Copy the entire contents of [`supabase/schema.sql`](supabase/schema.sql) and click **Run**.
   - This creates the `users`, `friends`, `messages`, and `push_subscriptions` tables, sets up indexes, and enables **Supabase Realtime** on `messages` and `friends`.
5. In the left sidebar, go to **Project Settings** → **API** and copy:
   - **Project URL** (`SUPABASE_URL` / `VITE_SUPABASE_URL`)
   - **anon public key** (`VITE_SUPABASE_ANON_KEY`)
   - **service_role secret key** (`SUPABASE_SERVICE_ROLE_KEY`) — *keep this secret; only used in Vercel serverless functions.*

---

## 2. Cloudinary Setup (Avatars, Images & Voice Messages)

1. Log in to [https://cloudinary.com](https://cloudinary.com).
2. From the **Dashboard**, copy:
   - **Cloud Name** (`CLOUDINARY_CLOUD_NAME`)
   - **API Key** (`CLOUDINARY_API_KEY`)
   - **API Secret** (`CLOUDINARY_API_SECRET`)

---

## 3. Web Push Notifications Setup (Optional, for WhatsApp-style Device Notifications)

To enable background push notifications on desktop and mobile:

1. Run the following command in your terminal:
   ```bash
   npx web-push generate-vapid-keys
   ```
2. Copy the generated **Public Key** (`VAPID_PUBLIC_KEY`) and **Private Key** (`VAPID_PRIVATE_KEY`).
3. Set `VAPID_SUBJECT` to `mailto:your-email@example.com`.

---

## 4. Vercel Deployment

1. Push your branch to GitHub/GitLab/Bitbucket.
2. Go to [https://vercel.com](https://vercel.com) → **Add New Project** → import your repository (select your current branch).
3. **Framework Preset**: Vercel will automatically read [`vercel.json`](vercel.json) (`buildCommand: cd frontend && npm install && npm run build`, `outputDirectory: frontend/dist`).
4. Go to **Settings** → **Environment Variables** and add:

| Variable | Value | Scope |
|---|---|---|
| `SUPABASE_URL` | Your Supabase Project URL | Server |
| `SUPABASE_SERVICE_ROLE_KEY` | Your Supabase `service_role` key | Server |
| `VITE_SUPABASE_URL` | Your Supabase Project URL | Frontend |
| `VITE_SUPABASE_ANON_KEY` | Your Supabase `anon` public key | Frontend |
| `JWT_SECRET` | Any long random secret string | Server |
| `CLOUDINARY_CLOUD_NAME` | Your Cloudinary Cloud Name | Server |
| `CLOUDINARY_API_KEY` | Your Cloudinary API Key | Server |
| `CLOUDINARY_API_SECRET` | Your Cloudinary API Secret | Server |
| `VAPID_PUBLIC_KEY` | *(Optional)* Generated VAPID Public Key | Server |
| `VAPID_PRIVATE_KEY` | *(Optional)* Generated VAPID Private Key | Server |
| `VAPID_SUBJECT` | *(Optional)* `mailto:you@example.com` | Server |

5. Click **Deploy**.

---

## 5. Local Development

1. Install root & frontend dependencies:
   ```bash
   npm install
   cd frontend && npm install
   ```
2. Create `frontend/.env.local` with:
   ```env
   VITE_SUPABASE_URL=your_supabase_url
   VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
   ```
3. Run with Vercel CLI (recommended so `/api/*` functions work locally):
   ```bash
   npx vercel dev
   ```

---

## 6. Installing as a Mobile / Desktop App (PWA)

- **Desktop (Chrome / Edge)**: Open your deployed Vercel URL → click the **Install** icon in the address bar.
- **Android (Chrome)**: Open the URL → tap **Menu (⋮)** → **Add to Home screen / Install app**.
- **iOS (Safari)**: Open the URL → tap **Share** → **Add to Home Screen**.
