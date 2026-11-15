import { sqliteTable, text, integer, real, index, uniqueIndex, primaryKey } from 'drizzle-orm/sqlite-core';
export const robotSaves = sqliteTable('robot_saves', {
  userId: text('user_id').primaryKey(),
  payload: text('payload').notNull(),
  revision: integer('revision').notNull().default(1),
  updatedAt: text('updated_at').notNull(),
});
export const serverRobotSaves = sqliteTable('server_robot_saves', {
  userId: text('user_id').notNull(),
  serverId: text('server_id').notNull(),
  payload: text('payload').notNull(),
  revision: integer('revision').notNull().default(1),
  updatedAt: text('updated_at').notNull(),
}, table => [
  primaryKey({ columns: [table.userId, table.serverId] }),
  index('server_robot_saves_user_idx').on(table.userId),
]);
export const serverSettings = sqliteTable('server_settings', {
  serverId: text('server_id').primaryKey(),
  number: text('number').notNull(),
  name: text('name').notNull(),
  motto: text('motto').notNull(),
  description: text('description').notNull(),
  status: text('status').notNull().default('online'),
  isOpen: integer('is_open', { mode: 'boolean' }).notNull().default(true),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  onlineSince: text('online_since'),
  updatedAt: text('updated_at').notNull(),
  updatedBy: text('updated_by').notNull(),
  mode: text('mode'),
  rateMultiplier: real('rate_multiplier'),
  durationMonths: integer('duration_months'),
  cycleStartedAt: integer('cycle_started_at'),
  cycleEndsAt: integer('cycle_ends_at'),
});
export const emptyRosterVaults = sqliteTable('empty_roster_vaults', {
  userId: text('user_id').notNull(),
  serverId: text('server_id').notNull(),
  stash: text('stash').notNull(),
  materials: text('materials').notNull(),
  updatedAt: text('updated_at').notNull(),
}, table => [primaryKey({ columns: [table.userId, table.serverId] })]);
export const playerPresence = sqliteTable('player_presence', {
  userId: text('user_id').primaryKey(),
  serverId: text('server_id'),
  lastSeen: text('last_seen').notNull(),
}, table => [index('player_presence_server_seen_idx').on(table.serverId, table.lastSeen)]);
export const playerAccounts = sqliteTable('player_accounts', {
  userId: text('user_id').primaryKey(),
  cellNumber: integer('cell_number').unique(),
  callsign: text('callsign').notNull().unique(),
  ipHash: text('ip_hash').unique(),
  serverId: text('server_id'),
  createdAt: text('created_at').notNull(),
});
export const playerActivity = sqliteTable('player_activity', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull(),
  category: text('category').notNull(),
  title: text('title').notNull(),
  detail: text('detail').notNull(),
  amount: integer('amount'),
  serverId: text('server_id'),
  pilot: integer('pilot'),
  occurredAt: text('occurred_at').notNull(),
});
export const serverAnnouncements = sqliteTable('server_announcements', {
  id: text('id').primaryKey(),
  serverId: text('server_id'),
  title: text('title').notNull(),
  body: text('body').notNull(),
  publishedAt: text('published_at').notNull(),
  publishedBy: text('published_by').notNull(),
}, table => [index('server_announcements_scope_date_idx').on(table.serverId, table.publishedAt)]);
export const friendRooms = sqliteTable('friend_rooms', {
  code: text('code').primaryKey(),
  hostId: text('host_id').notNull(),
  guestId: text('guest_id'),
  hostBuild: text('host_build').notNull(),
  guestBuild: text('guest_build'),
  guestInput: text('guest_input').notNull().default('{}'),
  state: text('state'),
  status: text('status').notNull().default('waiting'),
  updatedAt: integer('updated_at').notNull(),
  expiresAt: integer('expires_at').notNull(),
});
export const matchHistory = sqliteTable('match_history', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull(),
  serverId: text('server_id'),
  summary: text('summary').notNull(),
  replay: text('replay').notNull(),
  createdAt: text('created_at').notNull(),
  lootClaimedAt: text('loot_claimed_at'),
});
export const serverResults = sqliteTable('server_results', {
  matchId: text('match_id').primaryKey(),
  userId: text('user_id').notNull(),
  serverId: text('server_id').notNull(),
  mode: text('mode').notNull(),
  winnerIndex: integer('winner_index').notNull(),
  createdAt: text('created_at').notNull(),
}, table => [index('server_results_server_player_idx').on(table.serverId, table.userId)]);
export const combatEncounters = sqliteTable('combat_encounters', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull(),
  serverId: text('server_id').notNull(),
  pilot: integer('pilot').notNull(),
  mode: text('mode').notNull(),
  difficulty: text('difficulty').notNull(),
  enemyTier: text('enemy_tier'),
  characterName: text('character_name').notNull(),
  saveRevision: integer('save_revision').notNull(),
  startedAt: integer('started_at').notNull(),
  expiresAt: integer('expires_at').notNull(),
  completedAt: text('completed_at'),
}, table => [
  index('combat_encounters_player_time_idx').on(table.userId, table.serverId, table.startedAt),
  index('combat_encounters_expiry_idx').on(table.expiresAt),
]);
export const characterCombatRecords = sqliteTable('character_combat_records', {
  userId: text('user_id').notNull(),
  serverId: text('server_id').notNull(),
  pilot: integer('pilot').notNull(),
  encounters: integer('encounters').notNull().default(0),
  wins: integer('wins').notNull().default(0),
  losses: integer('losses').notNull().default(0),
  draws: integer('draws').notNull().default(0),
  regularKills: integer('regular_kills').notNull().default(0),
  eliteKills: integer('elite_kills').notNull().default(0),
  enhancedKills: integer('enhanced_kills').notNull().default(0),
  bossKills: integer('boss_kills').notNull().default(0),
  uberKills: integer('uber_kills').notNull().default(0),
  worldKills: integer('world_kills').notNull().default(0),
  totalDamage: real('total_damage').notNull().default(0),
  fastestVictory: real('fastest_victory'),
  updatedAt: text('updated_at').notNull(),
}, table => [
  primaryKey({columns:[table.userId,table.serverId,table.pilot]}),
  index('character_combat_records_world_wins_idx').on(table.serverId,table.wins),
]);
export const rewardClaims = sqliteTable('reward_claims', {
  matchId: text('match_id').primaryKey(),
  userId: text('user_id').notNull(),
  serverId: text('server_id').notNull(),
  pilot: integer('pilot').notNull(),
  token: text('token').notNull(),
  xp: integer('xp').notNull(),
  credits: integer('credits').notNull(),
  createdAt: text('created_at').notNull(),
});

export const playerPlayContext = sqliteTable('player_play_context', {
 userId: text('user_id').notNull(), serverId: text('server_id').notNull(),
 pilot: integer('pilot').notNull(), destination: text('destination').notNull(),
 updatedAt: text('updated_at').notNull(),
}, table => [primaryKey({columns:[table.userId,table.serverId]})]);

export const playerSessions = sqliteTable('player_sessions', {
 tokenHash: text('token_hash').primaryKey(), userId: text('user_id'),
 lastActivity: integer('last_activity').notNull(), createdAt: integer('created_at').notNull(),
 revoked: integer('revoked').notNull().default(0),
 authMethod: text('auth_method').notNull().default('chatgpt'),
});

export const playerCredentials = sqliteTable('player_credentials', {
 userId: text('user_id').primaryKey(),
 username: text('username').notNull().unique(),
 email: text('email').notNull().unique(),
 passwordSalt: text('password_salt').notNull(),
 passwordHash: text('password_hash').notNull(),
 passwordIterations: integer('password_iterations').notNull(),
 createdAt: text('created_at').notNull(),
});

export const credentialAttempts = sqliteTable('credential_attempts', {
 key: text('key').primaryKey(),
 attempts: integer('attempts').notNull(),
 windowStarted: integer('window_started').notNull(),
});

export const hallOfFameEntries = sqliteTable('hall_of_fame_entries', {
  worldId: text('world_id').notNull(),
  worldMode: text('world_mode').notNull(),
  roundNumber: integer('round_number').notNull(),
  category: text('category').notNull().default('battle_power'),
  userId: text('user_id').notNull(),
  characterSlot: integer('character_slot').notNull(),
  publicCharacterId: text('public_character_id').notNull().unique(),
  characterName: text('character_name').notNull(),
  archetype: text('archetype').notNull(),
  frame: text('frame').notNull(),
  level: integer('level').notNull(),
  rebirth: integer('rebirth').notNull(),
  battlePower: integer('battle_power').notNull(),
  calculatedAt: text('calculated_at').notNull(),
  eligible: integer('eligible', { mode: 'boolean' }).notNull().default(true),
}, table => [
  primaryKey({ columns: [table.worldId, table.userId, table.characterSlot] }),
  index('hall_of_fame_rank_idx').on(table.worldId, table.category, table.eligible, table.battlePower, table.level, table.rebirth, table.publicCharacterId),
  index('hall_of_fame_name_idx').on(table.worldId, table.characterName),
]);

export const hallOfFameArchives = sqliteTable('hall_of_fame_archives', {
  worldId: text('world_id').primaryKey(),
  worldMode: text('world_mode').notNull(),
  roundNumber: integer('round_number').notNull(),
  finalizedAt: text('finalized_at').notNull(),
  entryCount: integer('entry_count').notNull(),
});

export const adminAuditLogs = sqliteTable('admin_audit_logs', {
  id: text('id').primaryKey(),
  actorUserId: text('actor_user_id').notNull(),
  action: text('action').notNull(),
  targetType: text('target_type').notNull(),
  targetId: text('target_id'),
  serverId: text('server_id'),
  summary: text('summary').notNull(),
  occurredAt: text('occurred_at').notNull(),
}, table => [
  index('admin_audit_time_idx').on(table.occurredAt),
  index('admin_audit_actor_time_idx').on(table.actorUserId, table.occurredAt),
  index('admin_audit_action_time_idx').on(table.action, table.occurredAt),
]);

export const adminAccountNotes = sqliteTable('admin_account_notes', {
  id: text('id').primaryKey(),
  targetUserId: text('target_user_id').notNull(),
  authorUserId: text('author_user_id').notNull(),
  body: text('body').notNull(),
  createdAt: text('created_at').notNull(),
}, table => [
  index('admin_account_notes_target_time_idx').on(table.targetUserId, table.createdAt),
  index('admin_account_notes_author_time_idx').on(table.authorUserId, table.createdAt),
]);

// Persistent, server-scoped, single-writer turn-based combat sessions.
export const turnBattles = sqliteTable('turn_battles', {
 id:text('id').primaryKey(),
 userId:text('user_id').notNull(),
 serverId:text('server_id').notNull(),
 pilot:integer('pilot').notNull(),
 state:text('state').notNull(),
 version:integer('version').notNull().default(1),
 status:text('status').notNull().default('active'),
 claimedAt:text('claimed_at'),
 createdAt:text('created_at').notNull(),
 updatedAt:text('updated_at').notNull(),
},table=>[index('turn_battles_user_server_idx').on(table.userId,table.serverId,table.updatedAt)]);

export const wastelandLocations = sqliteTable('wasteland_locations',{
 id:text('id').primaryKey(),serverId:text('server_id').notNull(),
 name:text('name').notNull(),region:text('region').notNull(),kind:text('kind').notNull(),
 description:text('description').notNull(),minimumLevel:integer('minimum_level').notNull().default(1),
 discoveryChance:integer('discovery_chance').notNull().default(100),
 visibility:text('visibility').notNull().default('draft'),revealMode:text('reveal_mode').notNull().default('rumor'),
 resetMode:text('reset_mode').notNull().default('never'),
 createdAt:text('created_at').notNull(),updatedAt:text('updated_at').notNull(),createdBy:text('created_by').notNull(),
},t=>[index('wasteland_locations_server_visibility_idx').on(t.serverId,t.visibility,t.region)]);

export const wastelandDiscoveries=sqliteTable('wasteland_discoveries',{
 locationId:text('location_id').primaryKey().references(()=>wastelandLocations.id),
 serverId:text('server_id').notNull(),userId:text('user_id').notNull(),
 characterId:text('character_id').notNull(),characterName:text('character_name').notNull(),
 callsign:text('callsign').notNull(),discoveredAt:text('discovered_at').notNull(),
},t=>[index('wasteland_discoveries_server_time_idx').on(t.serverId,t.discoveredAt)]);

export const wastelandPlayerDiscoveries=sqliteTable('wasteland_player_discoveries',{
 userId:text('user_id').notNull(),serverId:text('server_id').notNull(),
 locationId:text('location_id').notNull(),characterId:text('character_id').notNull(),discoveredAt:text('discovered_at').notNull(),
},t=>[primaryKey({columns:[t.userId,t.serverId,t.locationId]})]);

export const wastelandExplorationCooldowns=sqliteTable('wasteland_exploration_cooldowns',{
 userId:text('user_id').notNull(),serverId:text('server_id').notNull(),exploredAtMs:integer('explored_at_ms').notNull(),
},t=>[primaryKey({columns:[t.userId,t.serverId]})]);

export const wastelandWorldEvents=sqliteTable('wasteland_world_events',{
 eventKey:text('event_key').primaryKey(),serverId:text('server_id').notNull(),locationId:text('location_id'),
 eventType:text('event_type').notNull(),title:text('title').notNull(),body:text('body').notNull(),
 occurredAt:text('occurred_at').notNull(),
},t=>[index('wasteland_world_events_server_time_idx').on(t.serverId,t.occurredAt)]);

export const wastelandSecretBranches=sqliteTable('wasteland_secret_branches',{
 id:text('id').primaryKey(),serverId:text('server_id').notNull(),
 parentLocationId:text('parent_location_id').notNull().references(()=>wastelandLocations.id),
 name:text('name').notNull(),kind:text('kind').notNull().default('boss'),
 room:integer('room').notNull().default(1),chanceBasisPoints:integer('chance_basis_points'),
 unlockRule:text('unlock_rule').notNull().default('room_one_clear'),
 accessRequirement:text('access_requirement').notNull().default('none'),
 enabled:integer('enabled',{mode:'boolean'}).notNull().default(false),
 revision:integer('revision').notNull().default(1),
 createdBy:text('created_by').notNull(),createdAt:text('created_at').notNull(),updatedAt:text('updated_at').notNull(),
},t=>[uniqueIndex('wasteland_secret_branches_parent_unique').on(t.parentLocationId),index('wasteland_secret_branches_parent_idx').on(t.serverId,t.parentLocationId)]);

export const wastelandSecretOutcomes=sqliteTable('wasteland_secret_outcomes',{
 branchId:text('branch_id').notNull().references(()=>wastelandSecretBranches.id),
 serverId:text('server_id').notNull(),userId:text('user_id').notNull(),
 characterId:text('character_id').notNull(),cycle:text('cycle').notNull(),
 revealed:integer('revealed',{mode:'boolean'}).notNull(),rolledAt:text('rolled_at').notNull(),
},t=>[primaryKey({columns:[t.branchId,t.serverId,t.characterId,t.cycle]}),
 index('wasteland_secret_outcomes_character_idx').on(t.userId,t.serverId,t.characterId)]);

export const wastelandDungeonLinks=sqliteTable('wasteland_dungeon_links',{
 id:text('id').primaryKey(),serverId:text('server_id').notNull(),
 sourceLocationId:text('source_location_id').notNull().references(()=>wastelandLocations.id),
 targetLocationId:text('target_location_id').notNull().references(()=>wastelandLocations.id),
 chanceBasisPoints:integer('chance_basis_points'),enabled:integer('enabled',{mode:'boolean'}).notNull().default(false),
 revision:integer('revision').notNull().default(1),createdBy:text('created_by').notNull(),
 createdAt:text('created_at').notNull(),updatedAt:text('updated_at').notNull(),
},t=>[uniqueIndex('wasteland_dungeon_links_source_unique').on(t.sourceLocationId),
 index('wasteland_dungeon_links_target_idx').on(t.serverId,t.targetLocationId)]);

export const wastelandDungeonLinkOutcomes=sqliteTable('wasteland_dungeon_link_outcomes',{
 linkId:text('link_id').notNull().references(()=>wastelandDungeonLinks.id),serverId:text('server_id').notNull(),
 userId:text('user_id').notNull(),characterId:text('character_id').notNull(),cycle:text('cycle').notNull(),
 revealed:integer('revealed',{mode:'boolean'}).notNull(),rolledAt:text('rolled_at').notNull(),
},t=>[primaryKey({columns:[t.linkId,t.serverId,t.characterId,t.cycle]}),
 index('wasteland_dungeon_link_outcomes_character_idx').on(t.userId,t.serverId,t.characterId)]);

export const wastelandSecretCaches=sqliteTable('wasteland_secret_caches',{
 id:text('id').primaryKey(),serverId:text('server_id').notNull(),
 locationId:text('location_id').notNull().references(()=>wastelandLocations.id),
 chanceBasisPoints:integer('chance_basis_points'),scrapAmount:integer('scrap_amount'),
 grantEquipment:integer('grant_equipment',{mode:'boolean'}).notNull().default(false),
 enabled:integer('enabled',{mode:'boolean'}).notNull().default(false),revision:integer('revision').notNull().default(1),
 createdBy:text('created_by').notNull(),createdAt:text('created_at').notNull(),updatedAt:text('updated_at').notNull(),
},t=>[uniqueIndex('wasteland_secret_caches_location_unique').on(t.locationId)]);

export const wastelandSecretCacheOutcomes=sqliteTable('wasteland_secret_cache_outcomes',{
 cacheId:text('cache_id').notNull().references(()=>wastelandSecretCaches.id),serverId:text('server_id').notNull(),
 userId:text('user_id').notNull(),characterId:text('character_id').notNull(),cycle:text('cycle').notNull(),
 revealed:integer('revealed',{mode:'boolean'}).notNull(),scrapAwarded:integer('scrap_awarded').notNull().default(0),
 equipmentItemId:text('equipment_item_id'),equipmentName:text('equipment_name'),
 rolledAt:text('rolled_at').notNull(),
},t=>[primaryKey({columns:[t.cacheId,t.serverId,t.characterId,t.cycle]}),
 index('wasteland_secret_cache_outcomes_character_idx').on(t.userId,t.serverId,t.characterId)]);

export const wastelandDungeonObjectives=sqliteTable('wasteland_dungeon_objectives',{
 serverId:text('server_id').notNull(),locationId:text('location_id').notNull().references(()=>wastelandLocations.id),
 userId:text('user_id').notNull(),characterId:text('character_id').notNull(),cycle:text('cycle').notNull(),
 objective:text('objective').notNull(),earnedAt:text('earned_at').notNull(),
},t=>[primaryKey({columns:[t.serverId,t.locationId,t.characterId,t.cycle,t.objective]}),
 index('wasteland_dungeon_objectives_character_idx').on(t.userId,t.serverId,t.characterId)]);
