-- 0010: Performance and multi-device sync indexes
CREATE INDEX IF NOT EXISTS idx_tasks_user_date_status ON public.tasks(user_id, scheduled_date, status) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_tasks_user_updated ON public.tasks(user_id, updated_at);
CREATE INDEX IF NOT EXISTS idx_subtasks_task ON public.subtasks(task_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_events_user_date ON public.events(user_id, event_date) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_events_user_updated ON public.events(user_id, updated_at);
CREATE INDEX IF NOT EXISTS idx_goals_user_type ON public.goals(user_id, goal_type) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_habits_user_active ON public.habits(user_id, active) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_habit_completions_habit_date ON public.habit_completions(habit_id, completed_date);
CREATE INDEX IF NOT EXISTS idx_timetable_entries_tt_day ON public.timetable_entries(timetable_id, day_of_week) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_reminders_user_trigger ON public.reminders(user_id, trigger_at, status) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_messages_conv_created ON public.messages(conversation_id, created_at);
CREATE INDEX IF NOT EXISTS idx_sync_operations_user_op ON public.sync_operations(user_id, operation_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_user_created ON public.audit_logs(user_id, created_at DESC);
