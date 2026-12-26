// Keep the table buttons and keyboard pointed at the same two game actions.
export function bindControls(room, move) {
  const scan = () => move({ a: 'scan' });
  const collect = () => move({ a: 'collect' });
  room.on('ss-scan', button => { button.disabled = true; return scan(); });
  room.on('ss-collect', button => { button.disabled = true; return collect(); });
  room.listen(document, 'keydown', event => {
    const state = room.st;
    const turn = state?.game?.turn;
    if (state?.game?.id !== 'ss' || !turn || turn.pid !== state.you) return;
    if (event.target !== document.body || event.defaultPrevented || event.isComposing ||
        event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    const key = event.key.toLowerCase();
    if (turn.canScan && (key === ' ' || key === 's')) {
      event.preventDefault();
      scan();
    } else if (turn.canCollect && (key === 'c' || key === 'enter')) {
      event.preventDefault();
      collect();
    }
  });
}
