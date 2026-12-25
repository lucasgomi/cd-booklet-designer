// Retoque de fotos en segundo plano: con una foto de móvil la interfaz no se para.
import { applyLook } from '../shared/photo-look.js';

self.onmessage = ({ data: { id, px, w, h, look } }) => {
  try {
    applyLook(px, w, h, look);
    self.postMessage({ id, px }, [px.buffer]);
  } catch (e) {
    self.postMessage({ id, error: e.message || String(e) });
  }
};
