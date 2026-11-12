# Ironclad self-managing game: incremental delivery plan

## Goal
Make Ironclad operate consistently without an administrator manually generating every dungeon, restocking every basic shop, or initiating every NPC/event interaction. This is automated **game logic**, not a promise that an AI agent will continuously develop or deploy the code without an active session.

## Current source of truth
Always inspect latest main, open PRs, MASTER-CHECKLIST.md, tests, migrations and live release verification before selecting the next increment. As of this branch creation, main already contains Wastelands hunts, two-stage camps, two-room dungeons, secret bosses and links, Scrap caches, and key-gated secret chambers. These features should not be reimplemented.

## Release sequence
1. **Complete Wastelands:** persist a server-generated dungeon layout once per run, with completable routes, fog-of-war, meaningful clues, hidden rooms and retry-safe rewards. Finish Raider Camp occupation, contested/expiring ownership, bounded level-based temporary Battle Power, and the separate capped Ascension bonus. Add a scheduler for event and boss state, not client-triggered reward timers.
2. **NPC-operated town shops:** reliable starter gear by class/level/slot plus basic supplies and materials, sold in credits. Player buys/sells must be atomic and server-authoritative, with verified inventory limits and balances. A disabled-by-default restock job may rotate basic stock after testing; rare boss/secret rewards remain primarily earned through gameplay. Do not confuse NPC shops with player-operated storefronts.
3. **Items, Garage and Workshop:** align item rules, safe equip/salvage/repair/enhance actions, preview-vs-combat parity, mobile UI and progression tests.
4. **PvP and rankings:** server-determined outcomes before ranked play; matchmaking, disconnect policies, rank history and anti-abuse.
5. **Guilds and territories:** membership, roles, auditable ownership transitions and NPC Dominion behavior. Simulate NPC decisions from real world state, not fabricated player activity.
6. **Local economy and world simulation:** real stock/treasury-backed orders, production/consumption, transport, upkeep, bounded NPC activity and explicit economic invariants. No cross-world trade.
7. **Premium IXC and season resets:** introduce only after legal/payments review and approved currency accounting. No autonomous real-money charges, withdrawals or premium-currency grants.
8. **Operations and release:** telemetry, error reporting, backups, moderation queues, rollback and hosted Android/desktop verification. Keep manual emergency stop, safe-mode, and read-only status dashboards.

## Autonomous world operations contract
- World jobs run server-side on an approved scheduler with an atomic unique event key per world/round/job/window. A worker must acquire a durable database claim and implement retry-safe state transitions; a pure planner alone does NOT run jobs.
- Job families: Wasteland events, NPC shop restock, NPC market orders, territory upkeep, world boss state transitions and economy integrity audits.
- **Default every job to OFF** until its handler, migrations, load controls, integration tests and operator-visible status exist.
- Store the event type, world, round, idempotency key, status, attempts, last error, start/completion time and bounded audit metadata; never log passwords or private user data.
- Verify all economic operations against actual stock and treasuries. Limit spend per job, per day and per world, and reject any negative inventory/balance or cross-world transfer.
- Permit pause, rate limit, retry, dead-letter and rollback/compensation where feasible. Design jobs to behave safely through missed schedules, duplicate deliveries, resets and crashes.
- Keep dungeon rolls, secret reveals, combat wins and rewards tied to immutable server-side run states and single-claim ledgers, not background client requests.
- Gate moderation actions, external publishing, paid services, payment processing, destructive resets and deployments behind explicit authorization.

## This branch's actual scope
Adds only a **pure deterministic job planner** and standalone Node tests. No database tables, cron trigger, NPC shop, currency movement, or scheduled event execution are added here. The next implementation milestone is a durable claim ledger and first read-only, low-risk Wastelands event handler, on a separate tested increment.
