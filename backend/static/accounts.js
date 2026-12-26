// Small helpers. Every page here also works without them.

// A double tap sends a form only once: the second one would find its code already used.
const sent = new Set();
addEventListener('submit', event => { sent.has(event.target) ? event.preventDefault() : sent.add(event.target); });
addEventListener('pageshow', () => sent.clear()); // the Back button brings the old page back as it was

const code = document.querySelector('#id_code');
code?.addEventListener('input', () => {
  // a pasted "123 456" or ১২৩৪৫৬ also fits the six boxes
  const clean = code.value.replace(/[০-৯]/g, d => d.charCodeAt(0) - 0x9e6).replace(/\D/g, '').slice(0, 6);
  if (clean !== code.value) code.value = clean;
});

const again = document.querySelector('[data-wait]');
if (again) {
  const ready = Date.now() + again.dataset.wait * 1000;
  const tick = () => {
    const left = Math.ceil((ready - Date.now()) / 1000);
    again.disabled = left > 0;
    again.querySelector('b').textContent = left > 0 ? left : '';
    if (left > 0) setTimeout(tick, 500);
  };
  tick();
}

for (const box of document.querySelectorAll('input[type=password]')) {
  const show = Object.assign(document.createElement('button'), { type: 'button', className: 'show', textContent: 'দেখুন Show' });
  show.setAttribute('aria-pressed', 'false');
  show.onclick = () => {
    const open = box.type === 'password';
    box.type = open ? 'text' : 'password';
    show.setAttribute('aria-pressed', open);
  };
  box.before(show);
}
