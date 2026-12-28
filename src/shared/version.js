// Comparación de versiones «1.10.0» > «1.9.3» (con o sin «v» delante). Una de prueba
// («4.2.0-beta.2») va antes que la definitiva y después de la «beta.1».
const parse = (v) => {
  const [main, pre = ''] = String(v).replace(/^v/, '').split('-');
  return [...main.split('.').map(Number), ...Array(3).fill(0)].slice(0, 3).concat(pre ? Number(/\d+$/.exec(pre)?.[0] || 0) : Infinity);
};
export function isNewer(remote, local) {
  const [a, b] = [parse(remote), parse(local)];
  const i = a.findIndex((x, k) => x !== b[k]);
  return i >= 0 && a[i] > b[i];
}
