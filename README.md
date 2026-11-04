# IRONCLAD Robot Arena

Public Battle Power rankings are available at `/hall-of-fame`. Architecture, API, synchronization, security, and backfill details are documented in [HALL-OF-FAME.md](./HALL-OF-FAME.md).
The guest homepage explains current robot progression, equipment, PvE, and world formats while clearly labeling future PvP, guild, alliance, rivalry, archive, and competitive systems as planned.

An in-development 2D browser-based robot PvP RPG.

## Current priority
**Finish the existing 2D game before starting any 3D or hybrid text RPG.**

The first development milestone is:
**Login → Authentication → Server Selection → Character Selection → Play Game**.

Authenticated users should keep their session through page refreshes and return to their last valid server, character, and destination. After 18 minutes of no meaningful activity, show a warning; after 20 minutes, end the session and require reauthentication.

## Development workflow
See [MASTER-CHECKLIST.md](MASTER-CHECKLIST.md) and [CODEX-INSTRUCTIONS.md](CODEX-INSTRUCTIONS.md).

## Source import
The complete existing application was imported on October 27, 2026 from deployed source commit `976d518c6a1be975097d088bbcc27b5985eb53ae`. It includes the inventory Equipment/Consumables/Materials views. See [SOURCE-GUIDE.md](SOURCE-GUIDE.md) for architecture, Docker setup and tests.

Live game: https://ironclad-robot-arena.drewpeters1986.chatgpt.site

GitHub is the source repository for future changes. Sites remains the current hosting provider. Each completed update should include a fresh source ZIP as requested. GitHub pushes alone do not automatically deploy the live Site.

## Design protection
Keep the existing approved Garage, character inventory, equipment cards, Battle Power, GA, set, gem, enhancement, seasonal and Eternal designs. Audit existing source before editing.
