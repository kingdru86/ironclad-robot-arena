export function serverModeLabel(server: { mode: 'seasonal' | 'blitz' | 'eternal'; roundNumber: number }): string {
  return server.mode === 'eternal' ? 'ETERNAL' : `${server.mode === 'seasonal' ? 'SEASON' : 'BLITZ'} (ROUND ${server.roundNumber})`;
}
