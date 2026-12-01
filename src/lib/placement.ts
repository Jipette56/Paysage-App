// Placement des végétaux sur le plan.
//
// Principe : on calcule un effectif par espèce d'après sa part de surface et
// son encombrement adulte, on pose chaque plante selon le mode de répartition
// choisi, puis une relaxation écarte les plantes qui se gênent sans défaire
// l'organisation d'ensemble.
import type { LignePalette, ModeRepartition, OptionsHaie, Plante, PlantePlacee, Point } from './types';
import { aire, aleatoire, boite, dansPolygone, distanceAuBord, plusProcheDuBord } from './geometrie';

/** Aucun pied à moins de 5 cm du bord du massif. */
const RETRAIT = 0.05;

/** Au-delà, le plan devient illisible et le calcul trop long. */
export const MAX_PLANTES = 4000;

/**
 * Diamètre retenu pour planter et pour dessiner, en mètres. Un couvre-sol
 * s'étale indéfiniment : on le plante bien plus serré que son étalement adulte.
 */
export function diametre(p: Plante): number {
  const d = p.largeur / 100;
  return p.role === 'couvre-sol' ? Math.min(d, 0.7) : d;
}

/** Distance de plantation entre deux sujets d'une même espèce, en mètres. */
export function espacement(p: Plante, densite = 1): number {
  const coef = p.type === 'arbuste' || p.type === 'arbre' ? 0.9 : 0.8;
  const base = Math.max(0.2, diametre(p) * coef);
  return base / Math.sqrt(Math.max(0.2, densite));
}

/** Nombre de plants au m² pour une espèce plantée seule. */
export function densiteM2(p: Plante, densite = 1): number {
  const e = espacement(p, densite);
  return 1 / (e * e);
}

export interface Espece {
  plante: Plante;
  part: number;
}

/** Effectif de chaque espèce pour une surface donnée. */
export function effectifs(especes: Espece[], surface: number, densite: number): number[] {
  const total = especes.reduce((s, e) => s + Math.max(0, e.part), 0);
  if (total <= 0 || surface <= 0) return especes.map(() => 0);
  const brut = especes.map((e) => {
    if (e.part <= 0) return 0;
    const sp = espacement(e.plante, densite);
    return Math.max(1, Math.round((surface * (e.part / total)) / (sp * sp)));
  });
  const somme = brut.reduce((s, n) => s + n, 0);
  if (somme <= MAX_PLANTES) return brut;
  const k = MAX_PLANTES / somme;
  return brut.map((n) => Math.floor(n * k));
}

interface Corps {
  x: number;
  y: number;
  r: number;
  espece: number;
}

function echantillon(poly: Point[], n: number, alea: () => number): Point[] {
  const b = boite(poly);
  const pts: Point[] = [];
  let essais = 0;
  while (pts.length < n && essais < n * 60) {
    essais++;
    const p = { x: b.minX + alea() * b.largeur, y: b.minY + alea() * b.hauteur };
    if (dansPolygone(p, poly) && distanceAuBord(p, poly) >= RETRAIT) pts.push(p);
  }
  return pts;
}

function gauss(alea: () => number): number {
  const u = Math.max(1e-9, alea());
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * alea());
}

/** Suite d'espèces où chacune revient en proportion de sa part. */
function sequencePonderee(parts: number[], longueur: number): number[] {
  const total = parts.reduce((s, p) => s + p, 0) || 1;
  const dette = parts.map(() => 0);
  const suite: number[] = [];
  for (let i = 0; i < longueur; i++) {
    let meilleur = 0;
    for (let k = 0; k < parts.length; k++) {
      dette[k] += parts[k] / total;
      if (dette[k] > dette[meilleur]) meilleur = k;
    }
    dette[meilleur] -= 1;
    suite.push(meilleur);
  }
  return suite;
}

const TAILLE_GROUPE: Record<Plante['role'], number> = {
  structure: 2,
  masse: 7,
  ponctuation: 4,
  'couvre-sol': 9,
};

function positionsInitiales(
  poly: Point[],
  especes: Espece[],
  nombres: number[],
  rayons: number[],
  mode: ModeRepartition,
  orientation: number,
  alea: () => number,
): Corps[] {
  const total = nombres.reduce((s, n) => s + n, 0);
  const reserve = echantillon(poly, Math.max(1500, total * 8), alea);
  if (reserve.length === 0) return [];
  const corps: Corps[] = [];
  const piocher = (liste: Point[]): Point => liste[Math.floor(alea() * liste.length)];
  // Les sujets les plus larges d'abord : ils structurent le massif.
  const ordre = especes.map((_, k) => k).sort((a, b) => rayons[b] - rayons[a]);

  if (mode === 'etage' || mode === 'ilot') {
    // t = 0 devant (ou au bord), t = 1 au fond (ou au cœur).
    const angle = (orientation * Math.PI) / 180;
    const cle = (p: Point) =>
      mode === 'etage'
        ? p.x * Math.sin(angle) - p.y * Math.cos(angle)
        : distanceAuBord(p, poly);
    const tries = reserve.map((p) => ({ p, t: cle(p) })).sort((a, b) => a.t - b.t);
    const parHauteur = especes
      .map((_, k) => k)
      .sort((a, b) => especes[a].plante.hauteur - especes[b].plante.hauteur);
    const surfaces = especes.map((_, k) => nombres[k] * rayons[k] * rayons[k]);
    const somme = surfaces.reduce((s, v) => s + v, 0) || 1;
    let debut = 0;
    for (const k of parHauteur) {
      const part = surfaces[k] / somme;
      const a = Math.floor(debut * tries.length);
      const b = Math.max(a + 1, Math.floor((debut + part) * tries.length));
      const tranche = tries.slice(a, b).map((v) => v.p);
      for (let i = 0; i < nombres[k]; i++) {
        const p = piocher(tranche);
        corps.push({ x: p.x, y: p.y, r: rayons[k], espece: k });
      }
      debut += part;
    }
    return corps;
  }

  if (mode === 'rubans') {
    const angle = (orientation * Math.PI) / 180;
    const largeurRuban = Math.min(2, Math.max(0.5, Math.sqrt(aire(poly)) / 4.5));
    const longueurOnde = largeurRuban * 5;
    const ruban = (p: Point) => {
      const le = p.x * Math.cos(angle) + p.y * Math.sin(angle);
      const tr = -p.x * Math.sin(angle) + p.y * Math.cos(angle);
      const ondule = tr + Math.sin((le / longueurOnde) * 2 * Math.PI) * largeurRuban * 0.35;
      return Math.floor(ondule / largeurRuban);
    };
    const indices = reserve.map(ruban);
    let mini = Infinity;
    let maxi = -Infinity;
    for (const v of indices) {
      if (v < mini) mini = v;
      if (v > maxi) maxi = v;
    }
    const parts = especes.map((_, k) => nombres[k] * rayons[k] * rayons[k]);
    const suite = sequencePonderee(parts, maxi - mini + 1);
    const parEspece: Point[][] = especes.map(() => []);
    reserve.forEach((p, i) => parEspece[suite[indices[i] - mini]].push(p));
    for (const k of ordre) {
      const zone = parEspece[k].length > 0 ? parEspece[k] : reserve;
      for (let i = 0; i < nombres[k]; i++) {
        const p = piocher(zone);
        corps.push({ x: p.x, y: p.y, r: rayons[k], espece: k });
      }
    }
    return corps;
  }

  if (mode === 'groupes') {
    const centres: Point[] = [];
    for (const k of ordre) {
      const n = nombres[k];
      if (n === 0) continue;
      const taille = TAILLE_GROUPE[especes[k].plante.role];
      const nbGroupes = Math.max(1, Math.round(n / taille));
      for (let g = 0; g < nbGroupes; g++) {
        // Parmi quelques candidats, on garde le centre le plus éloigné des autres groupes.
        let centre = piocher(reserve);
        let meilleur = -1;
        for (let c = 0; c < 14; c++) {
          const cand = piocher(reserve);
          let d = Infinity;
          for (const o of centres) d = Math.min(d, Math.hypot(o.x - cand.x, o.y - cand.y));
          if (d > meilleur) {
            meilleur = d;
            centre = cand;
          }
        }
        centres.push(centre);
        const membres = Math.floor(n / nbGroupes) + (g < n % nbGroupes ? 1 : 0);
        const etalement = rayons[k] * Math.sqrt(membres) * 0.9;
        for (let i = 0; i < membres; i++) {
          let p = centre;
          for (let essai = 0; essai < 12; essai++) {
            const cand = {
              x: centre.x + gauss(alea) * etalement,
              y: centre.y + gauss(alea) * etalement,
            };
            if (admis(cand, poly)) {
              p = cand;
              break;
            }
          }
          corps.push({ x: p.x, y: p.y, r: rayons[k], espece: k });
        }
      }
    }
    return corps;
  }

  // Aléatoire maîtrisé.
  for (const k of ordre) {
    for (let i = 0; i < nombres[k]; i++) {
      const p = piocher(reserve);
      corps.push({ x: p.x, y: p.y, r: rayons[k], espece: k });
    }
  }
  return corps;
}

function admis(p: Point, poly: Point[]): boolean {
  return dansPolygone(p, poly) && distanceAuBord(p, poly) >= RETRAIT;
}

/** Écarte les plantes qui se chevauchent, en restant dans le massif. */
function relaxer(corps: Corps[], poly: Point[], alea: () => number) {
  if (corps.length === 0) return;
  // Assez de tours pour que les plantes gagnent les vides ; moins sur un très grand plan.
  const tours = corps.length > 2000 ? 90 : corps.length > 800 ? 140 : 220;
  const rMax = corps.reduce((m, c) => Math.max(m, c.r), 0);
  const maille = Math.max(0.1, rMax * 2);
  const b = boite(poly);
  const colonnes = Math.max(1, Math.ceil(b.largeur / maille) + 1);
  const lignes = Math.max(1, Math.ceil(b.hauteur / maille) + 1);

  for (let tour = 0; tour < tours; tour++) {
    const grille = new Map<number, number[]>();
    corps.forEach((c, i) => {
      const cx = Math.min(colonnes - 1, Math.max(0, Math.floor((c.x - b.minX) / maille)));
      const cy = Math.min(lignes - 1, Math.max(0, Math.floor((c.y - b.minY) / maille)));
      const cle = cy * colonnes + cx;
      const liste = grille.get(cle);
      if (liste) liste.push(i);
      else grille.set(cle, [i]);
    });
    const dx = new Float64Array(corps.length);
    const dy = new Float64Array(corps.length);

    corps.forEach((c, i) => {
      const cx = Math.min(colonnes - 1, Math.max(0, Math.floor((c.x - b.minX) / maille)));
      const cy = Math.min(lignes - 1, Math.max(0, Math.floor((c.y - b.minY) / maille)));
      for (let gy = cy - 1; gy <= cy + 1; gy++) {
        if (gy < 0 || gy >= lignes) continue;
        for (let gx = cx - 1; gx <= cx + 1; gx++) {
          if (gx < 0 || gx >= colonnes) continue;
          const voisins = grille.get(gy * colonnes + gx);
          if (!voisins) continue;
          for (const j of voisins) {
            if (j <= i) continue;
            const o = corps[j];
            const mini = c.r + o.r;
            let ex = o.x - c.x;
            let ey = o.y - c.y;
            let d = Math.hypot(ex, ey);
            if (d >= mini) continue;
            if (d < 1e-6) {
              const a = alea() * Math.PI * 2;
              ex = Math.cos(a);
              ey = Math.sin(a);
              d = 1;
            }
            const pousse = (mini - d) * 0.8;
            // Un gros sujet bouge moins qu'un petit.
            const poidsC = o.r / (c.r + o.r);
            const poidsO = c.r / (c.r + o.r);
            dx[i] -= (ex / d) * pousse * poidsC;
            dy[i] -= (ey / d) * pousse * poidsC;
            dx[j] += (ex / d) * pousse * poidsO;
            dy[j] += (ey / d) * pousse * poidsO;
          }
        }
      }
    });

    // Le feuillage ne déborde pas trop : chaque pied s'écarte un peu du bord.
    corps.forEach((c, i) => {
      const marge = Math.min(c.r * 0.6, 0.3);
      const bord = plusProcheDuBord(c, poly);
      const d = Math.hypot(c.x - bord.x, c.y - bord.y);
      if (d >= marge || d < 1e-6) return;
      dx[i] += ((c.x - bord.x) / d) * (marge - d) * 0.5;
      dy[i] += ((c.y - bord.y) / d) * (marge - d) * 0.5;
    });

    corps.forEach((c, i) => {
      if (dx[i] === 0 && dy[i] === 0) return;
      const pas = Math.min(1, c.r / Math.max(1e-6, Math.hypot(dx[i], dy[i])));
      const nx = c.x + dx[i] * pas;
      const ny = c.y + dy[i] * pas;
      if (admis({ x: nx, y: ny }, poly)) {
        c.x = nx;
        c.y = ny;
      } else if (admis({ x: nx, y: c.y }, poly)) {
        c.x = nx;
      } else if (admis({ x: c.x, y: ny }, poly)) {
        c.y = ny;
      }
    });
  }
}

export interface DemandePlan {
  forme: Point[];
  especes: Espece[];
  mode: ModeRepartition;
  densite: number;
  orientation: number;
  graine: number;
  haie?: OptionsHaie;
}

/** Position de chaque plante d'une haie : un motif répété le long du rang. */
function placerHaie(especes: Espece[], haie: OptionsHaie, graine: number): PlantePlacee[] {
  const pas = Math.max(0.2, haie.espacement);
  const parRang = Math.max(1, Math.floor(haie.longueur / pas));
  const total = Math.min(MAX_PLANTES, parRang * haie.rangs);
  const suite = sequencePonderee(
    especes.map((e) => Math.max(0, e.part)),
    total,
  );
  // « Changer le motif » fait glisser la suite d'un cran, sans toucher aux proportions.
  const decalageMotif = Math.max(0, graine - 1);
  const ecartRangs = Math.min(0.6, haie.largeurBande / 2);
  const marge = (haie.longueur - (parRang - 1) * pas) / 2;
  const placees: PlantePlacee[] = [];
  for (let i = 0; i < total; i++) {
    const rang = haie.rangs === 2 ? i % 2 : 0;
    const position = haie.rangs === 2 ? Math.floor(i / 2) : i;
    // En double rang, le second est décalé d'un demi-pas : plantation en quinconce.
    const x = marge + position * pas + (rang === 1 ? pas / 2 : 0);
    const y =
      haie.rangs === 2
        ? haie.largeurBande / 2 + (rang === 0 ? -ecartRangs / 2 : ecartRangs / 2)
        : haie.largeurBande / 2;
    const espece = especes[suite[(i + decalageMotif) % total]];
    placees.push({
      id: `h${i}`,
      planteId: espece.plante.id,
      x: Math.min(haie.longueur, Math.round(x * 100) / 100),
      y: Math.round(y * 100) / 100,
    });
  }
  return placees;
}

/** Génère le plan de plantation complet. */
export function genererPlan(d: DemandePlan): PlantePlacee[] {
  const especes = d.especes.filter((e) => e.part > 0);
  if (especes.length === 0) return [];
  if (d.mode === 'lineaire' && d.haie) return placerHaie(especes, d.haie, d.graine);
  if (d.forme.length < 3) return [];

  const surface = aire(d.forme);
  const nombres = effectifs(especes, surface, d.densite);
  const rayons = especes.map((e) => espacement(e.plante, d.densite) / 2);
  const alea = aleatoire(d.graine);
  const corps = positionsInitiales(
    d.forme,
    especes,
    nombres,
    rayons,
    d.mode,
    d.orientation,
    alea,
  );
  // Des disques serrés au hasard couvrent au mieux 85 % d'une surface. On gonfle chaque
  // plante un peu au-delà : la pression se répartit et le plan se remplit sans grand vide.
  const sommeR2 = corps.reduce((somme, c) => somme + c.r * c.r, 0);
  const gonflement =
    sommeR2 > 0 ? Math.min(1.25, Math.max(1, Math.sqrt((0.97 * surface) / (Math.PI * sommeR2)))) : 1;
  for (const c of corps) c.r *= gonflement;
  relaxer(corps, d.forme, alea);
  return corps.map((c, i) => ({
    id: `p${d.graine}-${i}`,
    planteId: especes[c.espece].plante.id,
    x: Math.round(c.x * 100) / 100,
    y: Math.round(c.y * 100) / 100,
  }));
}

/** Associe la palette d'un projet aux fiches des plantes (les inconnues sont ignorées). */
export function especesDePalette(
  palette: LignePalette[],
  chercher: (id: string) => Plante | undefined,
): Espece[] {
  const especes: Espece[] = [];
  for (const l of palette) {
    const p = chercher(l.planteId);
    if (p) especes.push({ plante: p, part: l.part });
  }
  return especes;
}

export const MODES: { valeur: ModeRepartition; label: string; description: string }[] = [
  {
    valeur: 'groupes',
    label: 'Par groupes',
    description: 'Chaque espèce en petits groupes répartis dans tout le massif.',
  },
  {
    valeur: 'aleatoire',
    label: 'Mélange naturel',
    description: 'Un mélange homogène, les sujets structurants répartis en premier.',
  },
  {
    valeur: 'etage',
    label: 'Étagé',
    description: 'Les plantes hautes au fond, les basses devant : idéal contre un mur.',
  },
  {
    valeur: 'ilot',
    label: 'Îlot',
    description: 'Les hautes au cœur, les basses en bordure : pour un massif vu de partout.',
  },
  {
    valeur: 'rubans',
    label: 'En rubans',
    description: 'Des bandes ondulées qui se répètent, façon prairie.',
  },
];
