export const WARNING_MS = 18 * 60 * 1000;
export const EXPIRY_MS = 20 * 60 * 1000;
export function idleState(lastActivity, now) {
  const elapsed = Math.max(0, now - lastActivity);
  return { warning: elapsed >= WARNING_MS, expired: elapsed >= EXPIRY_MS, remaining: Math.max(0, EXPIRY_MS - elapsed) };
}
export function meaningfulActivity(event) {
  return event.isTrusted === true && (event.type === 'pointerdown' || (event.type === 'keydown' && !event.repeat && !['Shift','Control','Alt','Meta','CapsLock'].includes(event.key)));
}
