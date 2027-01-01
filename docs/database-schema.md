# Database Schema & RLS

The Supabase PostgreSQL schema (`supabase/migrations/0001..0010`) defines 23 normalized tables with UUID primary keys, foreign keys, `updated_at` triggers, composite sync indexes, and strict Row Level Security (`auth.uid() = user_id`).

## Core Tables
- `profiles`, `user_preferences`
- `conversations`, `messages`, `ai_memory`
- `goals`, `goal_progress`, `habits`, `habit_completions`
- `projects`, `milestones`, `tasks`, `subtasks`
- `recurring_rules`, `timetables`, `timetable_entries`, `events`, `schedule_versions`
- `reminders`, `notification_records`
- `integrations`, `sync_operations`, `audit_logs`
