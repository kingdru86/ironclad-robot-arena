// Transport only the chosen character and the server-shared vault, never sibling gear.
export function characterPayload(builds, pilot) {
  if (!Number.isInteger(pilot) || pilot < 0 || pilot > 2 || !builds[pilot]) throw new Error('Select an existing character.');
  const bank = builds.find(Boolean)?.inventoryV2;
  return { build: builds[pilot], pilot, sharedBank: { stash: bank?.stash || [], materials: bank?.materials || { scrap: 0 }, materialItems: bank?.materialItems || [] } };
}
