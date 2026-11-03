export function applyServerRate<T extends { xp: number; credits: number }>(rewards: T, multiplier: number): T {
  if (multiplier !== 1 && multiplier !== 4.5) throw new Error('Invalid server reward rate.');
  const xp = Math.round(rewards.xp * multiplier), credits = Math.round(rewards.credits * multiplier);
  if (!Number.isSafeInteger(xp) || !Number.isSafeInteger(credits)) throw new Error('Reward exceeds the supported range.');
  return { ...rewards, xp, credits };
}
