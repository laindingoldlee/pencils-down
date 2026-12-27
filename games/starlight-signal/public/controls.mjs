// Space rings here even though another game might use it for something else.
export function bindControls(room, { ringBell, flipCard }) {
  room.on('sl-ring', () => ringBell());
  room.on('sl-flip', () => flipCard());
  room.listen(document, 'keydown', event => {
    if (room.st?.game?.id !== 'sl' || event.defaultPrevented || event.isComposing ||
        event.ctrlKey || event.metaKey || event.altKey) return;
    const target = event.target;
    if (target?.isContentEditable || target?.closest?.('input,textarea,select,dialog[open]')) return;
    if (event.key === ' ' || event.code === 'Space') {
      // A focused button already translates Space into a click.
      if (target?.closest?.('button,[role="button"],summary')) return;
      event.preventDefault();
      if (!event.repeat) ringBell();
    } else if (!event.repeat && event.key.toLowerCase() === 'f') {
      event.preventDefault();
      flipCard();
    }
  });
}
