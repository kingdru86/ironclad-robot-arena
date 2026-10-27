# Phase 1 authentication and session audit — October 27, 2026

## Preserved architecture
- Hosted identity: Sites ChatGPT sign-in/out and trusted edge identity headers, parsed by app/chatgpt-auth.ts. No local password database or replacement identity provider.
- Account registration: authenticated user ID, unique callsign and IP HMAC (ACCOUNT_IP_SALT), persisted in player_accounts. IP uniqueness is not a reliable person identifier on shared or changing networks.
- Page guards: register/server/newspaper/game/admin routes require identity; game pages additionally require a registered account and selected server. Admin routes and APIs check ADMIN_USER_IDS.
- Save ownership: server_robot_saves is keyed by trusted user ID and selected server; item endpoints validate character index against that user's three-build save, use stored items and revision-checked writes. Bank/materials share only inside that account/server.
- Writes check origin and JSON; some legacy endpoints allow missing Origin. No independent app session lifetime or CSRF session token exists yet.
- Public static game assets are not account authorization: protected APIs remain the data boundary. Sites must continue stripping/replacing caller identity headers. Docker's fixed identity gateway is local-only.

## Confirmed gap fixed in this increment
Selecting a server checked isOpen only, while already-selected saves/pages/history accepted any active server, even offline/maintenance. Added getPlayableServer: active registry entry, isOpen and status online are all required. Invalid stored status now fails closed. Game/Newspaper redirect to server selection; saves, equipment, history and friendly-room operations reject unavailable worlds. The selector cannot preselect or enter an unavailable current server. Existing saves are retained; reopening restores access. Registry/roster viewing and administration remain available for recovery.

## Remaining Phase 1 work (not claimed complete)
1. Dedicated character selection and persisted active character/destination. Current server is saved but pilot selection remains in the running game; login returns through the server/newspaper path.
2. Application sessions with server-enforced 20-minute idle expiry and an 18-minute warning. Sites owns its authentication cookies; no evidence of its exact browser-reopen lifetime is available from this source.
3. Explicit meaningful activity across iframe/game and multiple tabs. PresenceHeartbeat sends a passive 45-second visibility ping; it must never renew an inactivity session.
4. Reauthentication after expiry, logout invalidation, tab synchronization, mobile resume and pending-save/match-disconnect behavior.
5. Combat results and consumable spending remain client-driven. Existing persistence/ownership checks are not proof of server-authoritative combat or economy correctness.
6. Server status is checked at request admission, not a transaction barrier against a concurrent administrator closure; an admitted in-flight operation may finish.

## Verification scope
Automated account, database, admin, match-history and friendly-multiplayer regressions exercise existing guards, ownership, persistence and unavailable-server admission. Newly added cases close an already selected world, reject load/crafting without altering payload/revision, then reopen it. These tests emulate trusted identity headers; they do not prove production edge-header isolation or real provider login/browser-reopen behavior. Those end-to-end checks remain required.

## Next checklist item
Implement explicit server → character → enter-game selection while preserving the current authentication provider. Then add persistent return context and application idle sessions; do not label the entire Phase 1 complete.
