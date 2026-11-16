type Build = Record<string, any>;
export type Vault = { stash: unknown[]; materials: { scrap: number }; materialItems: unknown[] };

export function rosterFromPayload(payload: string | null): (Build | null)[] {
  const parsed = payload ? JSON.parse(payload) : [];
  if (!Array.isArray(parsed) || parsed.length > 3) throw new Error('Invalid character roster.');
  return parsed;
}

export function firstFreeSlot(roster: (Build | null)[]): number {
  return [0, 1, 2].find(slot => !roster[slot]) ?? -1;
}

export function vaultFrom(build: Build | null | undefined): Vault {
  const inventory = build?.inventoryV2;
  return { stash: Array.isArray(inventory?.stash) ? inventory.stash : [], materials: inventory?.materials && Number.isInteger(inventory.materials.scrap) ? inventory.materials : { scrap: 0 }, materialItems: Array.isArray(inventory?.materialItems) ? inventory.materialItems : [] };
}

export function putVault(build: Build, vault: Vault) {
  build.inventoryV2 ??= { version: 2, items: [], equipped: {}, prunedStatic: true };
  build.inventoryV2.stash = vault.stash;
  build.inventoryV2.materials = vault.materials;
  build.inventoryV2.materialItems = vault.materialItems;
}

export function createInSlot(roster: (Build | null)[], slot: number, build: Build, heldVault?: Vault): (Build | null)[] {
  if (!Number.isInteger(slot) || slot < 0 || slot > 2 || roster[slot]) throw new Error('Choose an empty character slot.');
  const next = [...roster];
  const priorFirst = next.findIndex(Boolean);
  next[slot] = build;
  if (priorFirst < 0 && heldVault) putVault(build, heldVault);
  else if (priorFirst >= 0 && slot < priorFirst) {
    putVault(build, vaultFrom(next[priorFirst]));
    if (next[priorFirst]?.inventoryV2) {
      delete next[priorFirst].inventoryV2.stash;
      delete next[priorFirst].inventoryV2.materials;
      delete next[priorFirst].inventoryV2.materialItems;
    }
  }
  return next;
}

export function deleteFromSlot(roster: (Build | null)[], slot: number): { roster: (Build | null)[]; heldVault: Vault | null } {
  if (!Number.isInteger(slot) || slot < 0 || slot > 2 || !roster[slot]) throw new Error('Character not found.');
  const next = [...roster];
  const previousFirst = next.findIndex(Boolean);
  const vault = previousFirst === slot ? vaultFrom(next[slot]) : null;
  next[slot] = null;
  const newFirst = next.findIndex(Boolean);
  if (vault && newFirst >= 0) putVault(next[newFirst]!, vault);
  while (next.at(-1) === null) next.pop();
  return { roster: next, heldVault: newFirst < 0 ? vault : null };
}
