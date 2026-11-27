import { config } from '../config';
import type { Reseau } from './chaussee';

// Plan du parking, vu de dessus : x vers la droite, z vers le bas de l'écran.
// Le parc des expos est au nord (z négatif), la route d'entrée arrive par l'ouest.
//
//   ── trottoir ──────────────── parc des expos
//   rangée A  ▮▮▮▮▮ ┊ ▮▮▮▮▮
//   allée 1   ═══════════════
//   rangée B  ▮▮▮▮▮ ┊ ▮▮▮▮▮
//   ── trottoir central ────────
//   rangée C  ▮▮▮▮▮ ┊ ▮▮▮▮▮
//   allée 2   ═══════════════ ◄── portail ◄── route d'entrée
//   rangée D  ▮▮▮▮▮ ┊ ▮▮▮▮▮
//   ── trottoir ──────────────

export interface Place {
  id: number;
  x: number;
  z: number;
  // Rotation de la voiture garée (le nez vers le fond de la place).
  angle: number;
}

export interface Rect {
  x1: number;
  z1: number;
  x2: number;
  z2: number;
}

const p = config.parking;
const demiPassage = p.largeurAlleePietonne / 2;
const largeurDemiRangee = p.placesParDemiRangee * p.largeurPlace;
const xBord = demiPassage + largeurDemiRangee;

// Bords nord des bandes, du nord au sud, parking centré sur z = 0.
const zA = -(4 * p.profondeurPlace + 2 * p.largeurAllee + p.largeurTrottoirCentral) / 2;
const zAllee1 = zA + p.profondeurPlace;
const zB = zAllee1 + p.largeurAllee;
const zTrottoirCentral = zB + p.profondeurPlace;
const zC = zTrottoirCentral + p.largeurTrottoirCentral;
const zAllee2 = zC + p.profondeurPlace;
const zD = zAllee2 + p.largeurAllee;
const zFin = zD + p.profondeurPlace;

// Rangées : bord nord et sens du nez des voitures (vers l'allée opposée).
const rangees = [
  { z: zA, angle: Math.PI }, // nez au nord
  { z: zB, angle: 0 }, // nez au sud
  { z: zC, angle: Math.PI },
  { z: zD, angle: 0 },
];

function creerPlaces(): Place[] {
  const places: Place[] = [];
  for (const rangee of rangees) {
    const zCentre = rangee.z + p.profondeurPlace / 2;
    for (const cote of [-1, 1]) {
      for (let i = 0; i < p.placesParDemiRangee; i++) {
        const x = cote * (demiPassage + (i + 0.5) * p.largeurPlace);
        places.push({ id: places.length, x, z: zCentre, angle: rangee.angle });
      }
    }
  }
  return places;
}

export const places = creerPlaces();

// Places déjà occupées au début de la partie, réparties dans le parking.
export const placesOccupeesAuDepart: number[] = (() => {
  const nombre = config.parking.voituresGareesAuDepart;
  const pas = Math.floor(places.length / nombre);
  return Array.from({ length: nombre }, (_, i) => (i * pas + 3 * i) % places.length);
})();

// Place qui contient le point (x, z) du sol, ou null.
export function placeSous(x: number, z: number): Place | null {
  return (
    places.find((pl) => Math.abs(x - pl.x) <= p.largeurPlace / 2 && Math.abs(z - pl.z) <= p.profondeurPlace / 2) ?? null
  );
}

// Point de l'allée situé juste devant l'entrée de la place (l'allée qui la dessert).
export function entreeDePlace(pl: Place): { x: number; z: number; versPlace: number } {
  // Le nez de la voiture garée pointe vers (sin angle, cos angle) : on entre en marche avant.
  const versPlace = Math.cos(pl.angle) > 0 ? 1 : -1;
  return { x: pl.x, z: pl.z - versPlace * (p.profondeurPlace / 2 + p.largeurAllee / 2), versPlace };
}

// Voies de circulation latérales qui relient les deux allées.
const largeurVoieLaterale = p.largeurAllee;
const xExterieur = xBord + largeurVoieLaterale;

const trottoirNord: Rect = { x1: -xExterieur, z1: zA - p.largeurTrottoir, x2: xExterieur, z2: zA };
const trottoirCentral: Rect = { x1: -xBord, z1: zTrottoirCentral, x2: xBord, z2: zC };
const trottoirSud: Rect = { x1: -xExterieur, z1: zFin, x2: xExterieur, z2: zFin + p.largeurTrottoir };
const trottoirs: Rect[] = [
  trottoirNord,
  trottoirCentral,
  trottoirSud,
  { x1: -demiPassage, z1: zA, x2: demiPassage, z2: zAllee1 },
  { x1: -demiPassage, z1: zB, x2: demiPassage, z2: zTrottoirCentral },
  { x1: -demiPassage, z1: zC, x2: demiPassage, z2: zAllee2 },
  { x1: -demiPassage, z1: zD, x2: demiPassage, z2: zFin },
];

export const plan = {
  asphalte: { x1: -xExterieur, z1: zA, x2: xExterieur, z2: zFin } as Rect,
  allees: [
    { x1: -xExterieur, z1: zAllee1, x2: xExterieur, z2: zB },
    { x1: -xExterieur, z1: zAllee2, x2: xExterieur, z2: zD },
  ] as Rect[],
  trottoirs,
  rangees: rangees.map((r) => r.z),
  xBord,
  demiPassage,
  zNord: zA,
  zSud: zFin,
  zTrottoirNord: (trottoirNord.z1 + trottoirNord.z2) / 2,
  zTrottoirCentral: (trottoirCentral.z1 + trottoirCentral.z2) / 2,
  zTrottoirSud: (trottoirSud.z1 + trottoirSud.z2) / 2,
  // Centre de l'allée par laquelle arrivent les voitures.
  zEntree: zAllee2 + p.largeurAllee / 2,
  // Entrée du parking (pas de barrière : elle reste levée dès 8 h).
  xPortail: -xExterieur,
  // Ligne peinte sur la route où la tête de file s'arrête pour attendre l'agent.
  xLigneArret: -xExterieur - 1,
};

export function hauteurSol(x: number, z: number): number {
  return trottoirs.some((r) => x >= r.x1 && x <= r.x2 && z >= r.z1 && z <= r.z2) ? p.hauteurTrottoir : 0;
}

// Chaussée sur laquelle une voiture peut venir vers l'agent : lignes médianes de la
// voie d'arrivée (depuis la ligne d'arrêt), des deux allées et des deux voies latérales.
const xOuest = plan.asphalte.x1 + largeurVoieLaterale / 2;
const xEst = plan.asphalte.x2 - largeurVoieLaterale / 2;
const zNordAllee = zAllee1 + p.largeurAllee / 2;
const zSudAllee = plan.zEntree;

export const chaussee: Reseau = {
  noeuds: [
    { x: plan.xLigneArret, z: plan.zEntree + config.routeEntree.largeur / 4 },
    { x: xOuest, z: zSudAllee },
    { x: xEst, z: zSudAllee },
    { x: xEst, z: zNordAllee },
    { x: xOuest, z: zNordAllee },
  ],
  aretes: [
    [0, 1],
    [1, 2],
    [2, 3],
    [3, 4],
    [4, 1],
  ],
};
