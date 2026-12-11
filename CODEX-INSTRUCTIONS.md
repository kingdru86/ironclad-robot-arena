# Codex instructions — IRONCLAD

1. Work on the **existing 2D browser game** only. Do not begin a 3D or text-based client.
2. Follow the **latest owner directive and current priority at the top** of `MASTER-CHECKLIST.md`, not older historical P0 headings. Preserve the playable beta stability gate and complete essential flows first.
3. Audit the source implementation before marking anything complete or rewriting it.
4. Preserve approved Garage, inventory, item card, Battle Power, GA, gem, set, workshop, seasonal and Eternal behavior.
5. Do not replace working authentication or storage providers without a justified requirement.
6. All important account, inventory, economy and competitive actions must be verified server-side and persisted safely.
7. Respect 18-minute warning and 20-minute inactivity logout, with server enforcement.
8. Implement small reviewable changes; run relevant unit/integration/regression tests **and** perform the mandatory real-player end-to-end Codex Probe walkthrough described at the top of `MASTER-CHECKLIST.md`. Play through user UI and legitimate game rules where access is available; never replace this with seeded-state/API-only success.
9. Update the checklist only when a feature has been verified working. Record exact Codex Probe gameplay actions, pre/post saved state, worlds/browsers exercised, live or staging build version, and any blocked/unverified paths.
10. At the end of each task, report changed files, tests performed, unresolved issues and next checklist item.
11. Never commit plaintext credentials, tokens, local .env files, build outputs or dependencies. The owner specifically authorized the Windows DPAPI encrypted Codex Probe password file under `qa/`; do not commit any other credential material. Reuse the existing non-admin Codex Probe QA account through authorized access only; do not reveal, log, rotate, or reconstruct its plaintext credentials.
   The local encrypted credential location and safe API helper are documented in `docs/QA-ACCESS.md`.
12. The full application source must be imported before attempting implementation work.
