# ADR-020: An AI app may look and add, and the database enforces it

**Status:** Accepted · 2026-12-13

## In plain words
You connect Claude to the app and talk to it about a messy bank history. Claude gets a **visitor badge**: it can look at your accounts and history and add income or expenses. It can't change or delete anything, and it can't see your goals, budgets, people or Shortcut keys. The doors themselves are locked, so a bug in our code or a stolen badge can't do more. Disconnect in Settings, and the badge stops at once.

```
You (Claude app) ──► Claude's servers ──► /api/mcp ──► Supabase (RLS, as you, with a badge)
First time: Claude ──► Supabase login ──► /oauth/consent ──► Allow ──► badge
```

## Context
- The owner's bank history needs a conversation ("is this ₭120,000 food or a transfer?"), so reading a screenshot once isn't enough. MCP lets the Claude app use our app's tools while chatting.
- Claude's custom connectors log in with OAuth. Supabase Auth can be that login server (OAuth 2.1, in beta, on every plan).
- A token from Supabase's OAuth server is as powerful as the person's own login. It only carries one extra claim, `client_id`. Custom scopes like "read only" don't exist.
- Tested on the local login service (GoTrue v2.197.0, 2026-12-13):

| A badge tries to… | Result |
|---|---|
| change the password without the old one | **Worked** with the default settings, so a stolen badge could take over the account |
| the same with "Require current password when changing password" on | Refused; "Forgot password" still works |
| change the email | Waits for a click in both the old and the new inbox |
| refresh after Disconnect | Refused |
| read the database after Disconnect | Worked for up to an hour, until the token ran out |

## Decision
- **The database decides.** Restrictive RLS policies sit on top of "own rows only", in `20261213120000_ai_app_lock.sql`. With a `client_id` in the token:
  - `currencies`, `profiles`, `accounts`, `categories`, `trips` and `transactions` can be read.
  - `transactions` takes new income and expenses on real accounts, never transfers, corrections or IOU jars.
  - Everything else is closed, and nothing can be changed or deleted. Our functions run with the caller's access, so the same rules cover them.
- **Disconnect works at once.** Every read and add also checks that the badge's login session still exists. Disconnecting deletes it.
- **100 entries per person per hour**, counted by a trigger.
- **Two Supabase settings must be on before the OAuth server is switched on**, on staging and on production: "Require current password when changing password" and "Secure email change". Settings → Change password must ask for the current password first, or it stops working.
- **The consent page allows only Claude's own addresses.** Anyone can register an app with the login server and call it "Claude", so the name proves nothing; the address the badge is sent to does.

## Alternatives considered
- **Only give Claude safe tools:** the badge itself would still be able to do everything if it leaked or if a tool had a bug.
- **A key like the Shortcut's** ([ADR-018](018-shortcut-keys.md)): Claude's connectors only take a fixed key in a limited beta.
- **Our own login server:** much more security code to write and look after.

## Consequences
- Every new table needs an AI app rule. `19_ai_app_lock.test.sql` fails until it has one.
- A blocked change or delete from a badge touches no rows and gives no error, as RLS does.
- A stolen badge can still read those six tables and add up to 100 entries an hour until it's disconnected. It could also approve a second badge for itself, which then shows up in the connected apps list.
- Entries Claude adds look like any other entry (owner's choice). The audit log has them, but doesn't say who added them.
