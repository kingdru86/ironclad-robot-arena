import { getChatGPTUser } from '../../../chatgpt-auth';
import { hasAdminPermission } from '../../../../lib/admin';
import { getAdminStatus } from '../../../../lib/admin-status';

export const dynamic = 'force-dynamic';
const headers = { 'Cache-Control': 'private, no-store', 'Vary': 'oai-authenticated-user-id' };
export async function GET() {
  const user = await getChatGPTUser();
  if (!user) return Response.json({ error:'Sign in required.' }, { status:401, headers });
  if (!hasAdminPermission(user.userId,'access_admin')) return Response.json({ error:'Administrator access required.' }, { status:403, headers });
  try { return Response.json(await getAdminStatus(), { headers }); }
  catch { return Response.json({ error:'Status unavailable.' }, { status:503, headers }); }
}
