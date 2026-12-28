import { defaults } from './sample.js';

// Prefer a word boundary near the middle. A long unbroken string gets a hard
// wrap instead, keeping at most two lines and no more than 16 characters per line.
function splitText(text) {
  const chars = Array.from(text.trim().replace(/\s+/g, ' ').toUpperCase());
  if (chars.length <= 8 || (!chars.includes(' ') && chars.length <= 13)) return [chars.join('')];
  const middle = Math.ceil(chars.length / 2);
  let cut = middle;
  for (let step = 0; step <= Math.min(4, Math.floor(middle / 2)); step++) {
    if (chars[middle + step] === ' ') { cut = middle + step; break; }
    if (chars[middle - step] === ' ') { cut = middle - step; break; }
  }
  return [chars.slice(0, cut).join('').trim(), chars.slice(cut).join('').trim()];
}

export function setupLab({ show, attach, detach }) {
  const dialog = document.getElementById('lab');
  const controls = document.getElementById('controls');
  const words = document.getElementById('words');
  const counter = document.getElementById('limit');
  const canvas = document.getElementById('specimen');
  const fallback = document.getElementById('sample-fallback');
  const sliders = document.getElementById('sliders');
  const pulse = dialog.querySelector('.pulse');
  const motionNote = controls.querySelector('.motion-note');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const params = [
    ['density', 'Density', 65, 140, '%'],
    ['size', 'Size', 45, 110, '%'],
    ['radius', 'Radius', 40, 165, 'px'],
    ['strength', 'Force', 10, 100, '%']
  ];
  let field;
  let lastText;
  for (const [key, name, min, max] of params) {
    const label = document.createElement('label');
    label.htmlFor = key;
    label.textContent = name;
    const value = document.createElement('span');
    value.className = 'readout';
    value.setAttribute('aria-hidden', 'true');
    const input = document.createElement('input');
    Object.assign(input, { id: key, name: key, type: 'range', min, max, defaultValue: defaults[key] });
    label.append(value);
    sliders.append(label, input);
  }

  function render() {
    const options = { style: controls.elements.style.value, fixedRadius: true };
    pulse.hidden = reduced.matches;
    motionNote.hidden = !reduced.matches;
    for (const [key, , , , unit] of params) {
      const input = controls.elements[key];
      options[key] = input.valueAsNumber;
      const value = input.value + unit;
      input.previousElementSibling.lastElementChild.textContent = value;
      input.setAttribute('aria-valuetext', value);
      input.style.setProperty('--progress', (input.valueAsNumber - input.min) / (input.max - input.min) * 100 + '%');
      input.disabled = reduced.matches && ['radius', 'strength'].includes(key);
    }
    counter.textContent = words.value.length + ' / ' + words.maxLength;
    const text = words.value.replace(/[\u200b-\u200f\u202a-\u202e\u2060\ufeff]/g, '').trim() || words.defaultValue;
    options.signature = text.toLowerCase() === words.defaultValue.toLowerCase();
    fallback.textContent = text;
    if (field) field.update(options, text !== lastText ? splitText(text) : undefined);
    else field = attach(canvas, splitText(text), options);
    lastText = text;
  }
  pulse.addEventListener('click', () => field?.pulse());
  controls.addEventListener('input', render);
  controls.addEventListener('submit', event => event.preventDefault());
  controls.addEventListener('reset', () => {
    // A keyboard-initiated native reset can flush microtasks before inputs
    // regain their default values. Read them on the next frame instead.
    if (field) requestAnimationFrame(() => { if (field) render(); });
  });
  reduced.addEventListener('change', () => { if (field) render(); });
  function launch(trigger) {
    controls.reset();
    show(dialog, trigger, () => {
      detach(field);
      field = null;
      canvas.classList.remove('rendered');
      canvas.width = 0;
    });
    render();
  }
  document.querySelectorAll('[data-lab]').forEach(button => {
    button.hidden = false;
    button.addEventListener('click', () => launch(button));
  });
  return launch;
}
