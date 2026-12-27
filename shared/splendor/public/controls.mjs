// Filter the engine's exact take options. One or two different colors can be
// a complete turn when the other stacks are empty.
export function basket(options, picked) {
  const held = [0, 0, 0, 0, 0, 0];
  picked.forEach(i => held[i]++);
  const paths = options.filter(path => held.every((n, i) => !n || path.filter(x => x === i).length >= n));
  const add = held.map((n, i) => paths.some(path => path.filter(x => x === i).length > n));
  const legal = paths.some(path => path.length === picked.length);
  const distinct = paths.find(path => new Set(path).size === path.length);
  return { held, add, legal, remaining: distinct ? distinct.length - picked.length : 0 };
}

// No keyboard shortcut submits a move. Enter or click on a confirmation
// remains the last step, including after a keyboard chip selection.
export function bindKeys(api, document) {
  api.listen?.(document, 'keydown', e => {
    if (e.ctrlKey || e.altKey || e.metaKey || e.isComposing || e.repeat || e.defaultPrevented) return;
    if (e.target.closest?.('input,select,textarea,[contenteditable],[role=textbox],.lb-call')) return;
    const table = document.querySelector('.sj-table');
    if (!table || table.classList.contains('lb-looking')) return;
    if (e.target !== document.body && !table.contains(e.target)) return;
    const dialog = document.querySelector('dialog[open]');
    const key = e.key.toLowerCase();
    const more = table.querySelector('.sj-more[open]');
    if (more && !dialog) {
      if (key === 'escape') {
        more.open = false;
        more.querySelector('summary').focus();
        e.preventDefault();
      }
      return;
    }
    function press(button) {
      if (!button || button.disabled) return;
      e.preventDefault();
      button.click();
    }
    if (dialog) {
      if (dialog.id !== 'sj-dialog') return;
      if (['arrowleft', '[', 'arrowright', ']'].includes(key)) {
        const direction = key === 'arrowleft' || key === '[' ? -1 : 1;
        press(dialog.querySelector('[data-act=sj-cycle][data-k="' + direction + '"]'));
      }
      return;
    }
    if (/^[1-5]$/.test(key)) press(table.querySelector('[data-act=sj-chip][data-k="' + (Number(key)-1) + '"]'));
    if (key === 'o') press(table.querySelector('.sj-view'));
    if (key === '[' || key === ']') {
      const seats = [...table.querySelectorAll('[data-act=sj-player]')];
      const me = seats.findIndex(b => b.dataset.seat === api.st.you);
      const index = key === ']' ? me + 1 : (me < 0 ? -1 : me - 1);
      press(seats[(index + seats.length) % seats.length]);
    }
    if (key === 'escape') press(table.querySelector('[data-act=sj-reset]'));
    if (key === 'backspace') {
      const selected = table.querySelectorAll('[data-act=sj-drop]');
      press(selected[selected.length - 1]);
    }
  });
  api.listen?.(document, 'pointerdown', e => {
    const more = document.querySelector('.sj-more[open]');
    if (more && !more.contains(e.target)) more.open = false;
  });
}

export function attachPreview(table, markup) {
  if (!table?.querySelector) return;
  const popover = table.querySelector('.sj-preview');
  if (!popover) return;
  const selector = '.sj-stage [data-act=sj-player],.sj-stage [data-act=sj-card]' +
    (table.classList?.contains('lb-room') ? ',.sj-stage [data-act=sj-noble],.sj-stage [data-act=sj-deck]' : '');
  let current, timer;
  function close() {
    clearTimeout(timer);
    current = null;
    popover.hidden = true;
  }
  function consider(button, keyboard) {
    if (!button || button === current) return;
    close();
    if (table.clientWidth < 800 || table.clientHeight < 500) return;
    current = button;
    timer = setTimeout(() => {
      if (!table.isConnected || table.matches('.lb-looking,:has(dialog[open]),:has(.lb-dragging)')) return;
      const content = markup(button.dataset.act, Number(button.dataset.k));
      if (!content) return;
      popover.innerHTML = content;
      popover.hidden = false;
      const r = button.getBoundingClientRect();
      const { offsetWidth: w, offsetHeight: h } = popover;
      const left = r.right + 18 + w < innerWidth - 14 ? r.right + 18 : r.left - 18 - w;
      popover.style.left = Math.max(12, Math.min(innerWidth - w - 12, left)) + 'px';
      popover.style.top = Math.max(10, Math.min(innerHeight - h - 12, r.top + (r.height - h) / 2)) + 'px';
    }, keyboard ? 0 : 280);
  }
  table.addEventListener('pointerover', e => {
    if (e.pointerType === 'mouse' && !e.buttons) consider(e.target.closest(selector), false);
  });
  table.addEventListener('pointerout', e => {
    if (current && !current.contains(e.relatedTarget)) close();
  });
  table.addEventListener('focusin', e => {
    if (e.target.matches(':focus-visible')) consider(e.target.closest(selector), true);
  });
  for (const type of ['pointerdown', 'wheel', 'focusout', 'click', 'scroll']) table.addEventListener(type, close, true);
}
