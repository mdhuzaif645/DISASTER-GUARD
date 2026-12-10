# DisasterGuard Security Architecture

1. **Zero Trust Frontend Role Selection:** Selecting a login portal on `/login` never grants permissions; `/api/auth/login` verifies credentials with Supabase Auth, queries `user_roles` in PostgreSQL, and rejects mismatches.
2. **Citizen-Only Public Registration:** `/api/auth/register` rejects any role other than `citizen`. Privileged accounts must be created by a `system_administrator` or claimed once via `/api/auth/bootstrap-admin` with `ADMIN_BOOTSTRAP_SECRET`.
3. **Separation of Duties:**
   - `system_administrator` manages users, roles, integrations, and audit logs, and cannot publish official alerts.
   - `government_official` publishes/withdraws alerts, verifies community reports, and assigns responders, and cannot elevate roles.
   - `emergency_responder` accesses only explicitly assigned incidents.
   - `citizen` accesses only their own SOS requests, emergency contacts, and safety check-ins.
4. **Secrets Protection:** `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, and `ADMIN_BOOTSTRAP_SECRET` remain strictly server-side in environment variables.
5. **Memory-Held Auth Tokens:** Access tokens are held in JS memory rather than `localStorage`.
