# DisasterGuard Demo Guide (K S Institute of Technology)

Demo Mode provides an isolated dataset (`isDemo: true`) so presenters can demonstrate all four roles safely without touching production Supabase records or triggering real emergency notifications.

1. Open `/login` and select any of the four **Enter Demo as ...** buttons.
2. Use the top amber **Demo Mode Active** bar to switch between **Citizen**, **Emergency Responder**, **Government Official**, and **System Administrator**.
3. Suggested presentation flow:
   - **Citizen:** Submit a simulated SOS request, inspect nearby shelters on the map, test the multilingual AI Assistant, and record an "I Am Safe" check-in.
   - **Government Official:** Review the incoming SOS incident, assign a responder unit, moderate a pending community hazard report, and issue a simulated demo alert.
   - **Emergency Responder:** Accept the assigned incident, update status to Responding -> Assistance Provided -> Resolved, and inspect Response History.
   - **System Administrator:** Inspect role distribution, audit logs, integration health, and click **Reset Demo Data** to restore the presentation baseline.
