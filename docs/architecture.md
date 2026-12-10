# DisasterGuard System Architecture

**Institution:** K S Institute of Technology  
**Subtitle:** Smart Disaster Preparedness and Emergency Response System

## Overview

DisasterGuard uses a unified full-stack architecture built for deployment as a single Google Cloud Run service backed by Supabase PostgreSQL/Auth and the Google Gemini API.

- **Frontend (`src/`):** React 19, TypeScript, Vite, Tailwind CSS, React Router, React Hook Form + Zod, Leaflet + OpenStreetMap, and `vite-plugin-pwa`.
- **Backend (`server.ts` & `backend/src/`):** Node.js + Express REST API serving `/api/*`, enforcing Zod validation, rate limiting, CORS restrictions, and role-based access control.
- **Database & Auth (`supabase/`):** Supabase PostgreSQL with 21 relational tables, Row Level Security (RLS), and Supabase Auth JWT verification.
- **AI Integration (`backend/src/integrations/gemini.ts`):** Server-side `@google/genai` (`gemini-4-hydrogen`) assistant supporting English, Kannada, and Hindi.
- **Demo Mode (`backend/src/services/demoStore.ts`):** Isolated simulated dataset for college presentations that never mixes with official alerts or real emergency dispatches.
