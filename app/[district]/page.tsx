import { notFound } from 'next/navigation';
import GamePortal from '../game-portal';
import { gameDestinations } from '../../lib/game-destinations';

export const dynamic = 'force-dynamic';

export default async function District({ params }: { params: Promise<{ district: string }> }) {
  const { district } = await params;
  const view = Object.hasOwn(gameDestinations, district) ? gameDestinations[district] : null;
  if (!view) notFound();
  return <GamePortal view={view} />;
}
