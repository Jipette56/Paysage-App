// Choix des végétaux : compatibilité avec le lieu et proposition de palette.
import type { LignePalette, Plante, Projet, Role, TypeHaie } from './types';
import { PLANTES } from '../data/plantes';
import { departement } from '../data/departements';
import { aire, aleatoire } from './geometrie';

const INDEX = new Map(PLANTES.map((p) => [p.id, p]));

export function plante(id: string): Plante | undefined {
  return INDEX.get(id);
}

/** Froid de référence du projet : celui du département, -15 °C par défaut. */
export function froidProjet(projet: Pick<Projet, 'departement'>): number {
  return departement(projet.departement)?.froid ?? -15;
}

export interface Compatibilite {
  ok: boolean;
  /** Raisons pour lesquelles la plante ne convient pas au lieu. */
  reserves: string[];
}

export function compatibilite(
  p: Plante,
  projet: Pick<Projet, 'departement' | 'exposition' | 'sol'>,
): Compatibilite {
  const reserves: string[] = [];
  const froid = froidProjet(projet);
  if (p.rusticite > froid) {
    reserves.push(`rustique jusqu'à ${p.rusticite} °C, le lieu descend vers ${froid} °C`);
  }
  if (!p.expositions.includes(projet.exposition)) {
    reserves.push(`ne convient pas à l'exposition « ${projet.exposition} »`);
  }
  if (!p.sols.includes(projet.sol)) {
    reserves.push(`ne convient pas à un sol ${projet.sol}`);
  }
  return { ok: reserves.length === 0, reserves };
}

export function plantesCompatibles(
  projet: Pick<Projet, 'departement' | 'exposition' | 'sol'>,
): Plante[] {
  return PLANTES.filter((p) => compatibilite(p, projet).ok);
}

/** Nombre d'espèces visé par rôle selon la surface du massif. */
function effectifs(surface: number): Record<Role, number> {
  if (surface < 6) return { structure: 1, masse: 3, ponctuation: 1, 'couvre-sol': 1 };
  if (surface < 25) return { structure: 2, masse: 4, ponctuation: 2, 'couvre-sol': 1 };
  return { structure: 3, masse: 5, ponctuation: 2, 'couvre-sol': 2 };
}

/** Part de la surface donnée à chaque rôle. */
const PART_ROLE: Record<Role, number> = {
  structure: 22,
  masse: 50,
  ponctuation: 10,
  'couvre-sol': 18,
};

/**
 * Propose une palette pour un massif : des végétaux adaptés au lieu, choisis
 * d'abord dans le style demandé, en étalant les floraisons sur l'année.
 */
export function proposerPalette(projet: Projet, graine = 1): LignePalette[] {
  const alea = aleatoire(graine * 7919 + 13);
  const surface = aire(projet.forme);
  const candidates = plantesCompatibles(projet).filter(
    (p) => p.type !== 'arbre' && p.type !== 'grimpante',
  );
  // Un sujet ne doit pas écraser le massif : ni trop large, ni trop haut pour sa taille.
  const aLaMesure = (p: Plante) =>
    Math.pow(p.largeur / 100, 2) <= Math.max(0.5, surface / 10) &&
    p.hauteur <= (surface < 12 ? 150 : surface < 40 ? 220 : 400);
  const vise = effectifs(surface);
  const moisCouverts = new Set<number>();
  const choisies: Plante[] = [];

  const note = (p: Plante): number => {
    let n = alea() * 2;
    if (p.styles.includes(projet.style)) n += 5;
    n += p.floraison.filter((m) => !moisCouverts.has(m)).length * 0.6;
    if (p.persistance !== 'caduc') n += 0.8;
    if (projet.contexte === 'talus' && p.role === 'couvre-sol') n += 1.5;
    if (projet.contexte === 'voirie' && p.sols.includes('sec')) n += 1;
    if (projet.contexte === 'pied-de-mur' && p.hauteur >= 80) n += 0.6;
    if (projet.contexte === 'terrasse' && p.floraison.length >= 3) n += 0.8;
    // On évite de répéter le même genre dans une petite palette.
    const genre = p.nomLatin.split(' ')[0];
    if (choisies.some((c) => c.nomLatin.split(' ')[0] === genre)) n -= 3;
    return n;
  };

  const roles: Role[] = ['structure', 'masse', 'ponctuation', 'couvre-sol'];
  for (const role of roles) {
    for (let i = 0; i < vise[role]; i++) {
      const duRole = candidates.filter((p) => p.role === role && !choisies.includes(p));
      if (duRole.length === 0) break;
      // Dans un lieu difficile, faute de sujet à la mesure, on prend les plus petits.
      const mesures = duRole.filter(aLaMesure);
      const reste =
        mesures.length > 0 ? mesures : [...duRole].sort((x, y) => x.largeur - y.largeur).slice(0, 3);
      const meilleure = reste
        .map((p) => ({ p, n: note(p) }))
        .sort((a, b) => b.n - a.n)[0].p;
      choisies.push(meilleure);
      meilleure.floraison.forEach((m) => moisCouverts.add(m));
    }
  }

  // Les parts d'un rôle absent sont redistribuées aux autres.
  const presents = roles.filter((r) => choisies.some((p) => p.role === r));
  const totalParts = presents.reduce((s, r) => s + PART_ROLE[r], 0) || 1;
  return choisies.map((p) => {
    const nb = choisies.filter((c) => c.role === p.role).length;
    return {
      planteId: p.id,
      part: Math.max(1, Math.round((PART_ROLE[p.role] / totalParts / nb) * 100)),
    };
  });
}

export const TYPES_HAIE: { valeur: TypeHaie; label: string; description: string }[] = [
  {
    valeur: 'persistante',
    label: 'Persistante',
    description: "Feuillage toute l'année, pour occulter.",
  },
  {
    valeur: 'champetre',
    label: 'Champêtre',
    description: 'Essences locales en mélange, pour la biodiversité.',
  },
  {
    valeur: 'fleurie',
    label: 'Fleurie',
    description: 'Arbustes à fleurs qui se relaient au fil des saisons.',
  },
  {
    valeur: 'mixte',
    label: 'Mixte',
    description: 'Persistants et arbustes à fleurs alternés.',
  },
];

/** Propose les essences d'une haie selon son type. */
export function proposerHaie(projet: Projet, graine = 1): LignePalette[] {
  const alea = aleatoire(graine * 104729 + 7);
  const base = plantesCompatibles(projet).filter((p) => p.haie);
  const melange = <T>(t: T[]): T[] =>
    t
      .map((v) => ({ v, k: alea() }))
      .sort((a, b) => a.k - b.k)
      .map((x) => x.v);
  const persistantes = melange(base.filter((p) => p.persistance === 'persistant'));
  const champetres = melange(base.filter((p) => p.styles.includes('champetre')));
  const fleuries = melange(
    base.filter((p) => p.floraison.length > 0 && p.couleurFleur !== '' && p.persistance !== 'persistant'),
  );

  let choix: Plante[];
  switch (projet.haie.type) {
    case 'persistante':
      choix = persistantes.slice(0, 2);
      break;
    case 'champetre':
      choix = champetres.slice(0, 6);
      break;
    case 'fleurie':
      choix = fleuries.slice(0, 5);
      break;
    default:
      choix = [...persistantes.slice(0, 2), ...fleuries.slice(0, 3)];
  }
  if (choix.length === 0) choix = melange(base).slice(0, 4);
  return choix.map((p) => ({ planteId: p.id, part: 1 }));
}

/** Un bulbe vendu sec, à l'unité, et non en pot. */
export function bulbeSec(p: Pick<Plante, 'type' | 'contenance' | 'prixAchat'>): boolean {
  return p.type === 'bulbe' && p.contenance <= 0.5 && p.prixAchat < 1.5;
}

/** Libellé du conditionnement à partir de la contenance en litres. */
export function conditionnement(p: Pick<Plante, 'type' | 'contenance' | 'prixAchat'>): string {
  if (bulbeSec(p)) return 'Bulbe sec';
  if (p.contenance <= 0.5) return 'Godet 9 cm';
  return `Conteneur ${String(p.contenance).replace('.', ',')} L`;
}

/**
 * Code court de chaque plante de la palette pour le plan (ex. « Lan » pour
 * Lavandula angustifolia), unique dans le projet.
 */
export function codesPlantes(ids: string[]): Map<string, string> {
  const codes = new Map<string, string>();
  const pris = new Set<string>();
  for (const id of ids) {
    const p = INDEX.get(id);
    const mots = (p?.nomLatin ?? id).replace(/['’]/g, '').split(/\s+/);
    const genre = mots[0] ?? 'X';
    const espece = mots[1] ?? '';
    let code = (genre.charAt(0).toUpperCase() + espece.slice(0, 2).toLowerCase()).padEnd(2, 'x');
    let n = 2;
    const racine = code;
    while (pris.has(code)) code = racine + n++;
    pris.add(code);
    codes.set(id, code);
  }
  return codes;
}
