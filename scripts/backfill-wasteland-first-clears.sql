-- Idempotent public first-clear reconciliation. Review against a backup before
-- running on a hosted D1 database. Existing battle and save records are read only.
INSERT INTO wasteland_world_events(event_key,server_id,location_id,event_type,title,body,occurred_at)
SELECT 'first-clear:' || ranked.location_id,ranked.server_id,ranked.location_id,
 'first_clear',
 CASE ranked.kind WHEN 'raider-camp' THEN 'FIRST CAMP CLEAR' ELSE 'FIRST DUNGEON CLEAR' END,
 COALESCE(NULLIF(substr(ranked.character_name,1,18),''),'A pilot') ||
 CASE ranked.kind WHEN 'raider-camp' THEN ' claimed the first Raider Camp clear on this world.'
 ELSE ' claimed the first dungeon clear on this world.' END,
 ranked.claimed_at
FROM (
 SELECT b.server_id,l.id AS location_id,l.kind,b.claimed_at,
  json_extract(b.state,'$.player.name') AS character_name,
  ROW_NUMBER() OVER (PARTITION BY l.id ORDER BY b.claimed_at,b.id) AS first_rank
 FROM turn_battles b JOIN wasteland_locations l
  ON l.id=json_extract(b.state,'$.locationId') AND l.server_id=b.server_id
 WHERE b.status='finished' AND b.claimed_at IS NOT NULL
  AND json_extract(b.state,'$.outcome')='victory'
  AND l.kind IN ('raider-camp','dungeon') AND l.reveal_mode!='secret'
  AND ((l.kind='raider-camp' AND CAST(json_extract(b.state,'$.campStage') AS INTEGER)=2)
    OR (l.kind='dungeon' AND CAST(json_extract(b.state,'$.dungeonStage') AS INTEGER)=2))
) ranked
WHERE ranked.first_rank=1
ON CONFLICT(event_key) DO UPDATE SET
 body=excluded.body,occurred_at=excluded.occurred_at
WHERE excluded.occurred_at<wasteland_world_events.occurred_at;
