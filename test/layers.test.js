import test from 'node:test';
import assert from 'node:assert/strict';
import { readProjectFile } from '../src/shared/project-file.js';
import { makeLayer, normalizeLayers, fillPlaceholders, layerValues, unknownFields } from '../src/shared/layers.js';
import { alignUnits, boundsOf, moveBy, reorder, snapBox, spreadUnits, transformAll, unitsOf, withGroups } from '../src/shared/layer-ops.js';
import { normalizeState, placeholderValues, defaultState, setTemplate } from '../src/shared/model.js';

test('las capas nuevas y las guardadas se completan', () => {
  const t = makeLayer('text', { text: 'Hola' });
  assert.equal(t.type, 'text');
  assert.ok(t.id && t.w > 0 && t.size > 0);
  const [n] = normalizeLayers([{ type: 'rect', x: '10', w: -3 }, { type: 'nada' }, null]);
  assert.equal(n.x, 10);
  assert.ok(n.w >= 0.5);
  assert.equal(normalizeLayers([{ type: 'nada' }]).length, 0);
});

test('los proyectos antiguos se abren sin capas', () => {
  const s = normalizeState({ tracks: [] });
  assert.deepEqual(s.layers, []);
});

const at = (l, x, y) => boundsOf({ ...l, x, y });
const near = (a, b) => assert.ok(Math.abs(a - b) < 0.01, `${a} ≠ ${b}`);

test('los imanes llevan al centro y a los bordes de otras capas', () => {
  const a = makeLayer('rect', { w: 20, h: 10 });
  const r = snapBox(at(a, 59.4, 30), []);
  near(r.dx, 0.6);
  assert.deepEqual(r.guides, [{ axis: 'x', at: 60 }]);
  const b = makeLayer('rect', { x: 20, y: 80, w: 10, h: 10 });
  const r2 = snapBox(at(a, 36, 85.4), [boundsOf(b)]);
  near(36 + r2.dx, 35); // borde izquierdo de a (26) con el derecho de b (25)
  near(85.4 + r2.dy, 85); // centro de a con el borde de abajo de b
  const free = snapBox(at(a, 33, 33), []);
  assert.deepEqual([free.dx, free.dy, free.guides.length, free.gaps.length], [0, 0, 0, 0]);
});

test('los imanes cuentan el giro de la capa', () => {
  const a = makeLayer('rect', { w: 40, h: 10, rot: 90 }); // de pie: 10 × 40
  near(5.5 + snapBox(at(a, 5.5, 45), []).dx, 5); // su borde, en el filo de la hoja
});

test('los imanes buscan el mismo hueco entre capas', () => {
  const box = (left, right) => ({ left, right, top: 30, bottom: 40 });
  const between = snapBox(box(33.3, 43.3), [box(12, 22), box(54, 64)]);
  near(33.3 + between.dx, 33);
  assert.equal(between.gaps.length, 2);
  const after = snapBox(box(43.4, 53.4), [box(8, 18), box(26, 36)]); // hueco de 8
  near(43.4 + after.dx, 44);
});

test('alinear y repartir: por huecos, y cada grupo como una pieza', () => {
  const l = makeLayer('rect', { w: 20, h: 10 });
  const page = { left: 0, top: 0, right: 120, bottom: 120 };
  const one = unitsOf([l], [l.id]);
  near(60 + alignUnits(one, 'left', page)[l.id].x, 10);
  near(60 + alignUnits(one, 'bottom', page)[l.id].y, 115);
  const ls = [
    makeLayer('rect', { id: 'a', x: 10, w: 20 }), makeLayer('rect', { id: 'b', x: 100, w: 20 }),
    makeLayer('rect', { id: 'c', x: 30, w: 10, group: 'g' }), makeLayer('rect', { id: 'd', x: 42, w: 10, group: 'g' }),
  ];
  const units = unitsOf(ls, ['a', 'b', 'c', 'd']);
  assert.equal(units.length, 3);
  moveBy(ls, spreadUnits(units, 'x'));
  assert.deepEqual(ls.map((x) => x.x), [10, 100, 49, 61]); // huecos de 24 a cada lado
});

test('grupos: se eligen enteros y los que se quedan sueltos se deshacen', () => {
  const ls = normalizeLayers([{ type: 'rect', id: 'a', group: 'g' }, { type: 'rect', id: 'b', group: 'g' }, { type: 'rect', id: 'c', group: 'solo' }, { type: 'rect', id: 'd', group: 7 }]);
  assert.deepEqual(withGroups(ls, ['a']), ['a', 'b']);
  assert.deepEqual(ls.map((l) => l.group), ['g', 'g', '', '']);
  const split = normalizeLayers(['list', 'list', 'cover'].map((panel, i) => ({ type: 'rect', id: String(i), panel, group: 'g' })));
  assert.equal(split[0].group, split[1].group);
  assert.equal(split[2].group, '');
});

test('orden: se mueve en bloque y salta las capas de otras páginas', () => {
  const ls = ['a', 'x', 'b', 'c'].map((id) => makeLayer('rect', { id, panel: id === 'x' ? 'cover' : 'list' }));
  const ids = (list) => list.map((l) => l.id).join('');
  assert.equal(ids(reorder(ls, ['a'], 'up')), 'xbac');
  assert.equal(ids(reorder(ls, ['b'], 'down')), 'baxc');
  assert.equal(ids(reorder(ls, ['a', 'b'], 'front')), 'xcab');
  assert.equal(ids(reorder(ls, ['c'], 'up')), 'axbc');
});

test('escalar y girar varias a la vez', () => {
  const ls = [makeLayer('rect', { x: 50, y: 60, w: 10, h: 4 }), makeLayer('text', { x: 70, y: 60, w: 10, h: 4, size: 12 })];
  const big = transformAll(ls, { k: 2, cx: 60, cy: 60 });
  assert.deepEqual([big[0].x, big[1].x, big[0].w, big[1].size], [40, 80, 20, 24]);
  const turned = transformAll(ls, { rot: 90, cx: 60, cy: 60 });
  assert.deepEqual([turned[0].x, turned[0].y, turned[0].rot], [60, 50, 90]);
  assert.equal(ls[0].x, 50); // no toca las originales
});

test('los textos usan los datos del disco', () => {
  assert.equal(fillPlaceholders('{artista} — {titulo} {raro}', { artista: 'A', titulo: 'B' }), 'A — B {raro}');
});

test('datos del disco: el año sale de la fecha y las erratas se avisan', () => {
  const s = defaultState();
  s.disc.date = '12/03/1998';
  s.disc.show.date = true;
  const v = placeholderValues(s);
  assert.equal(fillPlaceholders('({año})', v), '(1998)');
  assert.deepEqual(unknownFields('{artista} {titlo} {constructor}', v), ['{titlo}', '{constructor}']);
});

test('una página en piezas: los datos siguen unidos, se guarda y se va al cambiar de plantilla', () => {
  assert.equal(fillPlaceholders('{cancion1} · {cancion9}', layerValues({}, [{ number: 1, title: 'Amanecer', duration: '3:02' }])), 'Amanecer · ');
  const s = defaultState();
  s.layers = [makeLayer('text', { panel: 'list', tpl: true, text: '{cancion1}' }), makeLayer('rect', { panel: 'list' })];
  s.detached = { list: { bg: '#fff0e0', tracks: 3 }, otra: { bg: 'red' }, cd: { bg: 'url(x)' } };
  const back = readProjectFile(JSON.stringify({ format: 'cdbook', version: 1, state: s, assets: {} }));
  assert.equal(back.ok, true, back.reason);
  assert.deepEqual(back.state.detached, { list: { bg: '#fff0e0', tracks: 3 }, cd: { bg: '#ffffff', tracks: 0 } });
  assert.equal(back.state.layers[0].tpl, true);
  setTemplate(back.state, 'b-suiza');
  assert.deepEqual(back.state.detached, {});
  assert.deepEqual(back.state.layers.map((l) => l.type), ['rect']);
});
