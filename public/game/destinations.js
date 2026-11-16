'use strict';
// Separate district screens share the existing saved character and item controls.
(() => {
  const destinations = {
    faq:['HELP & EQUIPMENT FAQ','Answers, equipment rules and troubleshooting.'],
    'text-arena':['TEXT ARENA','Turn-based robot combat. Every action is described in text.'],
    blacksmith: ['BLACKSMITH', 'Enhance, endow, repair, enchant, temper and transmute your equipment.'],
    gems: ['GEMWORKS', 'Select equipment to add sockets, fit gems or remove them.'],
    shop: ["TRADER’S SHOP", 'Buy standard class equipment and supplies from the Forge City trader.'],
    bank: ['THE BANK', 'A shared vault for your three characters on this server.'],
    bounties: ['BOUNTY BOARD', 'Choose your next enemy encounter.'],
    'arena-hub': ['ARENA GATE', 'Choose a battleground and combat mode.'],
    training: ['BUILD LAB', 'Configure attributes, active skills and passive programs.'],
    appearance: ['APPEARANCE', 'Customize your robot’s paint, identity and base components.'],
    records: ['MATCH HISTORY', 'Review battles, watch replays and claim equipment.'],
    power: ['BATTLE POWER', 'Inspect the contributions to your character’s total power.'],
    rebirth: ['REBIRTH CHAMBER', 'Reach level 70. Rebuild at level 15. Carry permanent power into your next life.'],
  };
  const armory = $('armory');
  const inspector = armory.querySelector('.gear-inspector');
  const garage = $('garage');
  const scenes = {};
  for (const [id, [title, description]] of Object.entries(destinations)) {
    const scene = document.createElement('main');
    scene.id = id;
    scene.className = 'district-page hidden';
    scene.innerHTML = '<a class="district-back" href="/explore" data-district="explore">← EXPLORE</a><div class="heading"><div><div class="eyebrow">IRONCLAD / CITY DISTRICT</div><h1>'+title+'</h1><p>'+description+'</p></div><div class="destination-character"><span data-active-character></span></div></div>';
    document.querySelector('body > footer').before(scene);
    scenes[id] = scene;
  }
  const trader = document.createElement('section');
  trader.className = 'panel trader-panel';
  trader.innerHTML = '<div class="eyebrow">NPC TRADER / STANDARD STOCK</div><h2>ESSENTIAL GEAR & SUPPLIES</h2><p>Fixed prices for each level band. Purchases and sales are saved with your character.</p><nav class="trader-tabs" aria-label="Shop views"><button type="button" class="outline" data-trader-view="buy" aria-pressed="true">BUY FROM TRADER</button><button type="button" class="outline" data-trader-view="sell" aria-pressed="false">SELL YOUR ITEMS</button></nav><div id="traderSummary" class="explore-summary"></div><div id="traderBody"></div><p id="traderMessage" role="status" aria-live="polite"></p>';
  scenes.shop.append(trader);
  let shopMode = 'buy';
  function showShopMode(mode) {
    shopMode = mode;
    trader.querySelectorAll('[data-trader-view]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.traderView === mode)));
    $('traderBody').hidden = mode === 'sell';
    armory.classList.toggle('hidden', document.body.dataset.view === 'shop' && mode === 'buy');
    $('traderMessage').textContent = mode === 'sell' ? 'Select an item in your backpack to see its sale price. Equipped and loadout items must be removed first.' : '';
    if (mode === 'sell') renderEquipment();
  }
  scenes.shop.addEventListener('click', async event => {
    const view = event.target.closest('[data-trader-view]');
    if (view) { showShopMode(view.dataset.traderView); return; }
    const button = event.target.closest('[data-vendor-buy]');
    if (!button || button.disabled) return;
    const entry = Items.vendorStock(builds[pilot]).find(row => row.id === button.dataset.vendorBuy);
    if (!entry || !confirm('Buy '+entry.name+' for '+entry.price.toLocaleString()+' credits?')) return;
    button.disabled = true;
    const success = await equipmentAction('buyVendor', {stockId:entry.id, confirmed:true});
    $('traderMessage').textContent = success ? 'Purchase saved to your account.' : $('itemMessage').textContent;
    renderTrader();
  });
  const move = (selector, scene) => document.querySelector(selector) && scenes[scene].append(document.querySelector(selector));
  move('#customize', 'appearance');
  $('customize').open = true;
  scenes.appearance.querySelector('.heading').append($('random'));
  move('.bp-panel', 'power');
  move('.rpg', 'training');
  move('#combatSystems', 'training');
  move('#npcStation', 'bounties');
  move('.arena-options', 'arena-hub');
  move('#arenaModes', 'arena-hub');
  move('.launch', 'arena-hub');
  move('.history-panel', 'records');
  move('.district-detail', 'bank');

  // Keep one bank implementation and its server-validated deposit/withdraw handlers.
  scenes.bank.onclick = $('explore').onclick;
  const originalExplore = renderExplore;
  renderExplore = function() { exploreLocation = 'bank'; originalExplore(); };
  $('explore').onclick = null;
  // The city hub and Wastelands share one destination registry. Add new routes
  // there only when the matching game feature actually exists.
  $('explore').innerHTML = '<div class="explore-layout"><aside class="explore-sidebar"><div class="explore-sidebar-heading">EXPLORE / DISTRICTS</div><button type="button" class="explore-menu-toggle" id="exploreMenuToggle" aria-controls="exploreNav" aria-expanded="false">DESTINATIONS <span aria-hidden="true">▾</span></button><nav id="exploreNav" aria-label="Explore destinations"><span class="explore-nav-loading">Loading destinations…</span></nav></aside><div class="explore-main"><header class="explore-city-hero"><div class="eyebrow">IRONCLAD / THE FORGE CITY</div><h1>EXPLORE THE CITY.</h1><p>Choose a district from the left navigation. Your selected robot, equipment and server travel with you.</p><span class="explore-city-status">CITY HUB / OPEN</span></header><section class="explore-city-intro"><div class="eyebrow">YOUR OPERATIONS BASE</div><h2>THE FORGE CITY</h2><p>Prepare your machine in the Garage, maintain equipment at the Blacksmith, store gear in the Bank, or head beyond the walls into the Wastelands. Combat, character development and records stay within reach in the district navigation.</p><a class="explore-feature-link" href="/wastelands" target="_top">ENTER THE WASTELANDS <span aria-hidden="true">↗</span></a></section><section class="explore-city-sections" aria-label="City activities"><article><span>01 / PREPARE</span><h3>BUILD YOUR ROBOT</h3><p>Visit the Garage, Build Lab and Blacksmith before your next deployment.</p></article><article><span>02 / DEPLOY</span><h3>CHOOSE YOUR FIGHT</h3><p>Hunt in the Wastelands, take a bounty or enter the Arena.</p></article><article><span>03 / REVIEW</span><h3>TRACK YOUR PROGRESS</h3><p>Review Match History, Battle Power and the gear earned from combat.</p></article></section></div></div>';
  const nav=$('exploreNav'),toggle=$('exploreMenuToggle');
  toggle.onclick=()=>{const open=toggle.getAttribute('aria-expanded')!=='true';toggle.setAttribute('aria-expanded',String(open));nav.classList.toggle('is-open',open);};
  fetch('/game/explore-nav.json').then(response=>{if(!response.ok)throw Error('Destination list unavailable');return response.json();}).then(entries=>{
    nav.replaceChildren();let group='';
    const labels={hub:'CITY HUB',field:'FIELD OPERATIONS',services:'CITY SERVICES',combat:'COMBAT',character:'YOUR ROBOT'};
    for(const entry of entries){
      if(entry.group!==group){group=entry.group;const heading=document.createElement('span');heading.className='explore-nav-group';heading.textContent=labels[group]||group.toUpperCase();nav.append(heading);}
      const link=document.createElement('a');link.href=entry.href;link.className='explore-nav-link'+(entry.id==='explore'?' is-active':'');
      if(entry.id!=='wastelands'){link.dataset.district=entry.id;}else link.target='_top';
      const icon=document.createElement('span');icon.className='explore-nav-icon';icon.textContent=entry.icon;icon.setAttribute('aria-hidden','true');
      const copy=document.createElement('span'),name=document.createElement('strong'),description=document.createElement('small');name.textContent=entry.label;description.textContent=entry.description;copy.append(name,description);link.append(icon,copy);nav.append(link);
    }
  }).catch(()=>{nav.textContent='Destinations unavailable. Reload Explore to retry.';});
  garage.querySelector('.garage-shortcuts').innerHTML = '<a href="#characterOverview">Character</a><a href="#armory">Inventory</a><a href="/explore" data-district="explore">Explore</a>';
  armory.querySelector('header h2').textContent = 'INVENTORY';
  armory.querySelector('header p').textContent = 'Select equipment to inspect and compare it.';
  // Inventory starts as a grid; details open only on an explicit item selection.
  const close = document.createElement('button');
  close.type = 'button'; close.className = 'inspector-close outline'; close.textContent = 'CLOSE ITEM ×';
  close.onclick = () => { armory.classList.remove('inspecting'); inspector.inert = true; $('choices').querySelector('[data-item="'+selectedItemId+'"]')?.focus(); };
  inspector.prepend(close);
  const services = document.createElement('nav');
  services.className = 'item-service-links';
  services.innerHTML = '<a href="/blacksmith" data-district="blacksmith">Blacksmith →</a><a href="/gems" data-district="gems">Gemworks →</a>';
  inspector.append(services);
  inspector.inert = true;
  const openInspector = () => { armory.classList.add('inspecting'); inspector.inert = false; };
  const originalChoose = $('choices').onclick;
  $('choices').onclick = event => {
    originalChoose(event);
    if (event.target.closest('[data-item]')) {
      openInspector();
      if (window.innerWidth < 760) inspector.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };
  // Loadouts belong to the inventory but do not need a permanent large panel.
  const loadouts = armory.querySelector('.loadout-panel');
  const fold = document.createElement('details'); fold.className = 'inventory-loadouts';
  fold.innerHTML = '<summary>SAVED EQUIPMENT LOADOUTS</summary>';
  loadouts.before(fold); fold.append(loadouts);
  const originalEquipment = renderEquipment;
  renderEquipment = function() {
    originalEquipment();
    document.querySelectorAll('[data-active-character]').forEach(el => { el.textContent = builds[pilot].name+' · CHAR '+String(pilot+1).padStart(2,'0'); });
  };
  const originalGarage = renderGarage;
  renderGarage = function() {
    originalGarage();
    renderTrader();
  };
  const originalSetPage = setPage;
  let restoring = false;
  setPage = function(next) {
    if (!['garage','explore','help','battle',...Object.keys(destinations)].includes(next)) return;
    if (next === 'shop' && document.body.dataset.view !== 'shop') shopMode = 'buy';
    if (next !== 'garage' && activeEquipSlot) { activeEquipSlot = null; renderRobotEquip(); }
    document.body.dataset.view = next;
    const itemScreen = ['blacksmith','gems','shop'].includes(next);
    (itemScreen ? scenes[next] : garage).append(armory);
    armory.classList.toggle('hidden', next === 'shop' && shopMode === 'buy');
    for (const [id, scene] of Object.entries(scenes)) scene.classList.toggle('hidden', id !== next);
    originalSetPage(next);
    if (next === 'shop') { renderTrader(); showShopMode(shopMode); }
    if (itemScreen) openInspector();
    renderEquipment();
    const nav = document.querySelector('[data-page="battle"]');
    nav.classList.toggle('active', ['battle','arena-hub'].includes(next));
    window.scrollTo({ top: 0, behavior: 'instant' });
    if (!restoring && window.parent !== window) window.parent.postMessage({ type: 'ironclad:navigate', view: next === 'battle' ? 'arena-hub' : next }, window.location.origin);
    if (window.parent === window) history.replaceState(null, '', '?view='+encodeURIComponent(next));
  };
  document.querySelector('[data-page="battle"]').onclick = () => setPage('arena-hub');
  document.addEventListener('click', event => {
    const link = event.target.closest('[data-district]');
    if (link && !event.ctrlKey && !event.metaKey && !event.shiftKey && event.button === 0) {
      event.preventDefault(); setPage(link.dataset.district);
    }

  });
  window.addEventListener('message', event => {
    if (event.origin !== window.location.origin || event.source !== window.parent || event.data?.type !== 'ironclad:restore-view') return;
    restoring = true; setPage(event.data.view); restoring = false;
  });
  const syncAvailability = () => Object.values(scenes).forEach(scene => { scene.inert = !cloudReady || itemBusy; });
  new MutationObserver(syncAvailability).observe($('cloudBar'), { attributes: true, childList: true, subtree: true });
  syncAvailability();
  const initial = new URLSearchParams(window.location.search).get('view') || 'garage';
  setPage(initial === 'battle' ? 'arena-hub' : initial);
})();
