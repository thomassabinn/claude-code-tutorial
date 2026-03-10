-- ============================================
-- Notifications & Messages Tables
-- Run this in Supabase SQL Editor
-- ============================================

-- 1. NOTIFICATIONS TABLE
-- Drop existing (if empty shell) and recreate with proper schema
DROP TABLE IF EXISTS public.notifications;

CREATE TABLE public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type TEXT NOT NULL, -- analysis_completed | analysis_failed | card_status_changed | new_message
  title TEXT NOT NULL,
  body TEXT,
  metadata JSONB DEFAULT '{}',
  link TEXT, -- relative URL to navigate to
  is_read BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_notifications_user_unread ON public.notifications (user_id, is_read, created_at DESC);

-- RLS
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own notifications"
  ON public.notifications FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can update own notifications"
  ON public.notifications FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own notifications"
  ON public.notifications FOR DELETE
  USING (auth.uid() = user_id);

CREATE POLICY "Service can insert notifications"
  ON public.notifications FOR INSERT
  WITH CHECK (TRUE);

-- Realtime (should already be enabled, but ensure)
ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;


-- 2. MESSAGES TABLE
DROP TABLE IF EXISTS public.messages;

CREATE TABLE public.messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  municipality_id UUID NOT NULL REFERENCES public.municipalities(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_messages_municipality ON public.messages (municipality_id, created_at ASC);

-- RLS
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members can view municipality messages"
  ON public.messages FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.municipality_members mm
      WHERE mm.municipality_id = messages.municipality_id
      AND mm.user_id = auth.uid()
    )
    OR
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'super_admin'
    )
  );

CREATE POLICY "Members can send messages"
  ON public.messages FOR INSERT
  WITH CHECK (
    auth.uid() = sender_id
    AND (
      EXISTS (
        SELECT 1 FROM public.municipality_members mm
        WHERE mm.municipality_id = messages.municipality_id
        AND mm.user_id = auth.uid()
      )
      OR
      EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = auth.uid() AND p.role = 'super_admin'
      )
    )
  );

-- Realtime (should already be enabled, but ensure)
ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;
