// Las fotos de doblar el libreto y meterlo en la caja. El papel es un hueco transparente
// (con sus sombras) y el diseño va debajo: así los dedos y las pestañas quedan por delante.
//
//   cover / back  esquinas de la portada y de la otra cara, en puntos de una foto de 1200 × 900:
//                 arriba-izq., arriba-der., abajo-der. y abajo-izq. del diseño.
// En la tercera el papel está de pie sobre el doblez, así que la portada se ve tumbada.
export const FOLD = [
  { cover: [[600, 251.9], [1093.9, 251.9], [1132, 652.2], [599.2, 649.7]], back: [[106.1, 251.9], [599.2, 251.9], [598.3, 649.7], [69.6, 650.6]] },
  { cover: [[538.7, 263.5], [996.1, 258.6], [1035.1, 669.6], [540.3, 673.8]], back: [[306.6, 88.7], [538.7, 263.5], [540.3, 673.8], [281.8, 532.9]] },
  { cover: [[849.4, 142.5], [975.4, 605.8], [471.5, 777.3], [338.1, 295]] },
  { cover: [[341.4, 205.5], [851.1, 203.9], [890.1, 687], [314.9, 688.7]] },
  { cover: [[343.1, 207.2], [850.3, 203.9], [890.9, 681.2], [332.3, 687.8]] },
];
export const CASE = [
  { cover: [[833.7, 316.6], [1130.4, 313.3], [1174.3, 607.5], [853.6, 609.1]] },
  { back: [[291.7, 285.9], [677.1, 324.9], [615.7, 682.9], [218.8, 641.4]] },
  { back: [[203.9, 280.1], [570.2, 270.2], [551.9, 659.7], [163.3, 658]] },
  { back: [[163.3, 273.5], [559.4, 271.8], [557.7, 663], [131.8, 663]] },
  { cover: [[305.8, 153.3], [931.5, 153.3], [943.9, 735.9], [305, 735.9]] },
];
