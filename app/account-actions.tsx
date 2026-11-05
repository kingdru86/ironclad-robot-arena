import { hasAdminPermission } from '../lib/admin';
import { chatGPTSignOutPath } from './chatgpt-auth';

export default function AccountActions({ userId, className }: { userId: string; className?: string }) {
  return <>
    {hasAdminPermission(userId,'access_admin') && <a className={className} href="/admin">ADMIN</a>}
    <a className={className} href={chatGPTSignOutPath('/')} target="_top">SIGN OUT</a>
  </>;
}
