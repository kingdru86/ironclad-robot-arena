'use client';
import { useState, type FormEvent } from 'react';
import { creationClasses } from '../../../lib/character-classes';
const passiveNames: Record<string,string> = {'reactive-armor':'Reactive Armor','assault-calibration':'Assault Calibration','evasion-matrix':'Evasion Matrix'};
const skillNames: Record<string,string> = {'shock-burst':'Shock Burst','repair-pulse':'Repair Pulse','phase-drive':'Phase Drive'};
export default function CreateForm({serverId,slot}:{serverId:string;slot:number}) {
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[selectedClass,setSelectedClass]=useState<(typeof creationClasses)[number]['id']>('strength');
  const chosen=creationClasses.find(entry=>entry.id===selectedClass)??creationClasses[0];
  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();if(busy)return;
    const data=new FormData(event.currentTarget);
    setBusy(true);setError('');
    try{
      const response=await fetch('/api/characters/create',{method:'POST',body:data,credentials:'same-origin'});
      if(response.status===401){window.location.assign('/login');return;}
      if(response.status>=500)throw Error('Character storage is unavailable. Your choices are still here; please retry.');
      if(!response.ok)throw Error(await response.text()||'Creation failed. Please retry.');
      window.location.assign('/characters');
    }catch(reason){setError(reason instanceof Error?reason.message:'Unable to create your robot.');setBusy(false);}
  }
  return <form className="create-form" onSubmit={submit}>
    <input type="hidden" name="serverId" value={serverId}/>
    <input type="hidden" name="slot" value={slot}/>
    <input type="hidden" name="chassis" value="0"/>
    <fieldset disabled={busy} className="create-fields"><legend>YOUR COMBAT UNIT</legend>
      <label className="create-name" htmlFor="robot-name">Robot name<input id="robot-name" name="name" required maxLength={18} autoComplete="off" placeholder="Name your robot"/><small>1–18 characters</small></label>
      <fieldset><legend>CHOOSE A CLASS</legend><div className="create-options create-class-options">{creationClasses.map(entry=><label key={entry.id} className="create-option"><input type="radio" name="classId" value={entry.id} checked={selectedClass===entry.id} onChange={()=>setSelectedClass(entry.id)}/><strong>{entry.name}</strong><span>{entry.primary} · {entry.role}</span></label>)}</div>
        <section className="class-intel" aria-live="polite">
          <div><span className="class-intel-kicker">SELECTED CLASS</span><h2>{chosen.name}</h2><p>{chosen.summary}</p></div>
          <dl><div><dt>PRIMARY STAT</dt><dd>{chosen.primary}</dd></div><div><dt>ROLE</dt><dd>{chosen.role}</dd></div><div><dt>PASSIVE</dt><dd>{passiveNames[chosen.passive]}</dd></div><div><dt>ACTIVE SKILL</dt><dd>{skillNames[chosen.skill]}</dd></div></dl>
          <div className="class-intel-grid"><div><h3>CLASS IDENTITY</h3><p>{chosen.summary}</p></div><div><h3>STRENGTHS</h3><ul>{chosen.strengths.map(strength=><li key={strength}>{strength}</li>)}</ul></div><div><h3>PLAYSTYLE</h3><p>{chosen.style}</p></div></div>
        </section>
      </fieldset>
      <div className="create-paints"><label>Armor paint<input type="color" name="color" defaultValue="#d8c7a0"/></label><label>Accent lights<input type="color" name="accent" defaultValue="#ff6b2d"/></label></div>
      <p>Begin at level 1. Your class is permanent once this character is created. You can customize your equipment, allocated attributes and appearance later in the Garage.</p>
      {error&&<p role="alert" className="portal-error">{error}</p>}
      <button type="submit" className="portal-primary">{busy?'CREATING…':'CREATE CHARACTER →'}</button>
    </fieldset>
  </form>;
}
