# Operation: Doomsday — simplified giveaway

## Live experience
- Participants open the same public link, enter their name and select one of 16 tickets; no invitations or accounts.
- The website remembers each participant's ticket with a Secure, HttpOnly, SameSite=Lax cookie in that browser.
- The host opens `/?host=1`, enters their private HOST_SECRET, and manually locks registration once at least 3 tickets are claimed.
- Lockdown randomly selects exactly three of the **claimed** ticket numbers, without any requirement to fill all 16.
- The host privately reveals winners in the administrator dashboard. Guest API responses contain no winning numbers.

## Architecture
- Vercel serves `public/index.html` and `api/event.js`.
- The API validates host passwords and forwards a tightly scoped request to a protected Supabase Edge Function `doomsday-gateway`.
- The Supabase gateway uses its own service role identity to call secured PostgreSQL functions. Supabase private credentials never appear in the public HTML or GitHub source.
- Public `GET /api/health` checks server-to-database connectivity but does not expose participants or winners.

## Vercel environment variables
Set all three in Production and Preview, then redeploy:
- `HOST_SECRET`: long, private host password (at least 24 characters).
- `DOOM_GATEWAY_URL`: the URL of the project's `doomsday-gateway` Supabase Edge Function.
- `DOOM_GATEWAY_TOKEN`: shared secret for server-to-server requests only.

Do not put environment values in the repository or send them to participants.

## Database
- Existing `doom_players` contains 16 opaque internal slot codes. These are not guest invitation codes.
- `doom_claim` guards ticket selection against lockdown and double claims.
- `doom_lockdown` requires at least 3 entrants and selects 3 tickets from those claimed.
- `doom_reveal` requires lockdown.
- A unique index on normalized participant names blocks duplicate names in concurrent claims.
- Ordinary anonymous/authenticated database roles have no direct permissions to edit the giveaway.

## Operational notes
- With no individual user accounts, someone can still register with a different name on another device/browser. Names are not identity verification.
- If a guest clears their cookies, they may lose the ability to see which ticket they claimed, although the claimed ticket remains reserved.
- All claims and lockdown are permanent, with no reset in the guest interface.
- Do not test lockdown against the real giveaway with fake participants. Use a transaction-rollback test or dedicated staging project.
- The giveaway is unofficial and not affiliated with any film studio. No purchase necessary.

**Never run the legacy `setup.sql` against this existing live database; it is retained only as the original historical bootstrap script.**
