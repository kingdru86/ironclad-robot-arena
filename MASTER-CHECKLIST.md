# IRONCLAD Master Development Checklist

Use `[x]` only for verified working functionality. The codebase must be audited before marking tasks complete.

## Phase 1 — Login, Authentication, Sessions (FIRST)
Cross-tab server guard: game requests carry the server from their entry context. Character reads/saves, equipment mutations and match history reject mismatches after another tab changes servers, without altering either world's data. Database, match-history, client transport tests and TypeScript pass. Compatibility callers without an explicit server still resolve the account's selected world; authoritative competitive simulation remains separate work.
Current implementation (November 3): saved character selection and return destinations are preserved. Empty rosters require creation; the game loads only the selected character and shared vault. Session cookies are opaque, identity-bound and checked at the worker boundary. Trusted activity renews the server deadline; polling does not. The warning appears at 18 minutes; requests expire at 20 minutes and return to sign-in. Logout revokes the shared browser session. Active local matches stop on expiry without fabricated results/rewards. TypeScript, production build, migration application, mounted-client tests, database/session tests and built-worker HTTP checks pass. Hosted provider round-trip and visual browser checks remain pending because local browser access is disabled.
Additional sign-in (November 3): username/email/password registration and login run alongside ChatGPT sign-in. Existing ChatGPT players may link a password to the same account. Passwords are salted PBKDF2 hashes; password sessions use the same 20-minute server idle policy. TypeScript, build, credential/session tests, migrations, and local Worker HTTP checks pass. Email verification, password reset, hosted-provider linking, and visual browser checks remain pending. Deploy migration 0017 before the updated Worker.
Section 1 audit update (November 3): the session gate now strips provider identity from public pages when the app session is absent or expired, preventing the login/newspaper page from presenting a stale signed-in state. The mounted timeout test now checks the actual `/login` redirect. Normal character saves preserve the server-owned creation timestamp, including selected-character saves. Session, credential, account, match-history, database and production-build checks pass. Hosted ChatGPT-provider round-trip, real-browser refresh/reopen, mobile suspend, and live multiplayer-disconnect verification remain outstanding; those unchecked items below are not claimed complete.
Live browser check (November 4): signed-in KINGDRU restored on Emberforge/Explore after refresh; `/home` opened the personal newspaper with Admin left of Sign Out. Character management showed one existing character and two empty slots. Switching to empty Blitz routed directly to character creation with a back-to-server link, and switching back restored the Emberforge roster without reauthentication. This test exposed that re-entering the same character reset the saved destination to Newspaper; the entry flow now retains that character's saved destination. Browser-reopen, real 18/20-minute wait, mobile suspend, and multiplayer-disconnect checks are still pending.
ChatGPT login check (November 4): manually signed out of the live game, selected the saved ChatGPT account on OpenAI's account chooser, completed the provider callback, and returned directly to KINGDRU on Emberforge/Explore with the account save loaded. A fresh second tab also restored the same selection without another login. Re-entering KINGDRU from character management now retained Explore on the published version 76.

- [x] Audit and preserve existing auth provider, accounts and route guards — see AUTH-AUDIT.md (October 27, 2026)
- [x] Implement Login → Authentication → Server Selection → Character Selection → Enter Game — live ChatGPT provider round-trip and server/character entry verified November 4
- [ ] Persist valid authenticated sessions across refresh/browser reopening
- [x] Remember last valid server, character, and game destination
- [x] Restore returning players directly to their game when the authenticated session and selections remain valid
- [x] Show server selection when no valid server is selected
- [x] Show character selection when no valid character is selected
- [ ] Allow Switch Server, Switch Character and manual Logout without unnecessary reauthentication
- [x] Never force Garage as an entry page; it is an in-game destination
- [x] Show inactivity warning at minute 18 with Stay Logged In control — mounted-client and server policy tests
- [ ] End inactive sessions at 20 minutes and require fresh authentication
- [x] Count meaningful click/touch/keyboard/game actions, not passive polling, animations or mouse movement — trusted pointer/key input including the game frame
- [ ] Enforce expiry on the server; handle multiple tabs, mobile suspend/resume and expired-session API requests
- [ ] Validate server and character ownership on every protected request
- [ ] Safely persist completed actions and define active-match disconnect/forfeit handling
- [ ] Test login, refresh, browser reopen, timeout, logout, switching, mobile, multiple tabs and saved progress

## Phase 2 — Garage, Character, Inventory
Mobile Garage pass (November 3): phone-width character overviews now stack the equipped robot, combat stats, and progression/resources at readable size. Tablet and desktop retain the three-column composition. Hosted visual verification remains pending.
Inventory update (November 3): the player backpack now has 30 slots in three rows of ten. Crafting, bank withdrawal and match-loot claims enforce the new limit on the server; older overfilled inventories are moved into the server vault without deleting equipment. Hover shows a preview; tap/click opens one detail dialog with stat comparison and quick Equip/Unequip, while the selected-item inspector retains the other actions. Inventory and database tests, TypeScript and the production build pass. Live desktop verification on November 4 showed KINGDRU's Common Iron Test Visor in the 30-slot grid and the single detail dialog with FOUND and Unequip; phone-width verification remains pending.
Administrator test item (November 4): the Item Management page can grant one idempotent level-1 Common Iron Test Visor to the signed-in administrator's selected character. The server checks administrator status, current server and character, backpack capacity, duplicate IDs and save revision before writing. TypeScript and production build pass. The live KINGDRU/Emberforge character-1 save contains the item (rank 1, rarity Common), confirmed through the Site database reader after the grant.
Character creation now offers the existing Vanguard/Wraith/Bastion frames, Juggernaut/Arcanist/Warden/Stalker archetypes and armor/accent paint. Choices are server-validated; only one level-1 character is created, with no client-supplied progression or equipment. The form retains choices on failure and rejects creation if another tab changed the selected server. Database tests, TypeScript and the production build pass; visual browser verification remains pending.
Character management (November 3): entering a server opens three explicit roster slots. Players can select an existing character, create in an empty slot, or permanently delete a named character after confirmation. Deletion preserves surviving slots and match history, forfeits unclaimed rewards for the deleted slot, clears the active play selection, and keeps the shared vault even when the roster becomes empty. Database and build tests pass; hosted mobile interaction remains to be visually checked.
An empty roster now routes straight from server entry to character creation. Character management and creation both offer a visible return to server selection so a player can change worlds before creating or entering a robot.
On returning to a server with characters, the saved last-played character is highlighted on the management screen without bypassing the player's choice.
Protected pilot registration and character creation now share the global account controls, with Admin (for authorized users) immediately left of Sign Out. TypeScript and production build pass; interactive browser verification remains unavailable in this environment.
- [x] Server selection leads to character management with Select, Create and Delete — route and database tests
- [ ] Audit existing Garage and finish approved layout
- [ ] Character stats left; level, HP, MP, XP, currencies and resources right
- [ ] Finish item comparison, inventory actions, persistence and mobile usability
- [ ] Keep 3 seasonal character slots separate from 3 Eternal slots

## Phase 3 — Items and Equipment
Equipment origin pass (November 4): Found/Crafted is now visible on every rarity's equipment card, inventory tile, bank row and slot picker, not just Mythic cards. All five rarity-card variants and the 30-slot inventory render pass their tests.
Live Garage follow-up (November 4): ChatGPT sign-in restored KINGDRU on Emberforge; the Common test visor and detail dialog were verified on desktop. The hover card could clip long item details, so the preview now scrolls and remains open while the pointer enters it. Pointer-transition and inventory tests pass; phone-width visual QA remains pending.
Inventory safety follow-up (November 4): selling and permanent discard now require explicit client confirmation and a matching server-side confirmation flag. Unconfirmed forged requests are rejected, and successful discards are recorded in the character activity feed. This preserves the existing equipment/loadout protections and avoids accidental destructive taps on mobile.
- [ ] Rarity Common/Uncommon/Rare/Legendary/Mythic and slot-specific generation
- [ ] Maximum 5 natural affixes; optional sixth only via approved Tempering
- [ ] Maximum 5 Greater Affixes; none on Common; correct tier thresholds and displays
- [ ] Preserve approved Voidreign equipment-card layout, art and content-fit dimensions
- [ ] Equipment origin Crafted/Found, sockets, durability, set display and unique abilities
- [ ] Complete BP rules with regression tests for approved examples

## Phase 4 — Workshop and Gems
Consumable-accounting update: repair kits and energy cells are deducted through revision-checked server actions before recovery is applied. Normal build saves preserve stored stock. Claiming a saved eligible victory replenishes one of each in the existing reward transaction, with the existing cap of 99; the old client-side victory grant was removed. The existing three-of-each starting default and recovery formulas are unchanged. Tests cover forged stock, duplicate requests, empty supply rejection, duplicate reward claims, failed-use recovery and late responses after death/match changes. Combat outcomes themselves remain client-reported until authoritative combat is implemented.
- [ ] Enhancement +0 to +12, costs, odds and database persistence
- [ ] Endowment +0 to +12, +4% stat scaling per success, failure -1
- [ ] Enchanting one eligible affix and Tempering sixth affix
- [ ] Transmutation up to 5 successes, +10% per success, locking failure rules
- [ ] Repair, salvage, crafting and material/currency costs
- [ ] Red Core offense, Blue Matrix defense, Green Circuit utility gems, 10 ranks and sockets

## Phase 5 — Progression and PvE
Progression cap update (November 4): maximum level is now 70 and maximum rebirth is 3. The engine, server schema, roster summaries, Battle Power, Rebirth Chamber, FAQ and navigation use the same centralized caps. On first load, legacy saves above either cap are revision-safely normalized while retaining equipment, currencies, bank, lifetime XP, attributes and match history. Legacy level-140 reward snapshots remain claimable as max-level records.
- [ ] Finalize attributes, resistances, statuses, damage calculation and skill interactions
- [x] Level 70, XP, rebirth cap 3 and approved rebirth rewards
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
- [x] Exactly three active worlds: Seasonal (six months, 1× XP/credits), Blitz (three months, 4.5× XP/credits), Eternal (no reset) — registry and rollover tests pass; public landing-page and hosted visual checks pending
- [ ] Seasonal and Blitz rounds with archived individual/guild rankings and resets — world IDs and saved data archive on rollover; rankings remain pending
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
