# Operation: Doomsday — simplified registration

## Experience
- Guests open the same site URL, enter their name, and select one of 16 tickets.
- No guest invitation code is required. After a successful selection, the site stores an HttpOnly, Secure, SameSite=Lax browser cookie for that browser.
- Tickets are permanent and unique. A name may only be used once in ordinary sequential registrations, though this is **not verified identity** and racing requests can defeat name-based duplication checks.
- The host opens `/?host=1`, enters the private `HOST_SECRET`, and can lock registration once at least 3 tickets are claimed. At lockdown the database selects 3 random *claimed* tickets.
- The host can then privately reveal the winners. Guest responses never contain winning numbers.

## Required settings (Vercel → Project → Settings → Environment Variables)
- `SUPABASE_URL`: Supabase project URL.
- `SUPABASE_SERVICE_ROLE_KEY`: private Supabase server role key. Keep server-side; never put this in a webpage or Git repository.
- `HOST_SECRET`: a new randomly generated host password of at least 24 characters. Save it in a password manager.

Deploy only after the environment variables are configured and the database migration has been applied. A build showing READY does **not** verify that the server can reach the database.

## Database
The existing Supabase database contains `doom_players` with 16 rows, each with an opaque 32-digit hex code, and `doom_event` with one row. The new server reuses those codes internally for browser session continuity. The existing RPC `doom_claim` must reject claims after lockdown; `doom_lockdown` selects exactly three claimed tickets; `doom_reveal` must only operate after lockdown.

**Migration verification:** Execute `select locked, revealed from public.doom_event where id=1;` and confirm that the database has the `doom_lockdown()` function. The earlier SQL setup file is for the OLD version and should not be run on an existing database.

## Important limitations
- Without personal accounts or one-time invitation links, a person can submit multiple names from separate browsers/devices. We cannot honestly guarantee one entry per person.
- Existing claims are not reset by deploying this update. A browser that claimed using an old invite link may need the host to help; never delete existing database rows without an explicit reset decision.
- The host password must remain private. Do not paste it into chat or GitHub.
- This project is a non-commercial, unofficial cinema giveaway. No purchase necessary.

## Safe rollout
1. Configure the backend and test a preview URL.
2. Verify public `status` never includes `winners` or player codes.
3. Verify the host login rejects incorrect passwords and accepts only the configured secret.
4. Test claims and lockdown in a **separate test database** to avoid permanently choosing the real winners.
5. Merge the reviewed branch to main and validate production.
