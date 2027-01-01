-- 0009: Row Level Security (strict per-user isolation on all 23 tables)
DO $$
DECLARE
  tbl TEXT;
  tables TEXT[] := ARRAY[
    'profiles', 'user_preferences', 'conversations', 'messages', 'ai_memory',
    'goals', 'goal_progress', 'habits', 'habit_completions',
    'projects', 'milestones', 'tasks', 'subtasks',
    'recurring_rules', 'timetables', 'timetable_entries', 'events', 'schedule_versions',
    'reminders', 'notification_records', 'integrations', 'sync_operations', 'audit_logs'
  ];
BEGIN
  FOREACH tbl IN ARRAY tables LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I;', tbl || '_select_own', tbl);
    EXECUTE format('CREATE POLICY %I ON public.%I FOR SELECT USING (auth.uid() = user_id);', tbl || '_select_own', tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I;', tbl || '_insert_own', tbl);
    EXECUTE format('CREATE POLICY %I ON public.%I FOR INSERT WITH CHECK (auth.uid() = user_id);', tbl || '_insert_own', tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I;', tbl || '_update_own', tbl);
    EXECUTE format('CREATE POLICY %I ON public.%I FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);', tbl || '_update_own', tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I;', tbl || '_delete_own', tbl);
    EXECUTE format('CREATE POLICY %I ON public.%I FOR DELETE USING (auth.uid() = user_id);', tbl || '_delete_own', tbl);
  END LOOP;
END $$;
