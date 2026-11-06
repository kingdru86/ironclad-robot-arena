'use client';
import { useState, type FormEvent } from 'react';

const frames=[['Vanguard','Balanced armor and mobility.'],['Wraith','Light frame with greater mobility.'],['Bastion','Heavy armor with slower movement.']];
const archetypes=[
 ['strength','Juggernaut','Strength · heavy armor / frontline defense'],
 ['trojan','Ravager','Strength · dual-wield assault'],
 ['pirate','Bombardier','Strength · explosive firepower'],
 ['dragon_warrior','Drakon','Strength · chained melee strikes'],
 ['dexterity','Railgunner','Dexterity · long-range precision'],
 ['assassin','Phantom','Dexterity · close-range execution'],
 ['ninja','Specter','Dexterity · evasive toxic attacks'],
 ['windwalker','Zephyr','Dexterity · mobility and adaptive combat'],
 ['intelligence','Pyrocore','Intelligence · thermal reactor weaponry'],
 ['thunderstriker','Voltstriker','Intelligence · electrical disruption'],
 ['willpower','Aegis','Vitality · shields and field repair'],
 ['monk','Lifeforge','Vitality · repair and combat support'],
];
export default function CreateForm({serverId,slot}:{serverId:string;slot:number}) {
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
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
    <fieldset disabled={busy} className="create-fields"><legend>YOUR COMBAT UNIT</legend>
      <label className="create-name" htmlFor="robot-name">Robot name<input id="robot-name" name="name" required maxLength={18} autoComplete="off" placeholder="Name your robot"/><small>1–18 characters</small></label>
      <fieldset><legend>CHOOSE A FRAME</legend><div className="create-options">{frames.map(([name,description],index)=><label key={name} className="create-option"><input type="radio" name="chassis" value={index} defaultChecked={index===0}/><strong>{name}</strong><span>{description}</span></label>)}</div></fieldset>
      <fieldset><legend>CHOOSE YOUR PERMANENT CLASS</legend><div className="create-options">{archetypes.map(([value,name,attribute],index)=><label key={value} className="create-option"><input type="radio" name="archetype" value={value} defaultChecked={index===0}/><strong>{name}</strong><span>Primary: {attribute}</span></label>)}</div></fieldset>
      <div className="create-paints"><label>Armor paint<input type="color" name="color" defaultValue="#d8c7a0"/></label><label>Accent lights<input type="color" name="accent" defaultValue="#ff6b2d"/></label></div>
      <p>Begin at level 1. Your class is permanent once this character is created. You can customize your equipment, allocated attributes and appearance later in the Garage.</p>
      {error&&<p role="alert" className="portal-error">{error}</p>}
      <button type="submit" className="portal-primary">{busy?'CREATING…':'CREATE CHARACTER →'}</button>
    </fieldset>
  </form>;
}
