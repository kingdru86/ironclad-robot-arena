# IRONCLAD Master Development Checklist

Use `[x]` only for verified working functionality. The codebase must be audited before marking tasks complete.

## Phase 1 — Login, Authentication, Sessions (FIRST)
Inactivity warning increment: protected pages now track trusted pointer/key input, including the same-origin game frame, and show a non-blocking Stay Logged In prompt after 18 minutes. Passive presence polling, animation, pointer movement and synthetic input do not reset the timer. Tabs share the timestamp and suspended pages compare wall-clock time on resume. Automated policy tests pass. This is warning UI only: it does not expire provider authentication or enforce server-side timeout, and the session checklist remains open pending server integration and browser verification.
Selected-character transport follow-up: game loads and equipment responses now contain only the chosen build plus shared stash/materials. Client saves send one build and the server merges it into the stored roster with revision checks; other characters remain unchanged. Combat preferences now belong to the selected character. Database tests verify creation, repeated submission, ownership/origin rejection, omitted sibling data and sibling preservation. Client tests cover slots two/three and shared resources; combat, NPC and inventory regressions pass. Full application build and browser verification remain pending; dependency installation on the network share was stopped after targeted database tests became available using Node 24 and isolated test dependencies.
Character-flow correction: removed in-game character switches from Garage, Bank and districts. Entry without a slot returns to character selection; district URLs retain the selected slot. Empty rosters redirect to character creation, which inserts one named starter character with a conflict-safe server write. Loading no longer generates missing characters. Client regressions cover empty, single and existing multi-character rosters. Existing multi-character save payloads are still fetched together for shared-bank compatibility; selected-only data transport, creation API integration tests and browser verification remain pending.
Implementation increment (November 2, 2026): server entry now opens a saved-roster character selection page. Selecting a character opens Explore with that slot active; the game header offers Switch Character. Empty servers use the existing starter-roster initialization. Slot-input and cloud-save regression tests pass. Build/browser verification remains pending (dependencies absent; local Node 20 is below the required Node 22.13). Selection is currently passed at entry, not persisted across later navigation/reopening; full return context and idle expiry remain open. Do not mark the complete entry flow verified yet.
- [x] Audit and preserve existing auth provider, accounts and route guards — see AUTH-AUDIT.md (October 27, 2026)
- [ ] Implement Login → Authentication → Server Selection → Character Selection → Enter Game — selection/entry implemented; real provider round-trip verification pending
- [ ] Persist valid authenticated sessions across refresh/browser reopening
- [x] Remember last valid server, character, and game destination
- [x] Restore returning players directly to their game when the authenticated session and selections remain valid
- [x] Show server selection when no valid server is selected
- [x] Show character selection when no valid character is selected
- [ ] Allow Switch Server, Switch Character and manual Logout without unnecessary reauthentication
- [x] Never force Garage as an entry page; it is an in-game destination
- [ ] Show inactivity warning at minute 18 with Stay Logged In control
- [ ] End inactive sessions at 20 minutes and require fresh authentication
- [ ] Count meaningful click/touch/keyboard/game actions, not passive polling, animations or mouse movement
- [ ] Enforce expiry on the server; handle multiple tabs, mobile suspend/resume and expired-session API requests
- [ ] Validate server and character ownership on every protected request
- [ ] Safely persist completed actions and define active-match disconnect/forfeit handling
- [ ] Test login, refresh, browser reopen, timeout, logout, switching, mobile, multiple tabs and saved progress

## Phase 2 — Garage, Character, Inventory
- [ ] Audit existing Garage and finish approved layout
- [ ] Character stats left; level, HP, MP, XP, currencies and resources right
- [ ] Finish item comparison, inventory actions, persistence and mobile usability
- [ ] Keep 3 seasonal character slots separate from 3 Eternal slots

## Phase 3 — Items and Equipment
- [ ] Rarity Common/Uncommon/Rare/Legendary/Mythic and slot-specific generation
- [ ] Maximum 5 natural affixes; optional sixth only via approved Tempering
- [ ] Maximum 5 Greater Affixes; none on Common; correct tier thresholds and displays
- [ ] Preserve approved Voidreign equipment-card layout, art and content-fit dimensions
- [ ] Equipment origin Crafted/Found, sockets, durability, set display and unique abilities
- [ ] Complete BP rules with regression tests for approved examples

## Phase 4 — Workshop and Gems
- [ ] Enhancement +0 to +12, costs, odds and database persistence
- [ ] Endowment +0 to +12, +4% stat scaling per success, failure -1
- [ ] Enchanting one eligible affix and Tempering sixth affix
- [ ] Transmutation up to 5 successes, +10% per success, locking failure rules
- [ ] Repair, salvage, crafting and material/currency costs
- [ ] Red Core offense, Blue Matrix defense, Green Circuit utility gems, 10 ranks and sockets

## Phase 5 — Progression and PvE
- [ ] Finalize attributes, resistances, statuses, damage calculation and skill interactions
- [ ] Level 140, XP, rebirth cap 100 and approved rebirth rewards
- [ ] Finish enemy AI, missions, elites, bosses, drops and anti-duplication checks

## Phase 6 — PvP
- [ ] Authoritative competitive combat, damage, match results and rewards
- [ ] Matchmaking, ranked/unranked, stats, tournaments, disconnect rules and rankings
- [ ] Validate all combat outcomes server-side

## Phase 7 — Economy, Banking, Guilds
- [ ] Secure crafting, transactions, shared bank, marketplace and trade
- [ ] Guilds, membership, leadership, ranking and guild-vs-guild
- [ ] Validate ownership, prices and all atomic economy transactions

## Phase 8 — Worlds and Competition
- [ ] Server groups Ruby and Sapphire, initially 3 servers in each
- [ ] Seasonal rounds with archived individual/guild rankings and resets
- [ ] Persistent Eternal server, characters, economy and guild rankings
- [ ] Server vs Server and top-25 Global Championship qualification
- [ ] Isolate Eternal data from seasonal reset operations

## Phase 9 — Safety, Admin, Testing, Release
- [ ] Authorization, session security, logs, backups and restoration testing
- [ ] Admin tools, moderation, reliability and concurrency testing
- [ ] Mobile/desktop performance, tutorials, accessibility and polish
- [ ] Comprehensive automated regression tests and final beta validation

## Future — Not started until 2D game complete
- [ ] Hybrid text RPG client
- [ ] 3D MMORPG client

Do not guess unresolved balance values; keep approved mechanics unchanged unless specifically instructed.
