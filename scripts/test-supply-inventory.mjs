import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';

const listeners = {};
const elements = [];
const element = () => ({
  dataset: {},
  hidden: false,
  setAttribute() {},
  addEventListener(name, handler) { this.listeners ??= {}; this.listeners[name] = handler; },
  querySelector(selector) {
    if (selector === 'header') return {after() {}};
    return {textContent: ''};
  },
  querySelectorAll() { return []; },
  append() {},
});
const armory = element();
const kit = {name:'Repair Kit',category:'consumables',description:'Restores armor.',itemLevel:1,quantity:3,maxStack:99,stats:{repair:25}};
const cell = {name:'Energy Cell',category:'consumables',description:'Restores energy.',itemLevel:1,quantity:2,maxStack:99,stats:{energy:20}};
const scrap = {name:'Scrap',category:'materials',description:'Crafting material.',itemLevel:1,quantity:7,maxStack:999,stats:{value:1}};
const context = {
  document:{
    createElement(tag) { const el=element(); el.tag=tag; elements.push(el); if(tag==='dialog'){el.showModal=()=>{el.open=true};el.close=()=>{el.open=false};} return el; },
    body:{append() {}},
    addEventListener(name, handler) { listeners[name]=handler; },
    dispatchEvent() {},
  },
  $:id=>id==='armory'?armory:null,
  builds:[{name:'ATLAS',inventoryV2:{items:[],consumableItems:[kit,cell]}}],pilot:0,
  sharedBank:{materialItems:[scrap]},
  Items:{backpackCapacity:30},
  GearUI:{escape:value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')},
  cloudReady:true,renderEquipment(){},setPage(){},Event,
};
vm.createContext(context);
vm.runInContext(await readFile('public/game/inventory-categories.js','utf8'),context);
const tabs=elements.find(el=>el.tag==='nav');
const panel=elements.find(el=>el.tag==='section');
const dialog=elements.find(el=>el.tag==='dialog');
const selectCategory=name=>tabs.listeners.click({target:{closest:()=>({dataset:{inventoryCategory:name}})}});
selectCategory('consumables');
assert.equal((panel.innerHTML.match(/class="supply-slot(?: occupied)?"/g)||[]).length,30);
assert.match(panel.innerHTML,/assets\/repair-kit\.svg/);
assert.match(panel.innerHTML,/assets\/energy-cell\.svg/);
assert.doesNotMatch(panel.innerHTML,/supply-card/);
panel.listeners.click({target:{closest:()=>({dataset:{supplyIndex:'0'}})}});
assert.equal(dialog.open,true);
assert.match(dialog.innerHTML,/Restores armor/);
assert.match(dialog.innerHTML,/repair-kit\.svg/);
dialog.listeners.click({target:{closest:()=>({})}});
assert.equal(dialog.open,false);
selectCategory('materials');
assert.equal((panel.innerHTML.match(/class="supply-slot(?: occupied)?"/g)||[]).length,30);
assert.match(panel.innerHTML,/assets\/scrap\.svg/);
assert.doesNotMatch(panel.innerHTML,/supply-card/);
console.log('PASS: both 30-slot supply bags show item icons, no detail cards, and a selectable item-detail dialog.');
