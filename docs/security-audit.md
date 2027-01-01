# Security Audit Checklist

- [x] Row Level Security (`auth.uid() = user_id`) enabled on all 23 Supabase tables.
- [x] Service-role credentials never bundled in client code.
- [x] External AI API keys (`OPENAI_API_KEY`, `GEMINI_API_KEY`) kept strictly server-side in Supabase Edge Functions.
- [x] Auth tokens stored in `expo-secure-store` on native platforms.
- [x] All user inputs validated with Zod schemas before persistence.
- [x] User data export and wipe strictly scoped by `user_id`.
- [x] Audit log records key mutations (`task.created`, etc.).
