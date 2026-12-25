// Proceso en segundo plano del audio: la interfaz no se para mientras calcula.
import { runJob } from '../shared/audio/jobs.js';

self.onmessage = ({ data: { id, op, data } }) => {
  try {
    const { out, transfer } = runJob(op, data);
    self.postMessage({ id, out }, transfer);
  } catch (e) {
    self.postMessage({ id, error: e.message || String(e) });
  }
};
