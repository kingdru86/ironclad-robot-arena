# IRONCLAD Robot Arena

## Owner specifications — world balance and AI management (2026-11-29)

- [World Balancing & Admin Configuration](./WORLD-BALANCING-DESIGN.md): editable Seasonal / Blitz / Eternal BP and economy, configurable future Eternal progression, rollout safeguards and simulation plan.
- [Autonomous AI Players & Agency Rivals](./AI-AUTONOMOUS-PLAYER-DESIGN.md): unique bot personalities, admin sliders, custom instructions, presets, varied strategies and genuinely unattended advancement.

These documents specify upcoming work; the features are **not yet implemented or deployed**. Track delivery in [MASTER-CHECKLIST.md](./MASTER-CHECKLIST.md).

Public Battle Power rankings are available at `/hall-of-fame`. Architecture, API, synchronization, security, and backfill details are documented in [HALL-OF-FAME.md](./HALL-OF-FAME.md).
The guest homepage presents the three current world cycles, the robot-combat introduction, Hall of Fame access, and account login in one hero. World end dates and countdowns come from the live world registry; Eternal has no scheduled reset. Public, selection, game, and administration pages share one responsive navigation header. In-game district links preserve the mounted game session and keep the browser route in sync.

An in-development 2D browser-based robot PvP RPG.

## Current priority
**P0: Complete the playable Wastelands expedition loop and strengthen combat progression.** The current beta includes regional hunts, discovered Raider Camps, and two-room dungeons using the existing 2D game and server-owned turn combat. Traps, world bosses, richer events, and broader dungeon content remain in development.

See the full priority and acceptance gate in [MASTER-CHECKLIST.md](./MASTER-CHECKLIST.md). The login → authentication → server → character → game flow remains a required foundation, but is no longer the active first implementation task.

Authenticated users should keep their session through page refreshes and return to their last valid server, character, and destination. After 18 minutes of no meaningful activity, show a warning; after 20 minutes, end the session and require reauthentication.

## Planned post-beta expansion — Elemental Pantheon

[**Elemental Pantheon & War of the Ten Thrones — Design specification**](./ELEMENTAL-PANTHEON-DESIGN.md) documents the proposed ten elemental realms, eight ascension ranks per realm, permanent one-element godhood, optional near-impossible legendary god NPC challenges with Rank I failure resets, same-element player throne wars, and a separate one-per-world Supreme Ruler competition. **Design only: not implemented or deployed; the playable beta comes first.**

## Development workflow
See [MASTER-CHECKLIST.md](MASTER-CHECKLIST.md) and [CODEX-INSTRUCTIONS.md](CODEX-INSTRUCTIONS.md).

## Source import
The complete existing application was imported on October 27, 2026 from deployed source commit `976d518c6a1be975097d088bbcc27b5985eb53ae`. It includes the inventory Equipment/Consumables/Materials views. See [SOURCE-GUIDE.md](SOURCE-GUIDE.md) for architecture, Docker setup and tests.

Live game: https://ironclad-robot-arena.drewpeters1986.chatgpt.site

GitHub is the source repository for future changes. Sites remains the current hosting provider. GitHub pushes alone do not automatically deploy the live Site. Include a fresh source ZIP with completed updates as previously requested. The Wastelands dungeon base is published as Site version 139; the authenticated dungeon journey still needs hosted player verification.

## Design protection
Keep the existing approved Garage, character inventory, equipment cards, Battle Power, GA, set, gem, enhancement, seasonal and Eternal designs. Audit existing source before editing.
