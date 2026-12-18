-- Migration 003: Simulated Emergency SMS Campaign Tables & Official-Only RLS
-- Strict Zero-Cost Policy: Stores simulated SMS campaigns only (DEMO — NOT ACTUALLY SENT)

CREATE TABLE IF NOT EXISTS public.sms_campaigns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  alert_id UUID REFERENCES public.alerts(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  severity TEXT NOT NULL,
  affected_area TEXT NOT NULL,
  audience_filter TEXT NOT NULL,
  target_city TEXT,
  message_en TEXT NOT NULL,
  message_kn TEXT NOT NULL,
  message_hi TEXT NOT NULL,
  total_recipients INTEGER NOT NULL DEFAULT 0,
  queued_count INTEGER NOT NULL DEFAULT 0,
  sent_count INTEGER NOT NULL DEFAULT 0,
  delivered_count INTEGER NOT NULL DEFAULT 0,
  failed_count INTEGER NOT NULL DEFAULT 0,
  is_demo_simulation BOOLEAN NOT NULL DEFAULT TRUE CHECK (is_demo_simulation = TRUE),
  created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_by_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.sms_campaign_deliveries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES public.sms_campaigns(id) ON DELETE CASCADE,
  recipient_user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  recipient_name TEXT NOT NULL,
  masked_phone TEXT NOT NULL,
  phone_verified BOOLEAN NOT NULL DEFAULT FALSE CHECK (phone_verified = FALSE),
  preferred_language TEXT NOT NULL DEFAULT 'en',
  localized_message TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('queued', 'sent', 'delivered', 'failed')),
  status_note TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sms_campaigns_created_at ON public.sms_campaigns(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sms_deliveries_campaign ON public.sms_campaign_deliveries(campaign_id);

ALTER TABLE public.sms_campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sms_campaign_deliveries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "sms_campaigns_official_only" ON public.sms_campaigns;
CREATE POLICY "sms_campaigns_official_only" ON public.sms_campaigns
  FOR ALL USING (public.current_user_role() = 'government_official')
  WITH CHECK (public.current_user_role() = 'government_official' AND is_demo_simulation = TRUE);

DROP POLICY IF EXISTS "sms_deliveries_official_only" ON public.sms_campaign_deliveries;
CREATE POLICY "sms_deliveries_official_only" ON public.sms_campaign_deliveries
  FOR ALL USING (public.current_user_role() = 'government_official')
  WITH CHECK (public.current_user_role() = 'government_official' AND phone_verified = FALSE);
