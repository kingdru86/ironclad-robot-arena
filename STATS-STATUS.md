# Character stats: implementation status

## Active and obtainable

Strength, Intelligence, Willpower, Dexterity; maximum life, level/rebirth scaling, armor, toughness, movement speed; weapon damage, attack interval/speed, critical chance/damage, dodge, damage reduction, healing, energy regeneration and Overpower. Existing attribute/legacy gear sources remain available; newly generated gear now has 18 more affix types (see BALANCE.md).

This pass connects equipment sources, actual combat and comparisons for block chance (fixed 35% block mitigation), cooldown reduction, maximum energy, energy cost reduction, energy generation, life on hit, life on kill, thorns, Lucky Hit bonus and Vulnerable damage. New drops contain 0/1/2/3/5 eligible natural affixes by rarity. A versioned one-time rebalance migrates older equipment and preserves original stats; subsequent refreshes do not reroll items.

## Partial systems

- Physical/lightning attacks are active. Six resistance types are calculated and displayed; fire/cold/poison/shadow attack and status-effect libraries are not implemented.
- Lucky Hit modifies Lucky Repair and the existing Void Dominion proc. There is no general library of item-specific Lucky Hit effects yet.
- Overpower has a fixed 3% chance and existing life/Willpower scaling. No player Fortify resource or Fortify scaling yet.
- Shields exist on skills/enemies. General barrier generation/duration bonuses are not yet gear stats.
- Vulnerable and slowing are active. Crowd-control duration, resistance, immunity and boss stagger are not complete.
- Active skills have cooldowns and existing effects; full skill ranks, skill trees, energy costs for all skills, and passive trees remain open.
- Base attributes work, but new rolled Strength/Intelligence/Willpower/Dexterity affixes still need their own balance definitions.

## Still missing

- Fire, cold, poison and shadow damage builds; burning, poison, bleed and other damage-over-time effects.
- Fortify and its interactions with damage reduction and Overpower.
- Barrier-generation bonuses, life regeneration per second, and healing received as a distinct stat.
- Crowd-control resistance/duration and boss stagger.
- Conditional damage categories: close/distant, injured/healthy, elite/boss, controlled targets and damage-over-time bonuses.
- Skill ranks, skill-specific affixes, elemental skill trees, resource-on-kill and on-hit energy effects.
- Offensive/defensive/utility gem stat curves and material-based gem progression.
- Full server-authoritative combat and competitive balance validation.

These remain separate implementation work. Displaying a resistance category is not evidence that its attacks and status effects already exist.
