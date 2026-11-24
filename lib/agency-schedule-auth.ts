const issuer='https://token.actions.githubusercontent.com';
const audience='ironclad-agency-ai';
const repositoryId='1435429367';
const workflowRef='kingdru86/ironclad-robot-arena/.github/workflows/agency-rival-schedule.yml@refs/heads/main';
const jwksUrl=issuer+'/.well-known/jwks';

function decode(part:string):Uint8Array<ArrayBuffer> {
  if(!/^[A-Za-z0-9_-]+$/.test(part))throw Error('Invalid token encoding.');
  const raw=atob(part.replaceAll('-','+').replaceAll('_','/'));
  const bytes=new Uint8Array(raw.length);
  for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
  return bytes;
}

function object(part:string):Record<string,unknown> {
  const value=JSON.parse(new TextDecoder().decode(decode(part)));
  if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Invalid token content.');
  return value;
}

/** Verify GitHub's signed workflow identity before any unattended game mutation. */
export async function verifyAgencyScheduleToken(token:string,now=Date.now(),fetchKeys:typeof fetch=fetch):Promise<boolean> {
  try {
    if(typeof token!=='string'||token.length>16_384)return false;
    const parts=token.split('.');
    if(parts.length!==3)return false;
    const [headerPart,payloadPart,signaturePart]=parts;
    const header=object(headerPart),claims=object(payloadPart);
    const seconds=Math.floor(now/1000);
    if(header.alg!=='RS256'||typeof header.kid!=='string'||!header.kid)return false;
    if(claims.iss!==issuer||claims.aud!==audience||claims.repository_id!==repositoryId||
      claims.repository!=='kingdru86/ironclad-robot-arena'||claims.ref!=='refs/heads/main'||
      claims.workflow_ref!==workflowRef||!['schedule','workflow_dispatch'].includes(String(claims.event_name)))return false;
    if(typeof claims.iat!=='number'||typeof claims.nbf!=='number'||typeof claims.exp!=='number'||
      claims.iat>seconds+30||claims.nbf>seconds+30||claims.exp<=seconds-30||
      claims.exp-claims.iat>600||seconds-claims.iat>600)return false;
    const response=await fetchKeys(jwksUrl,{headers:{Accept:'application/json'}});
    if(!response.ok)return false;
    const keys=await response.json() as {keys?:Array<JsonWebKey & {kid?:string;alg?:string;use?:string}>};
    const key=keys.keys?.find(candidate=>candidate.kid===header.kid&&candidate.kty==='RSA'&&
      (!candidate.alg||candidate.alg==='RS256')&&(!candidate.use||candidate.use==='sig'));
    if(!key)return false;
    const publicKey=await crypto.subtle.importKey('jwk',key,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
    return await crypto.subtle.verify('RSASSA-PKCS1-v1_5',publicKey,decode(signaturePart),
      new TextEncoder().encode(headerPart+'.'+payloadPart));
  }catch{return false;}
}
