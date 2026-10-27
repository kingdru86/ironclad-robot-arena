// Scale the complete character composition together; never stack its sidebars.
(() => {
  const garage = document.getElementById('garage');
  const fitCharacter = width => {
    if (width <= 0) return;
    garage.style.setProperty('--character-width', `${Math.max(720, width)}px`);
    garage.style.setProperty('--character-scale', String(Math.min(1, width / 720)));
  };
  new ResizeObserver(entries => fitCharacter(entries[0].contentRect.width)).observe(garage);
})();
