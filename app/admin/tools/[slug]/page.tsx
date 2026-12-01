import Link from 'next/link';
import { notFound } from 'next/navigation';
import AdminSectionPage from '../../admin-section-page';
import type { AdminSection } from '../../admin-sidebar';

export const dynamic = 'force-dynamic';

type Tool = {
  title: string; description: string; active: AdminSection;
  destination: string; destinationLabel: string; steps: string[];
};
const tools: Record<string, Tool> = {
  'bank-logs': { title:'BANK TRANSFER LOGS',active:'activity',description:'Inspect vault and transfer history when supported by the event ledger.',destination:'/admin/activity',destinationLabel:'Open recorded player activity',steps:['Implement bank-specific transaction search and retention rules.','Show precise world and character scope and amounts, preserving private account data.'] },
  'system-events': { title:'SYSTEM EVENTS',active:'activity',description:'Inspect server health, job errors and background maintenance history.',destination:'/admin/activity',destinationLabel:'Open existing activity and audit logs',steps:['Collect scheduler, save, migration and server failure events safely.','Restrict sensitive operational details to authorized administrators.'] },
  'staff-roles': { title:'STAFF ROLES',active:'users', description:'Review staff assignments and permission policy.',destination:'/admin/users',destinationLabel:'Open player directory',steps:['Current production permissions use owner-only server allowlisting.','Read-only staff role listing and assignments must be built with server-verified permissions.'] },
  'staff-access': { title:'STAFF ACCESS',active:'users',description:'Grant, revoke and audit staff privileges.',destination:'/admin/activity',destinationLabel:'Open administrator audit log',steps:['Implement role assignments and independent granular grants.','Prevent staff from granting permissions greater than their own.','Record actor, change, reason and target in an audit trail.'] },
  'user-inventory': { title:'USER INVENTORY',active:'users',description:'Inspect and eventually correct the player and AI inventories.',destination:'/admin/users',destinationLabel:'Find a player or AI pilot',steps:['Choose a specific world and robot first.','Read real saved backpacks, equipment, materials and vault state.','Enable edited inventory only with revision checks, equipment validation and audited corrections.'] },
  'user-stats': { title:'PLAYER STATS & EQUIPMENT',active:'users',description:'Edit progression, attributes and equipment with BP recalculation.',destination:'/admin/users',destinationLabel:'Find a player or AI pilot',steps:['Choose the account, world and character.','Validate class, level, rebirth, stat budget and item ownership.','Recalculate Battle Power and refresh current HOF rankings after an audited save.'] },
  'ai-behavior': { title:'AI BEHAVIOR',active:'users',description:'Customize the autonomous pilots through sliders and bounded rules.',destination:'/admin/users?type=ai',destinationLabel:'Open AI bot directory',steps:['Configure each AI independently by world.','Add aggression, ambition, risk, activity and economy sliders, plus saved presets.','Validate structured instructions and coordinate writes with the AI tick scheduler.'] },
  'item-create': { title:'CREATE ITEM',active:'items',description:'Create validated item templates and equipment.',destination:'/admin/items',destinationLabel:'Open existing item operations',steps:['Use the shared item generator and equipment schema.','Validate rarity, affixes, gems, class restrictions, capacity and unique item IDs.','Create templates separately from player item grants; audit all transfers.'] },
  'item-edit': { title:'EDIT ITEM',active:'items',description:'Modify item templates and specific owned item instances.',destination:'/admin/items',destinationLabel:'Open existing item operations',steps:['Find the template or owned item.','Use safe revision and ownership checks when editing a saved inventory.','Revalidate equips and Battle Power before applying changes.'] },
  'item-types': { title:'ITEM TYPES & RARITIES',active:'items',description:'Manage rarity, affix and item-category rules.',destination:'/admin/items',destinationLabel:'Open item operations',steps:['Expose current item-engine definitions as read-only data first.','Introduce typed overrides with simulation and rollback before any balance change.'] },
  'enemies': { title:'ENEMIES & BOSSES',active:'servers',description:'Manage PvE enemy templates and future world bosses.',destination:'/admin/wastelands',destinationLabel:'Open Wastelands management',steps:['List actual supported enemy tiers and region encounters.','Safely adjust encounter weights, abilities and difficulty with tests.','World-boss design is not yet live and must remain explicitly separate.'] },
  'shops': { title:'SHOPS & STOCK',active:'items',description:'Manage supported NPC inventory, vendor values and market stock.',destination:'/admin/items',destinationLabel:'Open item operations',steps:['Start with NPC vendor definitions that already exist.','Add safe price and stock edits with consistent world-based economic scaling.','Player-to-player markets remain a separate future system.'] },
  'round-control': { title:'ROUND CONTROL',active:'settings',description:'Schedule and inspect Seasonal and Blitz round transitions.',destination:'/admin/settings',destinationLabel:'Open system settings',steps:['Expose active per-world cycle data and projected rollover time.','Require an explicit dry run, approval and archival before a destructive rollover.','Eternal must never reset automatically.'] },
};

export default async function AdminToolSetup({params}:{params:Promise<{slug:string}>}) {
  const {slug}=await params;
  const tool=tools[slug];
  if(!tool)notFound();
  return <AdminSectionPage active={tool.active} eyebrow="ADMIN TOOL" title={tool.title.split(' ')[0]} accent={tool.title.split(' ').slice(1).join(' ')||'SETUP'}
    description={tool.description}
    cards={[{number:'SETUP',title:'Module preparation',description:'This administration destination is connected. Its write operations have not yet been implemented.',status:'NOT ACTIVE'}]}>
    <section className="admin-tool-setup">
      <h2>Available now</h2>
      <p>Use the existing operational management page while this tool is being developed.</p>
      <Link href={tool.destination}>{tool.destinationLabel} →</Link>
      <h2>Required before enabling this tool</h2>
      <ol>{tool.steps.map(step=><li key={step}>{step}</li>)}</ol>
      <p>No account, item, player economy or game records are modified on this page.</p>
    </section>
  </AdminSectionPage>;
}
