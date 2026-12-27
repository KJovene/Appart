// Géométrie relevée sur le plan PDF (échelle 1:60), en mètres.
// Origine : angle intérieur sud-ouest du séjour. x vers la droite du plan, y vers le haut du plan.
// Rectangles : [x0, y0, x1, y1].
const PLAN = {
  nord: 29,        // degrés, sens horaire depuis le haut du plan
  lat: 49.18, lon: -0.37,
  H: 2.5,          // hauteur sous plafond : absente du plan, valeur courante
  murs: [
    [-.37, -.19, 0, .88], [-.37, 2.63, 0, 4.39], [-.37, 5.96, 0, 6.90],           // façade ouest
    [0, 6.54, 1.66, 6.90], [1.66, 6.70, 7.29, 6.90], [1.66, 6.54, 4.14, 6.61],    // nord
    [6.95, 4.75, 7.29, 6.70], [6.95, 4.40, 9.09, 4.75], [6.95, 3.75, 7.00, 4.40], // décroché
    [8.71, 3.65, 9.09, 4.40], [8.71, 2.04, 9.09, 2.67], [8.71, -.19, 9.09, .89],  // est
    [0, -.19, 8.71, 0],                                                           // sud
    [0, 3.69, 3.27, 3.75], [4.17, 3.69, 7.00, 3.75],                              // chambre / séjour
    [8.04, 3.69, 8.12, 4.40], [8.12, 3.93, 8.71, 4.00],                           // placard entrée, GTL
    [4.14, 6.50, 4.20, 6.70], [4.14, 4.94, 4.79, 5.00],                           // placard chambre
    [4.79, 4.76, 4.85, 6.70], [4.79, 3.75, 4.85, 3.83],                           // salle d'eau
    [6.04, 5.79, 6.12, 6.70], [6.12, 5.79, 6.95, 5.88],                           // gaine douche
    [4.59, 0, 4.70, 1.82], [6.09, 0, 6.21, 1.82], [4.70, 1.72, 5.11, 1.82], [6.02, 1.72, 6.09, 1.82], // cellier
    [8.10, 0, 8.19, .62], [8.19, .53, 8.71, .62],                                 // gaine cuisine
    [.19, 0, .28, .28], [0, .20, .19, .28]                                        // descente EP
  ],
  gaines: [[1.66, 6.61, 4.14, 6.70], [6.12, 5.88, 6.95, 6.70], [8.12, 4.00, 8.71, 4.40], [8.19, 0, 8.71, .53], [0, 0, .19, .20], [8.12, 3.71, 8.71, 3.93]],
  ouvertures: [
    { r: [-.37, .88, 0, 2.63], bas: 0, haut: 2.15, type: 'fenetre', x: -.06, vantaux: 2 },
    { r: [-.37, 4.39, 0, 5.96], bas: .95, haut: 2.15, type: 'fenetre', x: -.06, vantaux: 2 },
    { r: [8.71, .89, 9.09, 2.04], bas: 1.05, haut: 2.15, type: 'fenetre', x: 8.77, vantaux: 2 },
    { r: [8.71, 2.67, 9.09, 3.65], bas: 0, haut: 2.10, type: 'porte' },
    { r: [3.27, 3.69, 4.17, 3.75], bas: 0, haut: 2.07, type: 'porte' },
    { r: [4.79, 3.83, 4.85, 4.76], bas: 0, haut: 2.07, type: 'porte' },
    { r: [5.11, 1.72, 6.02, 1.82], bas: 0, haut: 2.07, type: 'porte' },
    { r: [7.00, 3.69, 8.04, 3.75], bas: 0, haut: 2.30, type: 'coulissant' },
    { r: [4.14, 5.00, 4.20, 6.50], bas: 0, haut: 2.30, type: 'coulissant' }
  ],
  // charnière, angle porte fermée, sens d'ouverture, largeur
  portes: [
    { nom: 'porte de la chambre', c: [4.13, 3.71], a: 180, s: 1, w: .83, open: 90 },
    { nom: "porte de la salle d'eau", c: [4.81, 3.87], a: 90, s: 1, w: .83, open: 90 },
    { nom: 'porte du cellier', c: [5.15, 1.79], a: 0, s: 1, w: .83, open: 15 },
    { nom: "porte d'entrée", c: [8.72, 3.60], a: 270, s: -1, w: .92, open: 0 }
  ],
  balcon: { dalle: [-2.14, .07, -.37, 3.67], garde: [[-2.14, .07, -2.06, 3.67], [-2.06, .07, -.37, .15], [-2.06, 3.59, -.37, 3.67]], h: 1.02, grille: [-.56, .88, -.38, 2.63] },
  pieces: [
    { nom: 'Séjour', aire: 19.92, l: [2.3, 2.75], r: [[0, 0, 4.59, 3.72], [4.59, 1.82, 6.2, 3.72]], sol: 'sec' },
    { nom: 'Cuisine', aire: 5.65, l: [7.15, 1.35], r: [[6.21, 0, 8.71, 2.3]], sol: 'sec' },
    { nom: 'Entrée', aire: 3.28, l: [7.45, 3.0], r: [[6.2, 2.3, 8.71, 3.72]], sol: 'sec' },
    { nom: 'Cellier', aire: 2.41, l: [5.4, 1.2], r: [[4.70, 0, 6.09, 1.72]], sol: 'eau' },
    { nom: 'Chambre', aire: 12.41, l: [3.45, 4.75], r: [[0, 3.75, 4.79, 4.94], [0, 4.94, 4.14, 6.54]], sol: 'sec' },
    { nom: "Salle d'eau", aire: 5.40, l: [5.75, 4.95], r: [[4.85, 3.75, 6.95, 5.79], [4.85, 5.79, 6.04, 6.70]], sol: 'eau' },
    { nom: 'Placard', aire: 1.02, l: [4.5, 5.85], r: [[4.20, 5.00, 4.79, 6.70]], sol: 'sec', petit: 1 },
    { nom: 'Placard', aire: .69, l: [7.52, 4.08], r: [[7.00, 3.75, 8.04, 4.40]], sol: 'sec', petit: 1 },
    { nom: 'Balcon', aire: 5.85, l: [-1.25, 1.85], r: [[-2.06, .15, -.37, 3.59]], sol: 'beton' }
  ],
  vues: [
    { nom: 'Séjour', p: [4.45, 2.5], v: [.3, 1.35] }, { nom: 'Cuisine', p: [6.35, 3.2], v: [7.9, .4] },
    { nom: 'Chambre', p: [3.9, 4.05], v: [1.2, 6.1] }, { nom: "Salle d'eau", p: [5.1, 3.95], v: [6.4, 6.3] },
    { nom: 'Cellier', p: [5.5, 2.4], v: [5.45, 0] }, { nom: 'Entrée', p: [8.35, 3.1], v: [2, 1.9] }, { nom: 'Balcon', p: [-1.75, 3.2], v: [1.5, 1.2] }
  ],
  // Mobilier dessiné sur le plan : [type, x, y, rotation°, {ajustements}]
  mobilier: [
    ['lit140', 1.90, 5.59, 0], ['chevet', .94, 6.38, 0, { w: .5, d: .3 }], ['chevet', 2.86, 6.38, 0, { w: .5, d: .3 }],
    ['canape2', 1.455, .56, 180, { w: 1.8, d: .8 }], ['tablebasse', 1.46, 1.55, 0],
    ['tableronde', 3.67, 1.09, 0], ['chaise', 3.28, 1.48, 45], ['chaise', 4.06, 1.48, -45], ['chaise', 3.28, .70, 135], ['chaise', 4.06, .70, -135],
    ['ballon', 5.165, .31, 180, { lock: 1 }], ['lavelinge', 5.785, .31, 180], ['sechelinge', 5.785, .31, 180, { z: .85 }],
    ['frigo', 6.55, .335, 180, { w: .66 }], ['cuisiniere', 7.20, .31, 180], ['lavevaisselle', 7.80, .31, 180],
    ['evier', 8.405, 1.225, 270, { lock: 1 }],
    ['wc', 6.60, 5.465, 0, { lock: 1 }], ['lavabo', 6.72, 4.16, 270, { lock: 1 }], ['douche', 5.445, 6.25, 0, { w: 1.17, lock: 1 }]
  ]
};
