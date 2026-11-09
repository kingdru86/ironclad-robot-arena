'use strict';
// Separate district screens share the existing saved character and item controls.
(() => {
  const destinations = {
    faq:['HELP & EQUIPMENT FAQ','Answers, equipment rules and troubleshooting.'],
    'text-arena':['TEXT ARENA','Turn-based robot combat. Every action is described in text.'],
    blacksmith: ['BLACKSMITH', 'Enhance, endow, repair, enchant, temper and transmute your equipment.'],
    gems: ['GEMWORKS', 'Select equipment to add sockets, fit gems or remove them.'],
    shop: ["TRADER’S SHOP", 'Inspect equipment and sell eligible items. Stock and prices remain pending.'],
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
  const routeFor = id => id === 'arena-hub' ? 'arena' : id === 'help' ? 'field-manual' : id;
  for (const button of document.querySelectorAll('[data-location]')) {
    const id = button.dataset.location === 'arena' ? 'arena-hub' : button.dataset.location;
    const link = document.createElement('a');
    link.className = 'district-node';
    link.href = '/'+routeFor(id);
    link.dataset.district = id;
    link.innerHTML = button.innerHTML;
    button.replaceWith(link);
  }
  const extra = [['text-arena','⚔','TEXT ARENA','Turn-by-turn battles'],['training','⌘','BUILD LAB','Attributes & skills'],['appearance','◉','APPEARANCE','Paint & identity'],['records','▤','MATCH HISTORY','Replays & rewards'],['power','ϟ','BATTLE POWER','Equipment breakdown'],['rebirth','↻','REBIRTH CHAMBER','Level 70 · up to 3 rebirths']];
  for (const [id, icon, title, subtitle] of extra) {
    const link = document.createElement('a');
    link.className = 'district-node'; link.href = '/'+routeFor(id); link.dataset.district = id;
    link.innerHTML = '<span class="district-icon">'+icon+'</span><strong>'+title+'</strong><small>'+subtitle+'</small>';
    $('explore').querySelector('.district-map').append(link);
  }
  const wastelandsLink=document.createElement('a');
  wastelandsLink.className='district-node';
  wastelandsLink.href='/wastelands';
  wastelandsLink.target='_top';
  wastelandsLink.innerHTML='<span class="district-icon">☢</span><strong>WASTELANDS</strong><small>Secret locations & first discoveries</small>';
  $('explore').querySelector('.district-map').append(wastelandsLink);
  $('explore').querySelector('.map-topline span:last-child').textContent = '13 LOCATIONS';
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
  const originalSetPage = setPage;
  let restoring = false;
  setPage = function(next) {
    if (!['garage','explore','help','battle',...Object.keys(destinations)].includes(next)) return;
    if (next !== 'garage' && activeEquipSlot) { activeEquipSlot = null; renderRobotEquip(); }
    document.body.dataset.view = next;
    const itemScreen = ['blacksmith','gems','shop'].includes(next);
    (itemScreen ? scenes[next] : garage).append(armory);
    for (const [id, scene] of Object.entries(scenes)) scene.classList.toggle('hidden', id !== next);
    originalSetPage(next);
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
