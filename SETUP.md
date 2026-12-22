# Crimson Vault — Supabase setup

## Current project

Crimson Vault is connected to its Supabase project:

- Project: `Crimson Vault`
- Project ref: `vdfjlpkfcpaabyqwoxrt`
- Region: `us-east-1`
- Website: https://life360180.github.io/crimsonvault.github.io/
- Browser config: `supabase-config.js`

The project already has the five required tables (`profiles`, `player_data`, `admins`, `config`, and `inbox`), row-level security policies, the `bump_drop` function, and Realtime enabled for `config` and `inbox`. Do not run `schema.sql` again on this existing project.

## Required one-time Auth setting

The game uses usernames by mapping them to internal addresses ending in `@crimsonvault.game`; players do not receive real email.

1. Open the Supabase dashboard for the Crimson Vault project.
2. Go to **Authentication** → **Sign In / Providers** → **Email** (the menu wording may vary).
3. Turn **Confirm email** OFF and save.

This is required for username/password signup to return an active session immediately.

## Create the first admin

1. Open the website and create your account with a username and password of at least 6 characters.
2. In Supabase, open **SQL Editor** and run the following after replacing `yourname` with your username in lowercase (spaces become underscores):

```sql
insert into public.admins (id)
select id
from auth.users
where email = 'yourname@crimsonvault.game';
```

3. Reload the website. The Admin tab should appear for that account.

## Configuration safety

- `supabase-config.js` contains the project URL and a publishable browser key. These are designed to be public.
- Never put a Supabase `service_role` or secret key in website files or GitHub.
- The database uses row-level security. Admin membership is stored in the protected `admins` table.

## Current deployment

The site is hosted on GitHub Pages. Changes committed to the repository may take a short time to appear on the public site.

## Known limitation

Player inventory and coin totals are saved through the browser client. A determined player could tamper with their own game data. This is suitable for a casual community game, but a competitive economy would need trusted server-side game logic.
