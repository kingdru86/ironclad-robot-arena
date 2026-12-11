/** Stable daily play hours for one AI pilot. No saved progression is altered. */
function hash(value) {
  let result = 2166136261;
  for (let index = 0; index < value.length; index++) {
    result = Math.imul(result ^ value.charCodeAt(index), 16777619);
  }
  return result >>> 0;
}

export function aiPlayWindow(worldId, slot, now = Date.now()) {
  if (typeof worldId !== 'string' || !worldId || !Number.isInteger(slot) || slot < 0 || slot > 15 || !Number.isFinite(now))
    throw Error('Invalid AI play window input.');
  const date = new Date(now);
  const day = date.toISOString().slice(0, 10);
  const key = `${worldId}:${slot}:${day}`;
  const durationMinutes = 180 + hash(`${key}:duration`) % 181;
  const startMinute = hash(`${key}:start`) % (1441 - durationMinutes);
  const minute = date.getUTCHours() * 60 + date.getUTCMinutes();
  return { day, durationMinutes, startMinute,
    active: minute >= startMinute && minute < startMinute + durationMinutes };
}
