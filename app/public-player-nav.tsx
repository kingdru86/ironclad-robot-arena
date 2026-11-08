import AccountActions from './account-actions';
import { getChatGPTUser } from './chatgpt-auth';

export default async function PublicPlayerNav({className,current}:{className:string;current?:'hall'|'actives'}) {
  const user=await getChatGPTUser();
  return <nav className={className} data-auth={user?'player':'guest'} aria-label={user?'Player navigation':'Public navigation'}>
    {user?<>
      <a className="public-primary-nav" href="/newspaper">NEWSPAPER</a>
      <a href="/garage">GARAGE</a>
      <a aria-current={current==='hall'?'page':undefined} href="/hall-of-fame">HOF</a>
      <a aria-current={current==='actives'?'page':undefined} href="/actives">ACTIVES</a>
      <AccountActions userId={user.userId}/>
    </>:<>
      <a href="/">HOME</a>
      <a aria-current={current==='hall'?'page':undefined} href="/hall-of-fame">HOF</a>
      <a aria-current={current==='actives'?'page':undefined} href="/actives">ACTIVES</a>
      <a href="/login">LOGIN</a>
      <a className="public-create public-primary-nav" href="/signup">CREATE YOUR ROBOT</a>
    </>}
  </nav>;
}
