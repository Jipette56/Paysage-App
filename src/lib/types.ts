// Modèle de données de l'application.

export type Exposition = 'soleil' | 'mi-ombre' | 'ombre';
export type Sol = 'sec' | 'frais' | 'humide';
export type TypePlante =
  | 'vivace'
  | 'graminee'
  | 'arbuste'
  | 'couvre-sol'
  | 'bulbe'
  | 'fougere'
  | 'aromatique'
  | 'grimpante'
  | 'arbre';
export type Persistance = 'caduc' | 'persistant' | 'semi-persistant';
export type Style =
  | 'naturaliste'
  | 'contemporain'
  | 'mediterraneen'
  | 'champetre'
  | 'sous-bois'
  | 'graminees'
  | 'japonisant';
/** Rôle de la plante dans une composition. */
export type Role = 'structure' | 'masse' | 'ponctuation' | 'couvre-sol';

export interface Plante {
  /** Identifiant stable en kebab-case, ex. « lavandula-angustifolia-hidcote ». */
  id: string;
  nomLatin: string;
  nomCommun: string;
  type: TypePlante;
  /** Hauteur adulte en cm (floraison comprise). */
  hauteur: number;
  /** Diamètre adulte en cm. */
  largeur: number;
  /** Température minimale supportée en °C (ex. -15). */
  rusticite: number;
  expositions: Exposition[];
  sols: Sol[];
  persistance: Persistance;
  /** Mois de floraison, 1 = janvier. Tableau vide si floraison insignifiante. */
  floraison: number[];
  /** Couleur de la fleur en hexadécimal, chaîne vide si insignifiante. */
  couleurFleur: string;
  /** Couleur dominante du feuillage en hexadécimal. */
  couleurFeuillage: string;
  styles: Style[];
  /** Utilisable en haie. */
  haie: boolean;
  /** Contenance du conditionnement courant en litres (0.5 = godet de 9 cm). */
  contenance: number;
  /** Prix d'achat indicatif en € HT, pour ce conditionnement. */
  prixAchat: number;
  role: Role;
  /** Une phrase sur l'entretien, destinée au client. */
  entretien: string;
}

export interface Point {
  x: number;
  y: number;
}

export type ModeRepartition = 'groupes' | 'aleatoire' | 'etage' | 'ilot' | 'rubans' | 'lineaire';

export interface LignePalette {
  planteId: string;
  /** Part de la surface attribuée à cette plante (poids relatif). */
  part: number;
}

export interface PlantePlacee {
  id: string;
  planteId: string;
  x: number;
  y: number;
}

export type TypeProjet = 'massif' | 'haie';

export type Contexte =
  | 'jardin'
  | 'entree'
  | 'pied-de-mur'
  | 'terrasse'
  | 'talus'
  | 'voirie';

export interface OptionsPlan {
  mode: ModeRepartition;
  /** Coefficient de densité : 1 = densité normale, 1.2 = plus serré. */
  densite: number;
  /** Orientation en degrés (sens du « fond » du massif ou des rubans). */
  orientation: number;
  graine: number;
}

export type TypeHaie = 'persistante' | 'champetre' | 'fleurie' | 'mixte';

export interface OptionsHaie {
  type: TypeHaie;
  longueur: number;
  /** Largeur de la bande plantée en m. */
  largeurBande: number;
  rangs: 1 | 2;
  /** Distance entre deux plants sur le rang, en m. */
  espacement: number;
}

export interface OptionsChiffrage {
  /** Épaisseur d'amendement / terreau en cm. */
  epaisseurAmendement: number;
  /** Épaisseur de paillage en cm (0 = pas de paillage). */
  epaisseurPaillage: number;
  /** Toile de paillage sous le paillis. */
  toile: boolean;
  /** Bordure en périphérie. */
  bordure: boolean;
  /** Marge propre au projet, sinon celle des réglages. */
  marge: number | null;
}

export interface Projet {
  id: string;
  type: TypeProjet;
  nom: string;
  client: string;
  adresse: string;
  departement: string;
  creeLe: string;
  modifieLe: string;
  /** Contour du massif en mètres (polygone fermé). */
  forme: Point[];
  haie: OptionsHaie;
  contexte: Contexte;
  exposition: Exposition;
  sol: Sol;
  style: Style;
  palette: LignePalette[];
  plan: OptionsPlan;
  plantes: PlantePlacee[];
  chiffrage: OptionsChiffrage;
  notes: string;
}

export interface Entreprise {
  nom: string;
  adresse: string;
  telephone: string;
  email: string;
  siret: string;
  /** Logo en data URL. */
  logo: string;
  couleur: string;
}

export interface Reglages {
  entreprise: Entreprise;
  /** Coût horaire chargé d'un ouvrier, € HT. */
  tauxHoraire: number;
  /** Frais généraux en % du déboursé sec. */
  fraisGeneraux: number;
  /** Marge en % du prix de vente (taux de marque). */
  marge: number;
  tva: number;
  /** Prix des matériaux. */
  prixAmendementM3: number;
  prixPaillageM3: number;
  prixToileM2: number;
  prixBordureMl: number;
  /** Rendements, en minutes. */
  minPreparationM2: number;
  minPiquetageM2: number;
  minPaillageM2: number;
  minToileM2: number;
  minBordureMl: number;
  minFinitionM2: number;
  /** Coefficient appliqué aux temps de plantation (1 = base). */
  coefPlantation: number;
  /** Prix d'achat personnalisés, par identifiant de plante. */
  prixPlantes: Record<string, number>;
}
