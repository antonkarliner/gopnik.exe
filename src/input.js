// Keyboard + touch input layer.
//
// Mirrors the DOS INT 16h AH=0 (read key) / AH=1 (peek key) model:
// keys land in a FIFO; `pollKey()` returns the next one or null.
// Each entry is { key, code } using DOM KeyboardEvent fields, plus
// the rough ASCII char if available.

export class InputQueue {
  constructor() {
    this.q = [];
    this.handlers = [];
  }

  push(ev) {
    const entry = {
      key: ev.key,
      code: ev.code,
      ascii: ev.key.length === 1 ? ev.key : null,
    };
    this.q.push(entry);
    for (const h of this.handlers) h(entry);
  }

  pollKey() { return this.q.shift() ?? null; }
  hasKey() { return this.q.length > 0; }
  onKey(fn) { this.handlers.push(fn); }
}

const CONTROL_KEYS = new Set([
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter', 'Escape',
  'Backspace', 'PageUp', 'PageDown', 'Home', 'End',
]);

// Software keyboards may send only text edits (keydown can be "Unidentified").
function attachKeyboard(input, field) {
  // Leave one character to delete even when the game supplied the initial name.
  const marker = '\u200b';
  field.value = marker;
  let composing = '';

  function readEdit(e) {
    const text = field.value.replace(marker, '').replace(/\n/g, '');
    // IMEs can replace a whole word as it is typed. Mirror just the change.
    let i = 0;
    while (i < composing.length && composing[i] === text[i]) i++;
    for (let j = i; j < composing.length; j++) input.push({ key: 'Backspace' });
    for (const key of text.slice(i)) input.push({ key });

    if (!field.value && !composing) input.push({ key: 'Backspace' });
    if (e.inputType === 'insertLineBreak' || e.inputType === 'insertParagraph' || e.data === '\n') {
      input.push({ key: 'Enter' });
    }
    composing = e.isComposing ? text : '';
    if (!e.isComposing) field.value = marker;
  }
  field.addEventListener('input', readEdit);
  field.addEventListener('compositionend', readEdit);
}

export function attachInput(input, canvas, touchpad, keyboard) {
  canvas.tabIndex = 0;
  attachKeyboard(input, keyboard);
  canvas.addEventListener('click', (e) => {
    // iOS needs the editable field focused within the tap itself.
    if (e.pointerType === 'touch' || matchMedia('(pointer: coarse)').matches) {
      // Dismissing a soft keyboard can leave the field focused.
      if (document.activeElement === keyboard) keyboard.blur();
      keyboard.focus();
    } else {
      canvas.focus();
    }
  });

  window.addEventListener('keydown', (e) => {
    const editing = document.activeElement === keyboard;
    if (!editing && document.activeElement !== canvas) return;
    const control = CONTROL_KEYS.has(e.key);
    // Let printable keys (including spaces) reach the field exactly once.
    if (editing && (e.isComposing || !control)) return;
    if (control || e.key === ' ') {
      e.preventDefault();
    }
    input.push(e);
  });

  canvas.addEventListener('wheel', (e) => {
    if (document.activeElement !== canvas && document.activeElement !== keyboard) return;
    e.preventDefault();
    input.push({
      key: e.deltaY < 0 ? 'PageUp' : 'PageDown',
      code: e.deltaY < 0 ? 'PageUp' : 'PageDown',
    });
  }, { passive: false });

  // Touchpad buttons synthesize keydown events.
  if (touchpad) {
    touchpad.querySelectorAll('button[data-key]').forEach(btn => {
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        const key = btn.dataset.key;
        const code = key.length === 1 ? `Key${key.toUpperCase()}` : key;
        input.push({ key, code });
        if (document.activeElement !== keyboard) canvas.focus();
      });
    });
  }
}
