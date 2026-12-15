# PINK HOUR — Integrate into your existing Vite repository

1. Stop Vite (Ctrl+C). Extract this archive into the existing repository root, accepting replacement of index.html, src/App.jsx and src/main.jsx. Do not remove .git, package.json, package-lock.json or README.md.
2. Run npm install @supabase/supabase-js and npm run dev. The preview works in local mode without cloud configuration.
3. Create a Supabase project. Run supabase/schema.sql in the SQL Editor.
4. Copy .env.example to .env.local, set your project URL and publishable key. Never use a secret or service-role key. Ensure .env.local is ignored by Git.
5. Restart Vite. Open Cloud account, create an email/password account and confirm the email. Sign in; the first cloud save uploads local activity. If an existing remote workspace is found, the cloud copy is loaded; local recorded activity is backed up first.
6. Verify task creation and cloud save, then sign in from a second browser and confirm the task appears. Refresh or use Load cloud copy to get another device's changes. Concurrent conflicting edits are blocked; download a backup and reload cloud data. This version uses a single versioned JSONB workspace per account (not normalized tables or real-time multi-device merge).
7. Run npm run build. In Vercel configure the same two public VITE_ variables, then run npx vercel and npx vercel --prod from the repository root.
8. Test the production site. Configure your deployed URL in Supabase Auth URL Configuration if needed.

This package retains the approved HTML UI inside a React shell, so existing UI behavior is preserved. Its features are implemented in a classic JS module and CSS; Recharts and React Router are not yet used. Authentication is email/password only. Browser reminder notifications are not implemented. Live Supabase and Vercel require your account configuration and verification.
