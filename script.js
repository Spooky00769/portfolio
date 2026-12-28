import { TypeField } from './js/type.js';
import { setupLab } from './js/lab.js';
import { setupProjects } from './js/projects.js';

const root = document.documentElement;
const byId = id => document.getElementById(id);
const fields = new Set();

function themeControl() {
  const control = document.querySelector('.theme');
  const system = matchMedia('(prefers-color-scheme: dark)');
  let manual = false;
  try { manual = ['dark', 'light'].includes(localStorage.getItem('puskar-theme')); } catch {}
  function apply(dark) {
    root.dataset.theme = dark ? 'dark' : 'light';
    control.setAttribute('aria-pressed', String(dark));
    control.title = dark ? 'Switch to light mode' : 'Switch to dark mode';
    document.querySelector('[name="theme-color"]').content = getComputedStyle(root).getPropertyValue('--paper').trim();
    fields.forEach(field => field.invalidate());
  }
  control.hidden = false;
  apply(root.dataset.theme === 'dark');
  control.addEventListener('click', () => {
    manual = true;
    apply(root.dataset.theme !== 'dark');
    try { localStorage.setItem('puskar-theme', root.dataset.theme); } catch {}
  });
  system.addEventListener('change', event => { if (!manual) apply(event.matches); });
}

function navigation() {
  const menu = document.querySelector('.menu');
  const panel = byId('sections');
  const nav = menu.closest('nav');
  const links = Array.from(panel.querySelectorAll('a'));
  const targets = links.map(link => document.querySelector(link.hash));
  const mobile = matchMedia('(max-width: 720px)');
  const expanded = () => menu.getAttribute('aria-expanded') === 'true';
  const toggle = open => {
    menu.setAttribute('aria-expanded', String(open));
    menu.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  };
  // Keep tab order consistent with the visible header on both layouts.
  const utilities = nav.querySelector('.utilities');
  const theme = utilities.querySelector('.theme');
  function arrange() {
    toggle(false);
    if (mobile.matches) {
      nav.insertBefore(utilities, menu);
      utilities.append(theme);
    } else {
      nav.append(utilities);
      utilities.prepend(theme);
    }
  }
  arrange();
  menu.hidden = false;
  menu.addEventListener('click', () => toggle(!expanded()));
  mobile.addEventListener('change', arrange);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && expanded()) {
      toggle(false);
      menu.focus();
    }
  });
  document.addEventListener('click', event => {
    if (expanded() && !menu.contains(event.target)) toggle(false);
  });
  document.addEventListener('focusin', event => {
    if (expanded() && !panel.contains(event.target) && !menu.contains(event.target)) toggle(false);
  });

  let pending = false;
  function update() {
    pending = false;
    const atBottom = innerHeight + scrollY >= root.scrollHeight - 2;
    const current = atBottom ? links.length - 1 :
      targets.findLastIndex(el => el.getBoundingClientRect().top <= innerHeight * 0.32);
    links.forEach((link, i) => {
      if (i === current) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  }
  function queue() {
    if (!pending) requestAnimationFrame(update);
    pending = true;
  }
  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', queue);
  update();
}

function contact() {
  const button = document.querySelector('.copy');
  const feedback = document.querySelector('.feedback');
  const link = document.querySelector('.email a');
  let timer;
  button.hidden = false;
  button.addEventListener('click', async () => {
    clearTimeout(timer);
    try {
      await navigator.clipboard.writeText(link.textContent);
      feedback.textContent = 'Email copied';
    } catch {
      const selection = getSelection();
      selection.selectAllChildren(link);
      feedback.textContent = 'Email selected. Use Copy on your device.';
    }
    timer = setTimeout(() => feedback.textContent = '', 3500);
  });
  byId('year').textContent = new Date().getFullYear();
  const clock = byId('clock');
  const nepaliTime = new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kathmandu'
  });
  let tick;
  function updateTime() {
    clearTimeout(tick);
    if (document.hidden) return;
    clock.dateTime = nepaliTime.format(new Date());
    clock.textContent = clock.dateTime + ' NPT';
    tick = setTimeout(updateTime, 60050 - Date.now() % 60000);
  }
  document.addEventListener('visibilitychange', updateTime);
  updateTime();
}

function revealSections() {
  if (!('IntersectionObserver' in window)) return;
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        const section = entry.target;
        if (!matchMedia('(prefers-reduced-motion: reduce)').matches && !section.matches(':focus-within')) {
          section.classList.add('arrive');
          const finish = () => section.classList.remove('arrive');
          section.addEventListener('animationend', finish, { once: true });
          section.addEventListener('animationcancel', finish, { once: true });
        }
        observer.unobserve(entry.target);
      }
    }
  }, { rootMargin: '0px 0px -12px' });
  document.querySelectorAll('.heading, .project, .portrait, .index > div, .contact-row')
    .forEach(element => observer.observe(element));
}

// Native dialogs manage inert background, focus containment, and Escape.
// Remember the actual trigger as some browsers don't focus clicked buttons.
function show(dialog, trigger, cleanup) {
  dialog.showModal();
  dialog.scrollTop = 0;
  dialog.addEventListener('close', () => {
    cleanup?.();
    if (trigger?.isConnected && !document.querySelector('dialog[open]')) {
      trigger.focus({ preventScroll: true });
    }
  }, { once: true });
}

function attach(canvas, lines, config) {
  const field = new TypeField(canvas, lines, config);
  fields.add(field);
  return field;
}
function detach(field) {
  if (!field) return;
  fields.delete(field);
  field.destroy();
}

async function start() {
  themeControl();
  navigation();
  contact();
  revealSections();
  for (const dialog of document.querySelectorAll('dialog')) {
    dialog.addEventListener('click', event => {
      if (event.target.closest('.close')) dialog.close();
    });
    dialog.addEventListener('pointerdown', event => {
      if (event.target !== dialog) return;
      const b = dialog.getBoundingClientRect();
      if (event.clientX < b.left || event.clientX > b.right ||
          event.clientY < b.top || event.clientY > b.bottom) dialog.close();
    });
  }

  const capable = 'ResizeObserver' in window && 'IntersectionObserver' in window
    && !matchMedia('(forced-colors: active)').matches && document.createElement('canvas').getContext('2d');
  if (capable) {
    try { await document.fonts.load('900 180px Archivo'); } catch { /* Use fallback metrics. */ }
    const signature = byId('signature');
    signature.addEventListener('typeerror', () => {
      document.querySelector('.hint').hidden = true;
      document.querySelectorAll('[data-lab]').forEach(button => button.hidden = true);
    });
    attach(signature, ['PUSKAR', 'DHUNGANA'], { signature: true, intro: true });
    document.querySelector('.hint').hidden = false;
    attach(byId('goodbye'), ['SAY HELLO']);
  }
  if (typeof byId('case').showModal !== 'function') return;
  const launchLab = capable ? setupLab({ show, attach, detach }) : null;
  setupProjects({ show, attach: capable ? attach : null, detach, launchLab });
}
start();
