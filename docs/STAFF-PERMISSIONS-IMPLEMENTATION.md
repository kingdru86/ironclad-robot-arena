# Staff panel — implementation contract (2026-12-14)

Status: design and source audit; no production authorization change. Branch: development/staff-panel.

## Scope and sequence
1. Staff ranks and permissions, then player/character edits, items, world tools and logs.
2. AI behavior and creation are deferred until the final game development phase. Preserve existing scheduler and saves.
3. Keep existing dark MCCodes-inspired staff navigation and authentication.

## Rank storage
Use additive D1/SQLite migrations; retain all existing player records. The four default ranks have stable IDs owner, administrator, moderator and support. Default ranks cannot be deleted; custom rank IDs are generated server-side and independent of display names. Rank names are trimmed, nonempty, length-limited and unique case-insensitively. Store a validated optional display color, revision, and timestamps. Persist a normalized permission mapping per rank, and one rank assignment per existing human account (user_id primary key). Foreign keys restrict deletion of assigned ranks. The owner row represents the server-managed owner authority, not a grantable database assignment. Default non-owner permissions are editable by trusted owner and must not silently grant unfinished operations; the UI must expose the actual allowed operations. No arbitrary limit on custom ranks.

## Authorization integration
Current lib/admin.ts uses synchronous owner-only checks for 11 permissions. Keep the existing ADMIN_USER_IDS and ADMIN_OWNER_USER_ID as protected owner authority, including the existing production owner. Never accept owner grants from database assignments or client inputs. Keep a synchronous trusted-owner predicate separate from a new asynchronous request-scoped staff resolver. Resolve the current authenticated user once, read the assigned rank and permissions from D1, deny by default for missing/invalid permissions or unavailable database, and preserve owner emergency access. Do not reuse the old synchronous function name with an asynchronous return until every call site and test is migrated: a Promise is truthy and can accidentally bypass existing guards. Audit every server page, API handler, account navigation and administrative operation, not merely the sidebar. Treat access_admin as an explicit prerequisite for non-owner access. Keep manage_staff and sensitive owner-only operations restricted to trusted owners even if a forged rank permission contains them. Split account note access from moderation and item grant from item editing before delegating broad permissions. Review data exposure from nested page components and status endpoints. Do not grant the existing test-item or named-owner grant endpoints to lower ranks without a dedicated review.

## Staff interface
Staff Ranks: display default and custom ranks and assignment counts. Create Rank: name, color and granular available permissions. Edit Rank: show revision, previous permissions and confirmation. Manage Staff: search registered accounts by the existing directory; assign or revoke a non-owner rank and display effective access. Audit Logs: filter rank creation, edits, deletion, assignments and revocations. No fake save controls. Hide unavailable actions, but always enforce access on the server.

## Mutation contract
Use authenticated owner-only endpoints, exact-origin validation, JSON schema validation, parameterized SQL, bounded input and atomic D1 batches. Require a reason and expected revision for edits/deletes and assignment changes. Reject assigning unknown accounts/ranks, owner targets, owner ranks, duplicate names, unknown permissions and stale revisions. Delete only custom unassigned ranks. Record actor, target, previous/new rank or permissions, reason, timestamp and revision in audit records committed with the mutation. Existing adminAuditStatement supports conditional audit inserts; audit action whitelist and filtering need extension. Never expose credentials or session secrets. Re-resolve permissions on subsequent requests so revocations take effect without logout; avoid shared permission caching.

## Source audit
- lib/admin.ts: current owner-only synchronous authority.
- db/schema.ts and drizzle/: D1 SQLite persistence; inspect migration journal and actual migration files (journal currently ends at 0034 but SQL files extend through 0040). Reconcile migration tooling before adding a new runtime migration.
- app/admin/admin-sidebar.tsx and app/admin/admin-section-page.tsx: current navigation and module-level guard.
- app/admin/tools/[slug]/page.tsx and lib/admin-tool-data.ts: current read-only staff placeholders.
- lib/admin-audit.ts: existing action whitelist and batched audit helper.
- scripts/test-admin.mjs: existing in-memory SQLite and authorization regressions, currently expects synchronous owner checks.
- scripts/docker-start.mjs: applies SQL migrations to persisted local D1 before launching the worker; preserve its existing behavior for development, review demo authentication configuration before public deployment.

## Verification gate
Run migration on existing data and fresh DB; verify four ranks are present and rerunning deployment preserves changes. Exercise create/edit/delete, assigned-rank rejection, duplicate names, stale edits, invalid permissions, owner protection, ordinary account denial, cross-origin rejection, rollback on audit failure, direct API calls after revocation, and staff navigation on desktop/mobile. Confirm every permission call site awaits the correct authorization check. Run existing admin regression suite, lint, typecheck and production build. Perform authenticated owner smoke testing and ordinary Codex Probe gameplay according to MASTER-CHECKLIST.md; no privileged grants or resets to manufacture QA results.

## Current blocker
Full repository clone/build is not available in this chat runtime (GitHub network resolution failed); individual files are readable through GitHub connector. CODEX-INSTRUCTIONS.md requires full source import before implementation. This contract records the first increment without changing runtime authorization. No build, deployment or gameplay test is claimed.
