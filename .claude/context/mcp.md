# Talk to Claude about your money (MCP)

Status: approved 2026-12-13 ("OK, go (defaults)"). Decision and test results: `docs/adr/020-ai-apps-look-and-add.md`.

## In plain words
The app gets a reception desk (`/api/mcp`). Claude asks to come in, you tap Allow on our page, and Claude gets a visitor badge. It can look and add lines, never change or erase. You take the badge back in Settings.

## Owner's answers (2026-12-13)
1. Chat app: the Claude app on phone and web, as a custom connector (the free plan allows one). Add it once on web or desktop; then it works on the phone.
2. Claude can read accounts, categories and history, and add income and expenses. No edit, delete or transfers; Claude tells you to add transfers yourself.
3. Claude asks with choices before it saves. The Claude app can't show our own tap buttons, so it may be a numbered list.
4. Limit: 100 entries an hour.
5. No "Claude" tag in History.
6. The iPhone Shortcut becomes typing only, finished after this.

## Build steps
1. Database lock, ADR-020 (`feat/mcp-lock`).
2. Consent page `/oauth/consent` and Settings → Connected AI apps, after the mockups are approved. The consent page allows only Claude's callback addresses (`https://claude.ai/api/mcp/auth_callback` is in Claude's docs; `claude.com` is reported by others) and shows who is asking. Change password asks for the current one. Mockups: https://claude.ai/artifact/EBJ5zaZWneK5tgZuePJBP3 (waiting for OK).
3. `/api/mcp` with 5 tools: list accounts, list categories, search history, month summary, add an entry (a past date or today, never the future). Accept only tokens with a `client_id`.
4. Staging test with a real messy history. The owner does `docs/deploy.md` §8 first.
5. Release on "release": migration to prod first, then dev → main.

## Notes for the next steps
- A badge can't read goals, so `listAccounts()` returns 0 set aside for it. Don't show "set aside" or "available" in a tool.
- Local discovery address: `http://127.0.0.1:54321/auth/v1/.well-known/oauth-authorization-server` (the one without `/auth/v1` in front is a 404 locally).
- The consent call returns `redirect_url`. Local tokens are ES256.
- With "Require current password" on, `/reset-password` works from the email link, but Settings → Change password opens the same page with a normal login and gets `current_password_required`. Step 2 adds a "Current password" field for a normal login (a session from the email link doesn't need it) and messages for `current_password_required` and `current_password_invalid`.
- The CLI (2.120) has no `config.toml` line for that setting, so local Supabase runs without it.
