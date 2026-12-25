// Las fotos en las que sale la hoja de pegatinas: dónde está la hoja en cada una
// y cómo pasar de sus milímetros a los puntos de la foto. Puro: lo usan
// feed-photo.js y las pruebas.
//
//   quad  esquinas de la hoja, mirándola con el borde que entra primero hacia
//         arriba: arriba-izq., arriba-der., abajo-der. y abajo-izq.
//   clip  contorno del papel que queda a la vista (ruta de SVG). Lo de fuera
//         (dedos, topes del cajón, la propia impresora) va por delante.
//   bow   cuánto se comba el borde izquierdo de la hoja
//   low   el borde que entra primero queda en la parte de abajo de la foto
//
// Todas miden 1200 unidades de ancho: las del cajón y la bandeja, 900 de alto;
// las de los gestos, 800. La hoja va en blanco: las pegatinas las pinta la app.
export const TRAYS = {
  front: { H: 900, quad: [[274, 223.2], [882.3, 223.2], [1000.4, 773.6], [184.3, 773.6]] },
  rear: {
    H: 900, low: true,
    quad: [[785, 656], [326, 532], [490, 62], [927, 145]],
    clip: 'M0 0H1200L930 60 862 118 850 138 806 150 800 168 812 188 838 196 880 190 905 205 897 240 890 300H1200V900H0Z',
  },
};

/** Voltear la hoja como la página de un libro: dos fotos por delante y dos por el dorso. */
export const FLIP = [
  { H: 800, quad: [[339, 13], [861, 13], [861, 754], [341, 754]], clip: 'M342 13 861 14 861 355 838 360 827 374 827 392 832 406 848 437 859 450 862 693 862 750 859 754 341 752 341 445 355 427 373 389 373 374 368 365 341 354 339 16Z' },
  { H: 800, quad: [[460, 103], [774, -35], [648, 789], [438, 669]], clip: 'M690 0 763 0 763 5 741 186 728 334 723 357 702 363 691 382 691 405 702 451 678 579 653 774 648 786 638 786 443 670 443 470 448 458 446 445 454 443 474 390 470 376 446 363 461 107 462 99 469 94 544 67Z' },
  { H: 800, back: true, bow: 29, quad: [[434, -39], [717, 83], [698, 703], [466, 813]], clip: 'M438 0 525 0 654 54 715 85 709 370 706 374 691 378 683 390 688 453 691 458 690 496 696 507 694 528 699 534 696 538 699 538 702 570 698 699 677 714 496 800 466 800 432 546 427 419 422 414 422 331 418 325 419 237Z' },
  { H: 800, back: true, quad: [[339, 14], [861, 14], [861, 749], [341, 749]], clip: 'M342 14 859 14 862 18 859 352 837 358 826 376 827 395 845 430 859 450 861 746 858 749 344 749 341 746 341 443 360 418 373 389 370 365 357 355 341 352 339 18Z' },
];

/** Meterla en el cajón: vacío, dejarla, arrimar las guías y cerrar (ahí ya está medio dentro). */
export const LOAD = [
  { H: 800 },
  { H: 800, back: true, quad: [[364, 106], [831, 104], [904, 692], [290, 689]], clip: 'M714 104 827 104 830 107 872 427 870 435 851 435 838 445 835 466 843 490 886 552 904 688 901 691 294 690 291 678 312 522 338 496 358 456 355 437 342 427 328 427 325 411 365 109 368 106Z' },
  { H: 800, back: true, quad: [[351, 103], [849, 101], [891, 691], [310, 691]], clip: 'M694 101 830 101 846 110 862 251 859 286 870 414 870 424 862 435 862 453 874 475 891 688 888 691 814 691 803 680 414 680 402 691 314 691 310 688 310 674 320 546 325 531 328 477 338 453 333 419 342 301 339 253 350 114 360 106 378 102Z' },
  { H: 800, back: true, quad: [[371, -85], [822, -85], [888, 456], [307, 456]], clip: 'M450 91 845 96 859 165 854 174 854 190 877 365 882 379 880 390 888 453 885 456 806 456 802 443 795 438 453 438 406 440 400 445 395 458 310 458 307 446 334 232 338 198 334 162 342 107 368 94Z' },
];

/** Lleva los milímetros de la hoja a los puntos de la foto (Gauss, 8 incógnitas). */
export function homography(quad, w, hgt) {
  const m = [];
  [[0, 0], [w, 0], [w, hgt], [0, hgt]].forEach(([X, Y], i) => {
    const [x, y] = quad[i];
    m.push([X, Y, 1, 0, 0, 0, -x * X, -x * Y, x], [0, 0, 0, X, Y, 1, -y * X, -y * Y, y]);
  });
  for (let c = 0; c < 8; c += 1) {
    let p = c;
    for (let r = c + 1; r < 8; r += 1) if (Math.abs(m[r][c]) > Math.abs(m[p][c])) p = r;
    [m[c], m[p]] = [m[p], m[c]];
    for (let r = 0; r < 8; r += 1) {
      if (r === c) continue;
      const k = m[r][c] / m[c][c];
      for (let j = c; j < 9; j += 1) m[r][j] -= k * m[c][j];
    }
  }
  const s = m.map((row, i) => row[8] / row[i]);
  return (x, y) => { const d = s[6] * x + s[7] * y + 1; return [(s[0] * x + s[1] * y + s[2]) / d, (s[3] * x + s[4] * y + s[5]) / d]; };
}

/**
 * De un punto de la hoja (mm, mirando las pegatinas con ARRIBA arriba) a donde
 * cae en la foto: girada si se mete al revés y, vista por el dorso, en espejo.
 */
export function placer({ quad, bow = 0 }, cfg, back) {
  const { w, h } = cfg.page;
  // Las fotos son de un A4: otro formato se centra a lo largo, sin deformar los círculos.
  const tall = (w * 297) / 210;
  const at = homography(quad, w, tall);
  return (x, y) => {
    let u = cfg.rotated ? w - x : x;
    if (back) u = w - u;
    const v = (cfg.rotated ? h - y : y) + (tall - h) / 2;
    const [px, py] = at(u, v);
    return [px - bow * 4 * (v / tall) * (1 - v / tall) * (1 - u / w), py];
  };
}
