# DisasterGuard Database Schema (Supabase PostgreSQL)

Migrations are located in:
- `supabase/migrations/001_initial_schema.sql` — 21 tables with UUID primary keys, foreign keys, check constraints, timestamps, and indexes.
- `supabase/migrations/002_rls_policies.sql` — Row Level Security policies enforcing least privilege across Citizen, Emergency Responder, Government Official, and System Administrator roles.
- `supabase/seed.sql` — NDMA preparedness guides, integration adapter stubs, and clearly flagged (`is_demo = true`) simulated records.

## Applying Migrations in Supabase
1. Open your Supabase Project SQL Editor.
2. Execute `001_initial_schema.sql`.
3. Execute `002_rls_policies.sql`.
4. Optionally execute `seed.sql` for reference preparedness guides and marked demo records.
