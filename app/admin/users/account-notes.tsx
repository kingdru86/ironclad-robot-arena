'use client';
import { useState } from 'react';
import type { AdminAccountNote } from '../../../lib/admin-users';
import './account-notes.css';
type ApiResult={error?:string;note?:AdminAccountNote;deleted?:string};
export default function AccountNotes({targetUserId,initialNotes}:{targetUserId:string;initialNotes:AdminAccountNote[]}){
  const[notes,setNotes]=useState(initialNotes),[body,setBody]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
  async function request(method:'POST'|'DELETE',payload:object){const response=await fetch('/api/admin/users/notes',{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});const data=await response.json() as ApiResult;if(!response.ok)throw new Error(data.error||'Account note request failed.');return data;}
  async function addNote(event:React.FormEvent){event.preventDefault();setBusy(true);setMessage('');try{const data=await request('POST',{targetUserId,body});if(!data.note)throw new Error('The saved note was not returned.');setNotes(current=>[data.note!,...current]);setBody('');setMessage('Note saved.');}catch(error){setMessage(error instanceof Error?error.message:'Could not save note.');}finally{setBusy(false);}}
  async function removeNote(id:string){if(!confirm('Remove this administrative note?'))return;setBusy(true);setMessage('');try{await request('DELETE',{id});setNotes(current=>current.filter(note=>note.id!==id));setMessage('Note removed.');}catch(error){setMessage(error instanceof Error?error.message:'Could not remove note.');}finally{setBusy(false);}}
  return <section className="admin-account-notes"><strong>PRIVATE ADMINISTRATIVE NOTES</strong><form onSubmit={addNote}><textarea value={body} onChange={event=>setBody(event.target.value)} minLength={3} maxLength={1000} placeholder="Record support or moderation context. Never enter passwords or authentication secrets." required/><button type="submit" disabled={busy}>{busy?'SAVING…':'ADD NOTE'}</button></form>{message&&<p role="status">{message}</p>}<div>{notes.length?notes.map(note=><article key={note.id}><p>{note.body}</p><footer><span>{note.authorCallsign??note.authorUserId} · {new Date(note.createdAt).toLocaleString()}</span><button type="button" onClick={()=>removeNote(note.id)} disabled={busy}>REMOVE</button></footer></article>):<p>No administrative notes.</p>}</div></section>;
}
