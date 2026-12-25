import test from 'node:test';
import assert from 'node:assert/strict';
import { errorText } from '../src/shared/error-text.js';

test('los errores del sistema se explican y los internos no llegan a la pantalla', (t) => {
  t.mock.method(console, 'warn', () => {});
  assert.equal(errorText(new Error("Error invoking remote method 'project:save': Error: ENOSPC: no space left on device, write")), 'No queda espacio libre en el disco.');
  assert.match(errorText(Object.assign(new Error('x'), { code: 'EACCES' })), /permiso/);
  assert.match(errorText(new Error("ENOENT: no such file or directory, open 'C:\\\\de la casa'")), /No se encuentra/);
  assert.equal(errorText(new TypeError("Cannot read properties of undefined (reading 'la')")), 'Error inesperado. Vuelve a intentarlo.');
  assert.equal(errorText(new Error('Failed to generate PDF')), 'Error inesperado. Vuelve a intentarlo.');
  assert.equal(errorText(null, 'No se puede leer.'), 'No se puede leer.');
});

test('los mensajes propios se conservan', () => {
  assert.equal(errorText(new Error("Error invoking remote method 'export:pdf': Error: La exportación ha tardado demasiado. Prueba con una resolución menor.")), 'La exportación ha tardado demasiado. Prueba con una resolución menor.');
  assert.equal(errorText(new Error('Formato no compatible o archivo dañado')), 'Formato no compatible o archivo dañado.');
});
