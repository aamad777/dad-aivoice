# Kids AI — Zero‑install (Gemini free tier + Vercel)

Colorful kid‑friendly site:
- Onboarding (name → age 2–4 / 5–8 → activity Talk/Draw/Photo)
- Voice in/out (Web Speech API — free in Chrome/Edge)
- AI answers via **Gemini free tier** through a **Vercel serverless function**

## Deploy with zero local installs

### 1) Get a free Gemini API key
- Go to **Google AI Studio** → create an API key (free daily quota).

### 2) Deploy to Vercel (only the web UI)
1. Create a **Vercel** account.
2. Create a new Git repo with these files (GitHub/GitLab/Bitbucket).
3. In Vercel, **Add New → Project → Import** your repo.
4. In **Settings → Environment Variables**, add `GEMINI_API_KEY` with your key.
5. Click **Deploy**. Your site will be available at `https://your-app.vercel.app`.

The frontend calls **/api/ask**, a serverless function that hides your key and talks to Gemini.

## Voice tips
- Speech recognition & TTS are browser features. Chrome/Edge recommended.
