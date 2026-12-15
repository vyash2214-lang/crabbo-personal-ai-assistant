# CRABBO AI v1.4
Needs Node.js 22 or newer.

## Run
    npm install
    cp .env.example .env      # Windows: copy .env.example .env
    npm run dev
Open http://localhost:5173. The API runs on port 3001.

## Environment (.env)
- LLM_API_KEY: required for chat (billed by the provider)
- LLM_BASE_URL, LLM_MODEL: any OpenAI-compatible provider
- PORT: if changed, update the proxy in frontend/vite.config.ts

Restart after editing .env.

## Structure
- frontend/src/mascot: sprite, animation controller, renderer
- frontend/src/chat, pages, hooks, services, styles
- backend/src/ai (provider), personality, routes

## Notes
Data is saved in the browser's localStorage. There are no accounts or database.
`npm run build` type-checks and builds; it is not a production deployment setup.
The pixel font loads from Google Fonts and falls back to monospace offline.

## New in v1.3
- Voice page: uses the browser's speech recognition and voices (Chrome or Edge). The browser may send microphone audio to its vendor's speech service. Interrupt with the button; spoken barge-in is not supported.
- Attach PNG, JPG, WEBP, GIF, PDF, DOCX or TXT (5 MB each). Images need a vision-capable model. Scanned PDFs have no readable text. Images are not saved across reloads.
- Web search: set TAVILY_API_KEY, then tick "Search the web".
- Tools page: ten AI utilities.
Not included yet: action confirmations and action log, project spaces, memory upgrades, desktop app, Calendar, Gmail, Discord, accessories.

## CRABBO Mail (v1.4)
### Gmail setup
1. At https://console.cloud.google.com create a project and enable the Gmail API.
2. Configure the OAuth consent screen (External, Testing) and add your address as a test user.
3. Create an OAuth client ID of type Web application with redirect URI `http://localhost:5173/api/mail/callback`.
4. Put the client ID, secret and a random MAIL_SECRET in .env, restart, open Mail and choose Connect Gmail.

In Testing mode Google expires the sign-in after about 7 days; reconnect when asked. Public release needs Google's app verification.
Tokens are encrypted in backend/data (never share that folder). Sends and deletions are logged in backend/data/audit.log.
Mail works only on the computer running CRABBO.
Email text you ask CRABBO to summarize or rewrite is sent to your AI provider.
Drafts are stored unencrypted in the browser, and are not synced to Gmail. No database is used.

Not included: Outlook, @crabbo.ai mailboxes (needs a domain, mail provider, SPF/DKIM/DMARC), rich text, sending attachments, signatures,
email commands from Chat, calendar, workflows, projects, notes, daily briefing screen, notifications, new mascot animations, production deployment.

## v2.1: Agent Mode
Goal -> plan (fixed before any tool runs) -> approval for every change -> execution -> check -> report. History is in Activity Centre.
Add a tool in frontend/src/agent/tools.ts. It runs in the browser, so runs stop if the tab closes (use Resume).
Email tools work only when run locally. Agent Mode never sends email.
Each plan uses one message of the daily limit; web_research and write_text steps use one each.
Not built from the v2.1 spec: scheduled automations, Calendar, Drive, projects, notifications, briefing, usage dashboard, Kanban, database sync, new personalities.

## v2.2: Accounts and cloud sync
Setup: run supabase/migrations/001_usage.sql (skip if already run), then 002_accounts.sql. No service-role key is needed.
Vercel: VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY, and VITE_GOOGLE_LOGIN=true only once Google is configured in Supabase.
Email: verification and reset mail to the public needs your own SMTP under Supabase Authentication settings.
Set Authentication > URL Configuration > Site URL to your deployed address.
Data model: profiles, plus one JSON document per user (chats, tasks, memories, preferences, agent history, drafts, under 5 MB).
Separate tables per data type, Supabase Storage, avatars, projects, automations, pagination and GitHub login are not built.
