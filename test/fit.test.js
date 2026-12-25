// Agrandar la letra con pocas canciones y no tocar los proyectos de antes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeState } from '../src/shared/model.js';

const tracks = [{ title: 'Amanecer', duration: 182 }];

test('un proyecto nuevo agranda la lista si hay pocas canciones', () => {
  assert.equal(normalizeState({}).autoGrow, true);
});

test('un proyecto guardado antes de «autoGrow» conserva su letra', () => {
  assert.equal(normalizeState({ tracks }).autoGrow, false);
  assert.equal(normalizeState({ tracks, autoGrow: true }).autoGrow, true);
});
