import AdminSectionPage from '../admin-section-page';
import HallOfFameBackfill from './projection-backfill';
import './hall-of-fame-admin.css';

export const dynamic = 'force-dynamic';

export default function HallOfFameAdministration() {
  return <AdminSectionPage
    active="hall-of-fame"
    eyebrow="HALL OF FAME"
    title="RANKING"
    accent="OPERATIONS."
    description="Monitor and reconcile the server-owned Battle Power ranking projection without exposing private character saves."
    cards={[
      { number:'08.1', title:'Active Rankings', description:'Public Seasonal, Blitz, and Eternal Battle Power leaderboards.', status:'LIVE' },
      { number:'08.2', title:'Projection Reconciliation', description:'Safely index existing and legacy character saves in bounded batches.', status:'READY' },
      { number:'08.3', title:'Historical Archives', description:'Finalize round snapshots and browse completed Seasonal and Blitz rankings.', status:'PLANNED' },
    ]}
  ><HallOfFameBackfill /></AdminSectionPage>;
}
