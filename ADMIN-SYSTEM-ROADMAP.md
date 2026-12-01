# Administration System — Navigation-First Foundation (2026-12-01)

## Owner direction
Use MCCodes as the *workflow/navigation pattern*, not its light/teal styling. The admin surface should be Ironclad dark graphite with orange and restrained lime accents. **Prioritize working main destinations and operations now; revisit removing, renaming, combining or visually polishing links later.**

## Live modules already present in the source
- `/admin` administration index, status and navigation
- `/admin/users?type=players` player directory, search and pagination (25 accounts/page), player read-only details and account notes
- `/admin/users?type=ai` read-only AI bot/agency roster with world filter, per-world progression and character link
- `/admin/users?create=1` player-versus-AI selection; **not yet an account-creation backend**
- `/admin/items` existing controlled test item operations
- `/admin/announcements` announcement editing
- `/admin/activity` player activity and admin audit log; `category=income` and `category=item` are supported filters
- `/admin/hall-of-fame` rankings projection reconciliation
- `/admin/wastelands` Wastelands management
- `/admin/settings` settings landing section (read-only planning; no write functionality)

All old non-clickable sidebar entries now navigate to a relevant live screen or a protected `/admin/tools/[slug]` setup page. **A navigable setup page is not a working mutation tool.** It must never imply stats, inventory, guilds, shops, user creation, staff permissions or AI behavior are actually editable when they are not.

## Next functional implementation phases
1. **Player editor:** select account/world/character. Read full saved character, XP, attributes, inventory, equipped gear, stash/bank and genuine progression. Add audited, server-validated editing with revision checks and HOF synchronization.
2. **AI editor:** support existing standard/agency pilots with equivalent read and write tools. Preserve pilot-slot identities, real battle outcomes and concurrent scheduler safety. Admin-custom names must survive `migratePilotName`. Implement personality sliders and bounded behavior rules; do not claim the current scripted PvE engine already supports them.
3. **Create User:** select Player or AI. Player creation must use real verified account enrollment/invitations, never fake auth IDs. AI creation must handle current fixed 16-slots-per-world limit safely; expand identity, HOF and tick capacity before adding arbitrary bots.
4. **Moderation:** soft-disable/archive with explicit confirmation, clear authority and audited history. Avoid destructive delete of live game records.
5. **Inventory/item and worlds:** validated game-rule edits, world-specific balancing and round controls with safe previews and permissions.
6. **Staff roles and logs:** implement granular role grants plus filters/ledger entries for bank, system events and item operations where currently missing.

## Release checks
- Every sidebar link opens its intended route for authorized administrators; all unknown `/admin/tools/<slug>` paths return 404.
- All supported query filters are valid; no fake live actions on setup pages.
- Mobile 25-row player/AI directories remain usable, and login permissions are enforced server-side.
- Play as **Codex Probe** through relevant ordinary player flows before claiming gameplay changes deployed. Navigation changes require an authenticated owner/admin browser smoke test. Do not claim GitHub merges deploy the ChatGPT Site.
