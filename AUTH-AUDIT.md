# Phase 1 authentication and session audit — October 27, 2026

## Preserved architecture
- Hosted identity: Sites ChatGPT sign-in/out and trusted edge identity headers, parsed by app/chatgpt-auth.ts. Username/email/password sign-in is now an additional identity path; the Worker validates its own opaque session before forwarding the same trusted identity headers to the app.
- Account registration: authenticated user ID, unique callsign and IP HMAC (ACCOUNT_IP_SALT), persisted in player_accounts. IP uniqueness is not a reliable person identifier on shared or changing networks.
- Page guards: register/server/newspaper/game/admin routes require identity; game pages additionally require a registered account and selected server. Admin routes and APIs check the existing ADMIN_USER_IDS allowlist plus the optional single ADMIN_OWNER_USER_ID.
- Save ownership: server_robot_saves is keyed by trusted user ID and selected server; item endpoints validate character index against that user's three-build save, use stored items and revision-checked writes. Bank/materials share only inside that account/server.
- Writes check origin and JSON; some legacy endpoints allow missing Origin. No independent app session lifetime or CSRF session token exists yet.
- Public static game assets are not account authorization: protected APIs remain the data boundary. Sites must continue stripping/replacing caller identity headers. Docker's fixed identity gateway is local-only.

## Confirmed gap fixed in this increment
Selecting a server checked isOpen only, while already-selected saves/pages/history accepted any active server, even offline/maintenance. Added getPlayableServer: active registry entry, isOpen and status online are all required. Invalid stored status now fails closed. Game/Newspaper redirect to server selection; saves, equipment, history and friendly-room operations reject unavailable worlds. The selector cannot preselect or enter an unavailable current server. Existing saves are retained; reopening restores access. Registry/roster viewing and administration remain available for recovery.

## Remaining Phase 1 work (not claimed complete)
1. Real provider login/logout and browser-reopen verification remains pending. Application character selection and return context are now implemented (see below).
2. Application sessions with server-enforced 20-minute idle expiry and an 18-minute warning. Sites owns its authentication cookies; no evidence of its exact browser-reopen lifetime is available from this source.
3. Explicit meaningful activity across iframe/game and multiple tabs. PresenceHeartbeat sends a passive 45-second visibility ping; it must never renew an inactivity session.
4. Reauthentication after expiry, logout invalidation, tab synchronization, mobile resume and pending-save/match-disconnect behavior.
5. Combat results and consumable spending remain client-driven. Existing persistence/ownership checks are not proof of server-authoritative combat or economy correctness.
6. Server status is checked at request admission, not a transaction barrier against a concurrent administrator closure; an admitted in-flight operation may finish.

## Verification scope
Automated account, database, admin, match-history and friendly-multiplayer regressions exercise existing guards, ownership, persistence and unavailable-server admission. Newly added cases close an already selected world, reject load/crafting without altering payload/revision, then reopen it. These tests emulate trusted identity headers; they do not prove production edge-header isolation or real provider login/browser-reopen behavior. Those end-to-end checks remain required.

## Character selection and return context — October 27, 2026
- Added /characters, /play, and an account/server-scoped player_play_context migration. Selection leads to Newspaper; valid returning players resume the saved destination and robot. Missing/invalid selections return to the appropriate selector.
- Entry cards use saved roster summaries. A server without a save exposes the three established starter slots; selection itself does not regenerate equipment.
- Context writes require trusted identity, matching origin, current playable server, valid character slot and an allowlisted destination. Game navigation and character changes persist independently of equipment saves.
- Verified: TypeScript, account/context tests, database regression tests; local browser selected GHOST-02, entered Newspaper, loaded that robot in Garage, and restored Explore via /play with the same robot.
- Limits: provider cookie lifetime/reopen behavior and real provider login/logout remain unverified. Multiple tabs currently use last completed context write; coordinated idle sessions and stale-tab synchronization remain next-phase work. Context does not restore an active battle.

## Next checklist item
Verify the hosted provider sign-out/sign-in round trip and browser behavior after deploying migration 0016 and the worker. Do not label the entire Phase 1 complete.

## Server-enforced idle sessions — November 3, 2026
- Worker admission checks cover protected pages and all application APIs. Opaque HttpOnly SameSite cookies identify hashed database records tied to the trusted provider user ID. No identity or activity timestamp comes from request JSON.
- Only same-origin activity POSTs renew sessions. Reads, presence pings and route traffic do not. The atomic database update cannot revive a session at or beyond the 20-minute cutoff. The client shows a warning at 18 minutes and checks the server again on resume and cross-tab changes.
- Reauthentication challenges are issued only without a provider identity, after provider sign-out when necessary. Completing the challenge requires trusted identity and consumes it once within five minutes. The hosted edge redirect behavior remains to be verified.
- Explicit logout revokes the shared browser cookie's record. Expiry stops the current local match and abandons unfinished results without issuing rewards. Already completed database transactions remain persisted; requests admitted before cutoff can finish.
- Docker alone enables IRONCLAD_LOCAL_DEMO for its fixed demo identity. This creates local sessions without pretending to authenticate a real person. Never enable this setting in hosted production.
- Migration 0016 must precede deployment. Storage errors fail closed. Old/revoked session records are cleaned on session creation.
- Verified TypeScript, full production build, all local migrations, mounted React timer/input tests, database session-policy tests and HTTP admission/renewal/logout against the built worker. Browser access was disabled, so visual and hosted-provider verification remain open.

## Optional username/email/password sign-in — November 3, 2026
- `/signup` creates a game account with a unique username and email plus a 15–128 character password. Existing ChatGPT players can link credentials to the same user ID, preserving saved robots and admin permissions; ChatGPT sign-in remains available.
- Passwords are never stored in plaintext. A random 16-byte salt and six chained PBKDF2-HMAC-SHA256 operations of 100,000 iterations each provide a 600,000 total work factor within the production Workers per-operation limit. The stored iteration count is the total work factor. Login responses do not reveal whether a username/email exists, and repeated failures are throttled per identifier and connection for 15 minutes.
- Password sessions use the existing HttpOnly, SameSite, server-enforced idle cookie. The Worker resolves a verified credential record and forwards its user ID/email only after checking the session token; logout revokes it. Migration 0017 adds credentials, attempt counters, and session auth method.
- Verified: TypeScript, production build, all migrations in SQLite and local D1, credential/session regression tests, and built-Worker HTTP registration → account lookup → login → logout. A local provider-identity session linked password credentials and then retrieved the same saved account through password login; forged identity headers without a valid app session were stripped. Hosted provider linking and browser UI remain to be verified.
- Email is collected as a login identifier but is not yet verified, and password-only recovery is not yet available. Do not claim either feature is implemented until a trusted mail delivery and reset flow exists.

## Production owner access — November 29, 2026
- The owner identified the existing KINGDRU account. ADMIN_OWNER_USER_ID adds one exact trusted user ID to the Owner role without replacing the protected ADMIN_USER_IDS allowlist. Both paths receive the same server-enforced permissions; a callsign alone grants no access.
- The runtime value belongs only in Sites environment secrets. Do not commit it to source or expose it in a client response.
