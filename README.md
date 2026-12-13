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
