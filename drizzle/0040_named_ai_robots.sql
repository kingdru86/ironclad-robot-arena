-- Rename only the ten server-owned ordinary AI slots. Keep their saved IDs,
-- equipment, progression, results, timestamps, and agency rivals intact.
UPDATE active_ai_pilots SET
 state=json_set(state,'$.build.name',CASE slot
  WHEN 0 THEN 'Vex Mercer' WHEN 1 THEN 'Nyla Forge'
  WHEN 2 THEN 'Kade Vector' WHEN 3 THEN 'Mara Wraith'
  WHEN 4 THEN 'Iris Cipher' WHEN 5 THEN 'Ronan Rift'
  WHEN 6 THEN 'Sera Hex' WHEN 7 THEN 'Vale Drifter'
  WHEN 8 THEN 'Nova Reaver' WHEN 9 THEN 'Orion Axiom' END),
 version=version+1
 WHERE slot BETWEEN 0 AND 9 AND json_valid(state);
--> statement-breakpoint
UPDATE hall_of_fame_entries SET character_name=(
 SELECT json_extract(a.state,'$.build.name') FROM active_ai_pilots a
 WHERE a.server_id=hall_of_fame_entries.world_id
  AND a.slot=hall_of_fame_entries.character_slot
  AND json_extract(a.state,'$.build.publicCharacterId')=hall_of_fame_entries.public_character_id)
 WHERE user_id='__ironclad_ai_pilots__' AND character_slot BETWEEN 0 AND 9
  AND EXISTS (SELECT 1 FROM active_ai_pilots a
   WHERE a.server_id=hall_of_fame_entries.world_id
    AND a.slot=hall_of_fame_entries.character_slot
    AND json_extract(a.state,'$.build.publicCharacterId')=hall_of_fame_entries.public_character_id);
