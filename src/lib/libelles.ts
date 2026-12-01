// Libellés affichés pour les choix du parcours.
import type { Contexte, Exposition, Role, Sol, Style, TypePlante } from './types';

interface Option<T> {
  valeur: T;
  label: string;
  description: string;
}

export const CONTEXTES: Option<Contexte>[] = [
  { valeur: 'jardin', label: "Jardin d'agrément", description: 'Massif vu depuis la maison ou la pelouse.' },
  { valeur: 'entree', label: 'Entrée, allée', description: "Accueil soigné, net toute l'année." },
  { valeur: 'pied-de-mur', label: 'Pied de mur', description: 'Contre une façade, un mur ou une clôture.' },
  { valeur: 'terrasse', label: 'Abords de terrasse', description: 'Vu de près, floraisons longues.' },
  { valeur: 'talus', label: 'Talus', description: 'Pente à tenir, couvre-sols en renfort.' },
  { valeur: 'voirie', label: 'Espace public', description: 'Voirie, rond-point, pied d’immeuble.' },
];

export const EXPOSITIONS: Option<Exposition>[] = [
  { valeur: 'soleil', label: 'Plein soleil', description: 'Plus de 6 h de soleil direct.' },
  { valeur: 'mi-ombre', label: 'Mi-ombre', description: 'De 3 à 6 h de soleil.' },
  { valeur: 'ombre', label: 'Ombre', description: 'Moins de 3 h de soleil.' },
];

export const SOLS: Option<Sol>[] = [
  { valeur: 'sec', label: 'Sec', description: 'Drainant, caillouteux, sans arrosage.' },
  { valeur: 'frais', label: 'Frais', description: 'Terre de jardin ordinaire.' },
  { valeur: 'humide', label: 'Humide', description: 'Lourd, argileux, gorgé en hiver.' },
];

export const STYLES: Option<Style>[] = [
  { valeur: 'naturaliste', label: 'Naturaliste', description: 'Vivaces et graminées en mélange.' },
  { valeur: 'contemporain', label: 'Contemporain', description: 'Lignes sobres, masses répétées.' },
  { valeur: 'mediterraneen', label: 'Méditerranéen', description: 'Jardin sec, sans arrosage.' },
  { valeur: 'champetre', label: 'Champêtre', description: 'Floraisons généreuses, esprit campagne.' },
  { valeur: 'sous-bois', label: 'Sous-bois', description: 'Feuillages et fraîcheur à l’ombre.' },
  { valeur: 'graminees', label: 'Graminées', description: 'Mouvement et lumière, peu d’entretien.' },
  { valeur: 'japonisant', label: 'Japonisant', description: 'Formes taillées, feuillages fins.' },
];

export const TYPES_PLANTE: Record<TypePlante, string> = {
  vivace: 'Vivace',
  graminee: 'Graminée',
  arbuste: 'Arbuste',
  'couvre-sol': 'Couvre-sol',
  bulbe: 'Bulbe',
  fougere: 'Fougère',
  aromatique: 'Aromatique',
  grimpante: 'Grimpante',
  arbre: 'Arbre',
};

export const ROLES: Record<Role, string> = {
  structure: 'Structure',
  masse: 'Masse',
  ponctuation: 'Ponctuation',
  'couvre-sol': 'Couvre-sol',
};

export const MOIS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
export const MOIS_LONGS = [
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre',
];

export function libelle<T>(options: Option<T>[], valeur: T): string {
  return options.find((o) => o.valeur === valeur)?.label ?? String(valeur);
}

/** « mai à juillet », « mars, puis septembre à octobre »… */
export function periodeFloraison(mois: number[]): string {
  if (mois.length === 0) return 'floraison discrète';
  const tries = [...new Set(mois)].sort((a, b) => a - b);
  const plages: [number, number][] = [];
  for (const m of tries) {
    const derniere = plages[plages.length - 1];
    if (derniere && derniere[1] === m - 1) derniere[1] = m;
    else plages.push([m, m]);
  }
  return plages
    .map(([a, b]) => (a === b ? MOIS_LONGS[a - 1] : `${MOIS_LONGS[a - 1]} à ${MOIS_LONGS[b - 1]}`))
    .join(', puis ');
}
