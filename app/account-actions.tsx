import { hasAdminPermission } from '../lib/admin';
import { chatGPTSignOutPath } from './chatgpt-auth';

export default function AccountActions({ userId, className, showAdmin = true }: { userId: string; className?: string; showAdmin?: boolean }) {
  return <>
    {showAdmin && hasAdminPermission(userId,'access_admin') && <a className={className} href="/admin">ADMIN</a>}
    <a className={className} href={chatGPTSignOutPath('/')} target="_top">SIGN OUT</a>
  </>;
}
