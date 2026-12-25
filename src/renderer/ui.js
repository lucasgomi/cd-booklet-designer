// Componentes de formulario reutilizables para los paneles.
import { h } from '../shared/dom.js';
import { icon } from './icons.js';
import { t } from './i18n.js';

export { h };

export function section(title, ...children) {
  return h('section', { class: 'panel-section' }, title ? h('h3', { text: title }) : null, ...children);
}

// Secciones del inspector que el usuario ha abierto o cerrado (por título).
const propOpen = new Map();
/** Sección plegable del inspector, con icono. Recuerda si estaba abierta. */
export function propSection(title, children, { icon: ic = 'sliders', open = false, id = title } = {}) {
  const det = h('details', { class: 'insp-sec', open: propOpen.has(id) ? propOpen.get(id) : open },
    h('summary', {}, icon(ic, { size: 18 }), h('span', { text: title }), icon('chevron', { size: 16, cls: 'insp-chev' })),
    h('div', { class: 'fields' }, ...children.filter(Boolean)));
  det.addEventListener('toggle', () => propOpen.set(id, det.open));
  return det;
}

/** Grupo de botones con icono del que se elige uno: [[valor, icono, título]]. */
export function segButtons(value, options, onChange) {
  return h('div', { class: 'btn-seg', role: 'group' }, ...options.map(([v, ic, title]) => {
    const b = h('button', { type: 'button', class: `icon${v === value ? ' on' : ''}`, title, 'aria-label': title, 'aria-pressed': String(v === value) }, icon(ic, { size: 18 }));
    b.addEventListener('click', () => onChange(v));
    return b;
  }));
}

/** Da nombre a los controles que se queden sin él (el segundo de cada pareja, por ejemplo). */
export function nameControls(node, label) {
  const all = node?.querySelectorAll ? [node, ...node.querySelectorAll('input, select, textarea')] : [];
  for (const el of all) {
    if (!/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName) || el.getAttribute('aria-label') || el.closest('.switch')) continue;
    const extra = el.classList.contains('hex') ? ' (código)' : el.classList.contains('num') ? ' (número)' : '';
    el.setAttribute('aria-label', label + extra);
  }
  return node;
}

export function row(label, control, opts = {}) {
  nameControls(control, label);
  return h('label', { class: `field${opts.half ? ' half' : ''}${opts.wide ? ' wide' : ''}` },
    h('span', { class: 'field-label', text: label }), control,
    opts.help ? h('small', { class: 'help', text: opts.help }) : null);
}

export function textInput(value, onInput, attrs = {}) {
  const el = h('input', { type: 'text', value: value ?? '', ...attrs });
  el.addEventListener('input', () => onInput(el.value));
  return el;
}

export function textArea(value, onInput, attrs = {}) {
  const el = h('textarea', { rows: 3, ...attrs });
  el.value = value ?? '';
  el.addEventListener('input', () => onInput(el.value));
  return el;
}

export function toggle(checked, onChange, label) {
  const input = h('input', { type: 'checkbox', checked: !!checked });
  input.addEventListener('change', () => onChange(input.checked));
  return h('label', { class: 'switch' }, input, h('span', { class: 'slider' }), label ? h('span', { class: 'switch-label', text: label }) : null);
}

export function select(value, options, onChange) {
  const el = h('select', {}, ...options.map((o) => (o.group
    ? h('optgroup', { label: o.group }, ...o.options.map((x) => h('option', { value: x.value, text: x.label })))
    : h('option', { value: o.value, text: o.label }))));
  el.value = String(value);
  el.addEventListener('change', () => onChange(el.value));
  return el;
}

const HEX = /^#?([0-9a-f]{6}|[0-9a-f]{3})$/i;
export function normalizeHex(v) {
  const m = HEX.exec(String(v).trim());
  if (!m) return null;
  let x = m[1];
  if (x.length === 3) x = x.split('').map((c) => c + c).join('');
  return `#${x.toUpperCase()}`;
}

/** Selector de color + campo hexadecimal sincronizados. */
export function colorInput(value, onChange) {
  const picker = h('input', { type: 'color', value: normalizeHex(value) || '#000000' });
  const hex = h('input', { type: 'text', class: 'hex', value: normalizeHex(value) || value, maxLength: 7, spellcheck: false });
  picker.addEventListener('input', () => {
    hex.value = picker.value.toUpperCase();
    hex.classList.remove('invalid');
    onChange(hex.value);
  });
  hex.addEventListener('input', () => {
    const v = normalizeHex(hex.value);
    hex.classList.toggle('invalid', !v);
    if (v) { picker.value = v; onChange(v); }
  });
  hex.addEventListener('blur', () => { hex.value = picker.value.toUpperCase(); hex.classList.remove('invalid'); });
  return h('div', { class: 'color-input' }, picker, hex);
}

/** Deslizador + número con unidad. */
export function numberInput(value, { min = 0, max = 100, step = 1, unit = '' }, onChange) {
  const range = h('input', { type: 'range', min, max, step, value });
  const num = h('input', { type: 'number', min, max, step, value, class: 'num' });
  const set = (v, from) => {
    const n = Number(v);
    if (Number.isNaN(n)) return;
    if (from !== range) range.value = n;
    if (from !== num) num.value = n;
    onChange(n);
  };
  range.addEventListener('input', () => set(range.value, range));
  num.addEventListener('input', () => { if (num.value !== '') set(num.value, num); });
  return h('div', { class: 'number-input' }, range, num, unit ? h('span', { class: 'unit', text: unit }) : null);
}

/** Opacidad 0–1 mostrada como porcentaje. */
export function opacityInput(value, onChange) {
  return numberInput(Math.round((value ?? 1) * 100), { min: 0, max: 100, step: 1, unit: '%' }, (v) => onChange(v / 100));
}

// Botones de un solo signo: se dibujan con el icono equivalente.
const GLYPH_ICONS = { '✕': 'x', '×': 'x', '▴': 'chevron-up', '▾': 'chevron', '↑': 'up', '↓': 'down', '⧉': 'copy' };

export function button(label, onClick, attrs = {}) {
  const glyph = GLYPH_ICONS[label];
  // attrs.icon: icono delante del texto (los iconos son SVG, nunca emojis).
  const { icon: lead, ...rest } = attrs;
  const el = glyph
    ? h('button', { type: 'button', 'aria-label': rest.title || label, ...rest }, icon(glyph, { size: 17 }))
    : lead
      ? h('button', { type: 'button', class: `with-icon ${rest.class || ''}`.trim(), ...Object.fromEntries(Object.entries(rest).filter(([k]) => k !== 'class')) }, icon(lead, { size: 16 }), h('span', { text: label }))
      : h('button', { type: 'button', text: label, ...rest });
  el.addEventListener('click', onClick);
  return el;
}

/** Abre el selector de archivos del sistema y devuelve data URLs. */
export function pickImages({ multiple = false, accept = 'image/*' } = {}) {
  return new Promise((resolve) => {
    const input = h('input', { type: 'file', accept, multiple });
    input.addEventListener('change', async () => {
      const files = [...input.files];
      const out = await Promise.all(files.map((f) => new Promise((res) => {
        const r = new FileReader();
        r.onload = () => res({ name: f.name, url: r.result });
        r.onerror = () => res(null);
        r.readAsDataURL(f);
      })));
      resolve(out.filter(Boolean));
    });
    input.click();
  });
}

export function imageSize(url) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

let toastTimer = null;
const TOAST_ICON = { ok: 'ok', warn: 'alert', bad: 'bad', info: 'info' };
/** Aviso breve abajo a la derecha (en el móvil, encima de las pestañas). */
const NARROW = window.matchMedia('(max-width: 820px)');
export function toast(message, kind = 'info', ms = 3500) {
  const el = document.getElementById('toast');
  const close = h('button', { type: 'button', class: 'icon ghost toast-x', 'aria-label': 'Cerrar aviso' }, icon('x', { size: 16 }));
  close.addEventListener('click', () => { el.hidden = true; });
  // En el móvil no hay Ctrl+Z: en su lugar, un botón.
  const undoable = NARROW.matches && /Ctrl\+Z/.test(message);
  let undoBtn = null;
  if (undoable) {
    message = message.replace(/[ .]*\(?Ctrl\+Z[^).]*\)?\.?$/, '.');
    undoBtn = h('button', { type: 'button', class: 'small toast-undo', 'data-cmd': 'undo' }, icon('undo', { size: 16 }), h('span', { text: t('toast.undo') }));
    undoBtn.addEventListener('click', () => { el.hidden = true; });
    ms = Math.max(ms, 5000);
  }
  el.replaceChildren(icon(TOAST_ICON[kind] || 'info', { size: 20, cls: 'toast-ico' }), h('span', { class: 'toast-text', text: message }), ...(undoBtn ? [undoBtn] : []), close);
  el.className = `toast ${kind}`;
  el.style.setProperty('--toast-ms', `${ms}ms`);
  el.hidden = false;
  // Con un diálogo abierto, el aviso tiene que ir por encima (si no, queda tapado y borroso).
  if (el.showPopover) {
    el.popover = 'manual';
    if (el.matches(':popover-open')) el.hidePopover();
    if (document.querySelector('dialog:modal')) el.showPopover(); else el.removeAttribute('popover');
  }
  // Reinicia la animación de entrada y la barra de tiempo.
  el.classList.remove('in');
  void el.offsetWidth;
  el.classList.add('in');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, ms);
}

/** Quita el aviso que haya (el de «Generando…», cuando ya no hace falta decir nada). */
export function hideToast() { clearTimeout(toastTimer); document.getElementById('toast').hidden = true; }

export function prompt(title, text, value = '') {
  const dlg = document.getElementById('dlg-prompt');
  document.getElementById('prompt-title').textContent = title;
  document.getElementById('prompt-text').textContent = text;
  const input = document.getElementById('prompt-input');
  input.value = value;
  input.onkeydown = (e) => {
    if (e.key === 'Enter') { e.preventDefault(); dlg.close('ok'); }
  };
  dlg.showModal();
  input.select();
  return new Promise((resolve) => {
    dlg.addEventListener('close', () => resolve(dlg.returnValue === 'ok' ? input.value.trim() : null), { once: true });
  });
}
