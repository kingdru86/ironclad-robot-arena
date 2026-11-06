# Codex instructions — IRONCLAD

1. Work on the **existing 2D browser game** only. Do not begin a 3D or text-based client.
2. Work from `MASTER-CHECKLIST.md`, starting with **CURRENT DEVELOPMENT PRIORITY — FOUNDATION CORRECTION (P0)**: playable classes, attributes, level progression, item generation/equipment and saved stat/combat correctness. Resume session refinements and later phases after P0 acceptance tests pass.
3. Audit the source implementation before marking anything complete or rewriting it.
4. Preserve approved Garage, inventory, item card, Battle Power, GA, gem, set, workshop, seasonal and Eternal behavior.
5. Do not replace working authentication or storage providers without a justified requirement.
6. All important account, inventory, economy and competitive actions must be verified server-side and persisted safely.
7. Respect 18-minute warning and 20-minute inactivity logout, with server enforcement.
8. Implement small reviewable changes; test the changed behavior and run relevant regression tests.
9. Update the checklist only when a feature has been verified working.
10. At the end of each task, report changed files, tests performed, unresolved issues and next checklist item.
11. Never commit credentials, tokens, local .env files, build outputs or dependencies.
12. The full application source must be imported before attempting implementation work.
