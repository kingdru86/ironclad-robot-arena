'use client';
import { useState, type FormEvent } from 'react';

const frames=[['Vanguard','Balanced armor and mobility.'],['Wraith','Light frame with greater mobility.'],['Bastion','Heavy armor with slower movement.']];
const archetypes=[['strength','Juggernaut','Strength'],['intelligence','Arcanist','Intelligence'],['willpower','Warden','Willpower'],['dexterity','Stalker','Dexterity']];
const attributes=['strength','intelligence','willpower','dexterity'] as const;
type Attribute=typeof attributes[number];
const base=10,creationCap=20,points=30;
const initial:Record<Attribute,number>={strength:8,intelligence:8,willpower:7,dexterity:7};

export default function CreateForm({serverId,slot}:{serverId:string;slot:number}) {
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  const [allocation,setAllocation]=useState<Record<Attribute,number>>(initial);
  const spent=attributes.reduce((sum,key)=>sum+allocation[key],0);
  const remaining=points-spent;
  function change(key:Attribute,delta:number){
    setAllocation(current=>{
      const used=attributes.reduce((sum,item)=>sum+current[item],0);
      const next=current[key]+delta;
      if(next<0||next>creationCap-base||(delta>0&&used>=points))return current;
      return {...current,[key]:next};
    });
  }
  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();if(busy)return;
    if(remaining!==0){setError('Allocate exactly 30 attribute points before creating your robot.');return;}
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
      <fieldset><legend>CHOOSE AN ARCHETYPE</legend><div className="create-options">{archetypes.map(([value,name,attribute],index)=><label key={value} className="create-option"><input type="radio" name="archetype" value={value} defaultChecked={index===0}/><strong>{name}</strong><span>Primary attribute: {attribute}</span></label>)}</div></fieldset>
      <fieldset className="create-attributes"><legend>ALLOCATE 30 ATTRIBUTE POINTS</legend>
        <p>Each point adds +1. All attributes start at 10 and cannot exceed 20 during creation. Equipment bonuses do not count against this cap.</p>
        <strong role="status" aria-live="polite">{remaining} / {points} points remaining</strong>
        {attributes.map(key=><div className="create-attribute" key={key}>
          <label htmlFor={`attribute-${key}`}>{key[0].toUpperCase()+key.slice(1)}</label>
          <input type="hidden" id={`attribute-${key}`} name={`attribute_${key}`} value={allocation[key]}/>
          <div className="create-attribute-controls">
            <button type="button" aria-label={`Remove one ${key} point`} disabled={allocation[key]===0} onClick={()=>change(key,-1)}>−</button>
            <output aria-label={`${key} attribute value`}>{base+allocation[key]}</output>
            <button type="button" aria-label={`Add one ${key} point`} disabled={allocation[key]>=creationCap-base||remaining===0} onClick={()=>change(key,1)}>+</button>
          </div>
        </div>)}
      </fieldset>
      <div className="create-paints"><label>Armor paint<input type="color" name="color" defaultValue="#d8c7a0"/></label><label>Accent lights<input type="color" name="accent" defaultValue="#ff6b2d"/></label></div>
      <p>Begin at level 1 with your allocated attributes. Reallocate within your saved point budget from the Garage after creation.</p>
      {error&&<p role="alert" className="portal-error">{error}</p>}
      <button type="submit" className="portal-primary" disabled={remaining!==0}>{busy?'CREATING…':'CREATE CHARACTER →'}</button>
    </fieldset>
  </form>;
}
