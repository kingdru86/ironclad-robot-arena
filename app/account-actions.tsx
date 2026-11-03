import { isAdministrator } from '../lib/admin';
import { chatGPTSignOutPath } from './chatgpt-auth';

export default function AccountActions({ userId, className }: { userId: string; className?: string }) {
  return <>
    {isAdministrator(userId) && <a className={className} href="/admin">ADMIN</a>}
    <a className={className} href={chatGPTSignOutPath('/')} target="_top">SIGN OUT</a>
  </>;
}
