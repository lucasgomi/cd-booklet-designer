import { normalizeState } from '../shared/model.js';

/** Los otros discos de la colección que van en la hoja de pegatinas: [{ slot, state, assets }]. */
export const readOthers = (payload) => (Array.isArray(payload.others) ? payload.others : []).slice(0, 8)
  .filter((o) => Number.isInteger(o?.slot) && o.state && typeof o.state === 'object')
  .map((o) => ({ slot: o.slot, state: normalizeState(o.state), assets: o.assets || {} }));
