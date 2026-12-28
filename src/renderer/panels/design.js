// Ajustes de la plantilla: se generan solos a partir de sus `controls`. El
// inspector los enseña todos por secciones; las herramientas «Colores»,
// «Tipografías», «Texto» y «Elementos», sólo los suyos.
import { store, commit } from '../store.js';
import { h, section, propSection, row, nameControls, textInput, textArea, toggle, select, colorInput, numberInput, opacityInput, button, toast } from '../ui.js';
import { getTemplate, familyOf } from '../../shared/templates/index.js';
import { currentStyle, setTemplate } from '../../shared/model.js';
import { loadCustomFonts, BUNDLED_FONTS, fontWeights, withCustomFont } from '../../shared/fonts.js';
import { fontButton } from '../fontpicker.js';
import { generatorControls, durationNote } from './generators.js';
import { getGenerator } from '../../shared/generators/index.js';
import { slotChoice, slotLinked, slotParams } from '../../shared/templates/gen.js';

function setStyle(key, value, opts = {}) {
  commit((s) => {
    const id = s.templateId;
    s.styles[id] = { ...currentStyle(s), [key]: value };
  }, { key: `style.${key}`, ...opts });
}

function fontControl(item, style) {
  const nearest = (fam, w) => fontWeights(fam).reduce((a, b) => (Math.abs(b - w) < Math.abs(a - w) ? b : a));
  const family = fontButton(style[item.family], (v) => {
    commit((s) => {
      const st = { ...currentStyle(s), [item.family]: v };
      st[item.weight] = nearest(v, st[item.weight]);
      s.styles[s.templateId] = st;
      s.customFonts = withCustomFont(s.customFonts, v);
    }, { rebuild: 'design' });
  });
  const weight = select(style[item.weight], fontWeights(style[item.family]).map((w) => ({ value: w, label: String(w) })),
    (v) => setStyle(item.weight, Number(v)));
  const size = numberInput(style[item.size], { min: 4, max: 40, step: 0.1, unit: 'pt' }, (v) => setStyle(item.size, v));
  return h('div', { class: 'font-control' },
    h('span', { class: 'field-label', text: item.label }),
    h('div', { class: 'font-line' }, family, nameControls(weight, `${item.label}: grosor`)), nameControls(size, `${item.label}: tamaño`));
}

function control(item, style) {
  if (item.when && !item.when(style)) return null;
  const v = style[item.key];
  const rebuild = { rebuild: 'design' };
  switch (item.type) {
    case 'color': return row(item.label, colorInput(v, (x) => setStyle(item.key, x)));
    case 'opacity': return row(item.label, opacityInput(v, (x) => setStyle(item.key, x)));
    case 'number': return row(item.label, numberInput(v, item, (x) => setStyle(item.key, x)), { help: item.help });
    case 'toggle': return h('div', { class: 'field' }, toggle(v, (x) => setStyle(item.key, x, rebuild), item.label));
    case 'text': return row(item.label, textInput(v, (x) => setStyle(item.key, x), { maxLength: item.maxLength || 300 }), { help: item.help, half: item.half });
    case 'textarea': return row(item.label, textArea(v, (x) => setStyle(item.key, x)), { help: item.help });
    case 'select': return row(item.label, select(v, item.options, (x) => {
      const opt = item.options.find((o) => String(o.value) === x);
      setStyle(item.key, typeof opt?.value === 'number' ? Number(x) : x, rebuild);
    }), { half: item.half });
    case 'font': return fontControl(item, style);
    default: return null;
  }
}

/** Tipografías que se han añadido al proyecto y campo para añadir otra por su nombre. */
export function moreFontsSection() {
  const input = h('input', { type: 'text', placeholder: 'Nombre exacto, p. ej. Rubik Mono One', 'aria-label': 'Nombre de la tipografía' });
  const add = async () => {
    const family = input.value.trim();
    if (!family) return;
    const ok = await loadCustomFonts([family]);
    const available = ok && document.fonts.check(`16px '${family}'`);
    if (!available) { toast(`No se ha podido cargar «${family}». Comprueba el nombre y la conexión a Internet.`, 'bad', 6000); return; }
    commit((s) => { s.customFonts = [...new Set([...(s.customFonts || []), family])]; }, { rebuild: 'design' });
    toast(`«${family}» añadida a la lista de tipografías.`, 'ok');
  };
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') add(); });
  const custom = store.state.customFonts || [];
  return section('Añadir por su nombre',
    h('div', { class: 'inline' }, input, button('Añadir', add)),
    custom.length ? h('div', { class: 'chips' }, ...custom.map((f) => h('span', { class: 'chip' }, f,
      button('×', () => commit((s) => { s.customFonts = s.customFonts.filter((x) => x !== f); }, { rebuild: 'design' }), { class: 'chip-x', title: `Quitar «${f}» de la lista` })))) : null,
    h('p', { class: 'help', text: `${BUNDLED_FONTS.length} tipografías están incluidas y funcionan sin conexión; las demás se descargan al elegirlas.` }));
}

/** Controles de la plantilla de esos tipos, sin agrupar por secciones. */
export function templateControls(types) {
  const tpl = getTemplate(store.state.templateId);
  const style = currentStyle(store.state);
  return tpl.controls.flatMap((sec) => sec.items).filter((it) => types.includes(it.type)).map((it) => control(it, style)).filter(Boolean);
}

/** Interruptores de los adornos de la plantilla. */
export function decorationToggles() {
  const tpl = getTemplate(store.state.templateId);
  const style = currentStyle(store.state);
  return (tpl.decorations || []).map((d) => h('div', { class: 'field wide' }, toggle(style[d.key] !== false, (v) => setStyle(d.key, v, { rebuild: 'design' }), d.label)));
}

export function autoFitToggle() {
  return h('div', { class: 'field wide' },
    toggle(store.state.autoFit !== false, (v) => commit((s) => { s.autoFit = v; }), 'Reducir la lista si no cabe'),
    h('small', { class: 'help', text: 'En discos largos, reduce la letra de toda la lista por igual (hasta el 55 %).' }),
    store.state.autoFit === false ? null : toggle(store.state.autoGrow !== false, (v) => commit((s) => { s.autoGrow = v; }), 'Ampliar la lista si hay pocas canciones'));
}

/** Dibujos generativos de la plantilla: los mismos controles que un «Gráfico generativo» suelto. */
export function genSections() {
  const tpl = getTemplate(store.state.templateId);
  const style = currentStyle(store.state);
  const { disc } = store.state;
  return (tpl.gens || []).map((slot) => {
    const { gen, params } = slotParams(slot, style, disc.title || disc.artist);
    const g = getGenerator(gen);
    const own = style.gens?.[slot.key] || {};
    // Sólo se guarda lo que cambia: el resto sigue a la plantilla (y la semilla, al título).
    const put = (value, opts) => setStyle('gens', { ...style.gens, [slot.key]: { ...own, ...value } }, opts);
    const set = (key, v, { redraw = false, font = '' } = {}) => {
      const now = currentStyle(store.state).gens?.[slot.key] || {};
      commit((s) => {
        const st = currentStyle(s);
        s.styles[s.templateId] = { ...st, gens: { ...st.gens, [slot.key]: { ...now, params: { ...now.params, [key]: v } } } };
        if (font) s.customFonts = withCustomFont(s.customFonts, font);
      }, { key: `gen.${slot.key}.${key}`, ...(redraw ? { rebuild: 'design' } : {}) });
    };
    const skip = slotLinked(slot, style);
    return propSection(slot.label, [
      slot.choices ? row('Representación', select(slotChoice(slot, style).value, slot.choices, (v) => put({ choice: v }, { rebuild: 'design' })), { wide: true }) : null,
      g.needs === 'tracks' || (g.needs === 'maybe-tracks' && params.from === 'tracks') ? durationNote() : null,
      ...generatorControls(gen, params, set, { skip }),
      ...(g.needs === 'image' ? generatorControls(gen, params, set, { skip, tone: true }) : []),
      Object.keys(own.params || {}).length ? h('div', { class: 'field wide' }, button('Restablecer el dibujo', () => put({ params: {} }, { rebuild: 'design' }), { icon: 'undo' })) : null,
    ], { icon: 'sparkles', open: true, id: `tpl.gen.${slot.key}` });
  });
}

const SECTION_ICON = [[/color|fondo/i, 'palette'], [/letra|tipograf|título|texto/i, 'fonts'], [/lista|pista|canc/i, 'tracks'], [/image|foto|carátula|portada|encuadre/i, 'images'], [/medida|espacio|tamaño|margen/i, 'fit']];
const iconFor = (title) => (SECTION_ICON.find(([re]) => re.test(title)) || [null, 'sliders'])[1];

/** Propiedades de la plantilla (inspector sin nada elegido). */
export function templateSections() {
  const tpl = getTemplate(store.state.templateId);
  const style = currentStyle(store.state);
  const decos = decorationToggles();
  const family = familyOf(tpl);
  return [
    family ? h('div', { class: 'insp-sec insp-family' }, row(family.option, select(tpl.id, family.members.map((m) => ({ value: m.id, label: m.name })), switchTemplate))) : null,
    ...genSections(),
    ...tpl.controls.map((sec, i) => propSection(sec.section, sec.items.map((it) => control(it, style)), { icon: iconFor(sec.section), open: i === 0, id: `tpl.${sec.section}` })),
    decos.length ? propSection('Adornos', [h('p', { class: 'help', text: 'También puedes hacer clic en un adorno del lienzo para ocultarlo.' }), ...decos], { icon: 'shapes' }) : null,
    propSection('Avanzado', [autoFitToggle(), h('div', { class: 'field wide' }, button('Restablecer la plantilla', resetTemplate, { icon: 'undo' }))], { icon: 'sliders', id: 'tpl.Avanzado' }),
  ].filter(Boolean);
}

function resetTemplate() {
  if (!confirm('¿Quieres restablecer los ajustes de esta plantilla? Se perderán los cambios hechos en ella (Ctrl+Z para deshacer).')) return;
  commit((s) => { s.styles[s.templateId] = { ...getTemplate(s.templateId).defaults }; }, { rebuild: 'design' });
}

export function switchTemplate(id) {
  commit((s) => {
    setTemplate(s, id);
    if (!s.styles[id]) s.styles[id] = { ...getTemplate(id).defaults };
  }, { rebuild: true });
}
