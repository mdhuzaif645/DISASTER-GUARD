# DisasterGuard Deployment Guide (Google Cloud Run + Supabase + GitHub)

## 1. Free-Tier & Cost Transparency
- **Supabase Free Tier:** Includes PostgreSQL (500 MB), Auth (50,000 MAU), Storage (1 GB), and Edge/API quotas. Projects pause after 7 days of inactivity on the free tier.
- **Google Cloud Run Free Tier:** Includes monthly free CPU/memory/request quotas, though a billing account is typically required on GCP to enable Cloud Run. Set a GCP Budget Alert (e.g. $5 / ₹400) before deploying.
- **Google Gemini API (`gemini-4-hydrogen`):** Offers a free tier with rate limits; paid billing increases quota if needed.
- **OpenStreetMap & Leaflet:** Free open-source mapping tiles (respect tile usage policy; avoid heavy automated scraping).

## 2. Required Secrets
Configure these environment variables in your deployment environment (and never commit `.env` to GitHub):
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (server-side only)
- `GEMINI_API_KEY` (server-side only)
- `ADMIN_BOOTSTRAP_SECRET` (for claiming the initial System Administrator)
- `APP_URL` and `CORS_ORIGINS` (set to your deployed Cloud Run URL)

## 3. Build & Deploy to Cloud Run
```bash
npm install
npm run build
# Deploy container using Dockerfile
gcloud run deploy disasterguard \
  --source . \
  --platform managed \
  --region asia-south1 \
  --allow-unauthenticated
```
Verify `/api/health` after deployment to confirm `supabaseConnected: true` and `geminiConfigured: true`.
