# Dungeon clues and guardian keys (beta)

Migration `0034_wasteland_dungeon_objectives.sql` adds a private objective ledger and an optional `access_requirement` to secret boss configuration. Existing branches default to `none`, preserving their current entry behavior. No branch is enabled or given a discovery chance by this migration.

A claimed first-room victory on the Conduit route earns `conduit_clue`. A claimed guardian victory earns `guardian_key`. The objectives are written in the same D1 batch as the ordinary battle reward and are unique by world, dungeon, persistent character ID, replay cycle, and objective. A defeat, retreat, unclaimed victory, repeated claim, different character, slot reuse, or expired cycle cannot grant or reuse one. Perimeter clears do not earn a Conduit clue.

Staff with Wastelands permission can choose `none`, `conduit_clue`, or `guardian_key` as a secret boss entry requirement. The room-one discovery chance remains independent: a branch can be revealed while its entrance stays sealed. The selected character's Discovered Locations card shows earned objectives and whether the revealed chamber is ready. The battle start API checks the saved objective again; browser-submitted claims are ignored. Once player discovery outcomes exist, staff cannot change that branch's access requirement, including through a concurrent edit.

This is the first objective rule set. Clue items, consumable keys, multi-step puzzles, other room objectives, and signed-in hosted/mobile testing remain open. No new XP, credit, item, Battle Power, or drop amount is introduced.
