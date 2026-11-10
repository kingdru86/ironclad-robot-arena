# Wastelands secret branches (beta foundation)

Migration `0031_wasteland_secret_branches.sql` adds `wasteland_secret_branches` and `wasteland_secret_outcomes`. The main dungeon and turn-battle records remain the source of truth for room progress, victories, rewards, and boss clears. Migration 0030 belongs to the separate draft social branch and must remain distinct when that branch is integrated.

## Current playable branch

Staff may configure one optional boss below a dungeon in Admin → Wastelands. The branch starts disabled with no chance. Enabling requires an explicit integer chance from 1 to 9,999 basis points; a secret branch is never guaranteed. No live chance or extra reward amount is seeded. Configuration changes use a revision check and admin audit entry.

When the selected character claims a room-one victory, the server reads the enabled branch, rolls once, and stores success or failure in the same D1 batch as the ordinary reward claim. The unique key includes branch ID, stable world ID, persistent character ID, and replay cycle. Refresh, repeated claims, and slot reuse cannot reroll the outcome. An unsuccessful roll stays private. A successful roll appears in that character's reward panel with a link to the current-cycle location card.

The player may enter the revealed boss chamber before or after the main guardian. The server validates the selected character, world, parent dungeon discovery, current replay cycle, saved successful roll, and absence of a claimed secret-boss victory in that cycle. The fight uses the canonical Boss tier, existing turn actions, XP/credit calculation, guaranteed Boss equipment eligibility, 30-slot backpack cap, and single-claim reward ledger. A defeat or retreat grants no rewards; the optional fight never advances or replaces the main dungeon's two-room clear. No browser-provided chance, reward, tier, or unlock is trusted.

## Still planned

- Special resource and equipment caches with approved reward rules. Configurable Scrap caches are now implemented; see `docs/WASTELANDS-SECRET-CACHES.md`.
- Richer linked dungeon chains and more hidden room types. One optional linked entrance per dungeon is now implemented; see `docs/WASTELANDS-LINKED-DUNGEONS.md`.
- Further unlock conditions and announcement/reveal policies. Conduit clue and guardian key requirements are implemented; see `docs/WASTELANDS-DUNGEON-OBJECTIVES.md`.
- Balance testing and owner-selected discovery rates. No branch is enabled automatically.
- Signed-in desktop/mobile verification.

The public Hall, public events, and guest APIs do not expose branch configurations or failed outcomes. Admin configuration and selected-character Wastelands responses are private and uncached.

Migration 0031 was applied on the hosted D1 database with Site version 150; both tables were verified present. The migration's broader SQL check accepts 10,000 basis points, but server configuration rejects that value and the encounter query excludes it. A later table rebuild can tighten the database constraint without changing existing player data.
