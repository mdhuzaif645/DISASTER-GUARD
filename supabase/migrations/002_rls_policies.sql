-- DisasterGuard Row Level Security (RLS) Policies

CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT AS $$
  SELECT role FROM public.user_roles WHERE user_id = auth.uid() AND is_active = TRUE LIMIT 1;
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- Enable RLS across all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.emergency_contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alert_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alert_acknowledgements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.incidents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.incident_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.incident_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shelters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shelter_updates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.report_moderation_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.preparedness_guides ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.family_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.family_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.safety_checkins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.integration_settings ENABLE ROW LEVEL SECURITY;

-- Profiles: users read/update own profile; system_administrator reads/manages all
CREATE POLICY "profiles_select_own_or_admin" ON public.profiles
  FOR SELECT USING (auth.uid() = id OR public.current_user_role() IN ('system_administrator', 'government_official'));

CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

CREATE POLICY "profiles_insert_self" ON public.profiles
  FOR INSERT WITH CHECK (auth.uid() = id);

-- User Roles: users can read own role; only system_administrator can mutate roles
CREATE POLICY "user_roles_select_own_or_admin" ON public.user_roles
  FOR SELECT USING (auth.uid() = user_id OR public.current_user_role() IN ('system_administrator', 'government_official'));

CREATE POLICY "user_roles_admin_manage" ON public.user_roles
  FOR ALL USING (public.current_user_role() = 'system_administrator')
  WITH CHECK (public.current_user_role() = 'system_administrator');

-- Emergency Contacts: strictly private to owner
CREATE POLICY "emergency_contacts_owner" ON public.emergency_contacts
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Alerts: public reads published alerts; ONLY government_official can create/update/withdraw official alerts
CREATE POLICY "alerts_public_select" ON public.alerts
  FOR SELECT USING (publication_status IN ('published', 'expired') OR public.current_user_role() = 'government_official');

CREATE POLICY "alerts_official_manage" ON public.alerts
  FOR ALL USING (public.current_user_role() = 'government_official')
  WITH CHECK (public.current_user_role() = 'government_official');

-- Alert Acknowledgements
CREATE POLICY "alert_ack_owner" ON public.alert_acknowledgements
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Incidents: citizen sees own; responder sees assigned; government_official sees all operational incidents
CREATE POLICY "incidents_select_authorized" ON public.incidents
  FOR SELECT USING (
    auth.uid() = citizen_id
    OR public.current_user_role() = 'government_official'
    OR (
      public.current_user_role() = 'emergency_responder'
      AND EXISTS (
        SELECT 1 FROM public.incident_assignments ia
        WHERE ia.incident_id = id AND ia.responder_id = auth.uid()
      )
    )
  );

CREATE POLICY "incidents_citizen_insert" ON public.incidents
  FOR INSERT WITH CHECK (auth.uid() = citizen_id);

CREATE POLICY "incidents_authorized_update" ON public.incidents
  FOR UPDATE USING (
    public.current_user_role() = 'government_official'
    OR (
      public.current_user_role() = 'emergency_responder'
      AND EXISTS (
        SELECT 1 FROM public.incident_assignments ia
        WHERE ia.incident_id = id AND ia.responder_id = auth.uid()
      )
    )
    OR (auth.uid() = citizen_id AND status = 'Submitted')
  );

-- Incident Assignments
CREATE POLICY "assignments_select_authorized" ON public.incident_assignments
  FOR SELECT USING (
    responder_id = auth.uid()
    OR public.current_user_role() = 'government_official'
  );

CREATE POLICY "assignments_official_manage" ON public.incident_assignments
  FOR ALL USING (public.current_user_role() = 'government_official')
  WITH CHECK (public.current_user_role() = 'government_official');

CREATE POLICY "assignments_responder_update" ON public.incident_assignments
  FOR UPDATE USING (responder_id = auth.uid() AND public.current_user_role() = 'emergency_responder');

-- Incident Status History
CREATE POLICY "incident_history_select" ON public.incident_status_history
  FOR SELECT USING (
    public.current_user_role() = 'government_official'
    OR EXISTS (SELECT 1 FROM public.incidents i WHERE i.id = incident_id AND i.citizen_id = auth.uid())
    OR EXISTS (SELECT 1 FROM public.incident_assignments ia WHERE ia.incident_id = incident_id AND ia.responder_id = auth.uid())
  );

-- Shelters: public read; government_official and authorized responders can update
CREATE POLICY "shelters_public_select" ON public.shelters
  FOR SELECT USING (TRUE);

CREATE POLICY "shelters_official_manage" ON public.shelters
  FOR ALL USING (public.current_user_role() = 'government_official')
  WITH CHECK (public.current_user_role() = 'government_official');

-- Community Reports: reporter sees own; public sees verified/resolved; government_official moderates
CREATE POLICY "reports_select_authorized" ON public.community_reports
  FOR SELECT USING (
    auth.uid() = reporter_id
    OR status IN ('Verified', 'Resolved')
    OR public.current_user_role() = 'government_official'
  );

CREATE POLICY "reports_insert_authenticated" ON public.community_reports
  FOR INSERT WITH CHECK (auth.uid() = reporter_id);

CREATE POLICY "reports_official_update" ON public.community_reports
  FOR UPDATE USING (public.current_user_role() = 'government_official');

-- Preparedness Guides: public read
CREATE POLICY "guides_public_select" ON public.preparedness_guides
  FOR SELECT USING (TRUE);

-- Family Groups, Members, Check-ins
CREATE POLICY "family_groups_owner" ON public.family_groups
  FOR ALL USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);

CREATE POLICY "family_members_owner" ON public.family_members
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.family_groups fg WHERE fg.id = group_id AND fg.owner_id = auth.uid())
    OR member_user_id = auth.uid()
  );

CREATE POLICY "safety_checkins_owner_or_family" ON public.safety_checkins
  FOR SELECT USING (
    auth.uid() = user_id
    OR EXISTS (
      SELECT 1 FROM public.family_groups fg
      WHERE fg.id = group_id AND fg.owner_id = auth.uid()
    )
  );

CREATE POLICY "safety_checkins_insert_self" ON public.safety_checkins
  FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Notifications & Preferences
CREATE POLICY "notifications_owner" ON public.notifications
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "notif_prefs_owner" ON public.user_notification_preferences
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Audit Logs & Integration Settings: System Admin & Government Official (read audit)
CREATE POLICY "audit_logs_select_admin_official" ON public.audit_logs
  FOR SELECT USING (public.current_user_role() IN ('system_administrator', 'government_official'));

CREATE POLICY "integration_settings_admin" ON public.integration_settings
  FOR ALL USING (public.current_user_role() = 'system_administrator')
  WITH CHECK (public.current_user_role() = 'system_administrator');
