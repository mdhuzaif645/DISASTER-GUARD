# DisasterGuard — Smart Disaster Preparedness and Emergency Response System

Developed at **K S Institute of Technology**.

## Stack
- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS, React Router, React Hook Form + Zod, Leaflet + OpenStreetMap, Vite PWA
- **Backend:** Node.js, Express, TypeScript, Helmet, CORS, Express Rate Limit, Multer, `@google/genai`
- **Database & Auth:** Supabase PostgreSQL, Supabase Auth, Row Level Security (RLS)

## Quick Start
1. Copy `.env.example` to `.env` and fill in your Supabase and Gemini secrets.
2. Run SQL migrations in `supabase/migrations/` on your Supabase project.
3. Install dependencies and run locally:
   ```bash
   npm install
   npm run dev
   ```
4. Run unit tests:
   ```bash
   npm test
   ```
5. Build for production:
   ```bash
   npm run build
   npm start
   ```

See `docs/` for architecture, database, security, demo guide, and Cloud Run deployment instructions.
