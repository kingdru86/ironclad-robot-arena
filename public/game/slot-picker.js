'use strict';
(() => {
  const dialog = $('robotEquipPicker');
  let returnSlot = null;
  let openingInventory = false;
  const originalSlots = $('robotEquipSlots').onclick;
  $('robotEquipSlots').onclick = event => {
    returnSlot = event.target.closest('[data-robot-slot]')?.dataset.robotSlot || null;
    openingInventory = false;
    originalSlots(event);
  };
  const close = () => { activeEquipSlot = null; renderRobotEquip(); };
  dialog.addEventListener('cancel', event => { event.preventDefault(); close(); });
  dialog.addEventListener('close', () => {
    if (activeEquipSlot) { activeEquipSlot = null; renderRobotEquip(); }
    if (!openingInventory && returnSlot && page === 'garage') {
      $('robotEquipSlots').querySelector('[data-robot-slot="'+returnSlot+'"]')?.focus();
    }
  });
  const originalClick = dialog.onclick;
  dialog.onclick = async event => {
    if (event.target === dialog) {
      const bounds = dialog.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) close();
      return;
    }
    if (event.target.closest('[data-open-armory]')) {
      openingInventory = true;
      inventoryFilterValue = activeEquipSlot || 'all';
      renderEquipment();
    }
    const equip = event.target.closest('[data-equip-item]');
    if (equip && !equip.disabled) {
      dialog.querySelectorAll('[data-equip-item]').forEach(button => { button.disabled = true; });
      $('slotPickerStatus').textContent = 'Saving equipment…';
      // The existing handler checks disabled, so let it dispatch this one request.
      equip.disabled = false;
      const pending = originalClick(event);
      equip.disabled = true;
      await pending;
      if (activeEquipSlot) {
        renderRobotEquip();
        $('slotPickerStatus').textContent = $('itemMessage').textContent;
      }
      return;
    }
    await originalClick(event);
    if (openingInventory) $('inventoryFilter').focus({ preventScroll: true });
  };
})();
