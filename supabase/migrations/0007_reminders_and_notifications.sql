-- 0007: Reminders and observable notification delivery records
CREATE TABLE IF NOT EXISTS public.reminders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  reminder_type TEXT NOT NULL DEFAULT 'task' CHECK (reminder_type IN ('task', 'event', 'deadline', 'daily_briefing', 'evening_review', 'custom')),
  entity_id UUID,
  trigger_at TIMESTAMPTZ NOT NULL,
  lead_minutes INTEGER NOT NULL DEFAULT 10,
  recurrence_rule TEXT,
  status TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'delivered', 'dismissed', 'completed', 'snoozed', 'missed')),
  snoozed_until TIMESTAMPTZ,
  local_notification_id TEXT,
  version INTEGER NOT NULL DEFAULT 1,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.notification_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reminder_id UUID NOT NULL REFERENCES public.reminders(id) ON DELETE CASCADE,
  platform TEXT NOT NULL CHECK (platform IN ('android', 'ios', 'web')),
  native_notification_id TEXT,
  state TEXT NOT NULL CHECK (state IN ('scheduled', 'delivered', 'dismissed', 'completed', 'snoozed', 'missed')),
  observed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  metadata_json JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_reminders_updated_at BEFORE UPDATE ON public.reminders FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
