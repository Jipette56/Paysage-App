// Données de l'application, enregistrées dans le navigateur (localStorage).
import { useSyncExternalStore } from 'react';
import type { Projet, Reglages, TypeProjet } from './types';
import { identifiant, rectangle } from './geometrie';

const CLE_PROJETS = 'paysage-projets-v1';
const CLE_REGLAGES = 'paysage-reglages-v1';

export const REGLAGES_DEFAUT: Reglages = {
  entreprise: {
    nom: '',
    adresse: '',
    telephone: '',
    email: '',
    siret: '',
    logo: '',
    couleur: '#1d4d43',
  },
  tauxHoraire: 42,
  fraisGeneraux: 18,
  marge: 30,
  tva: 20,
  prixAmendementM3: 55,
  prixPaillageM3: 62,
  prixToileM2: 1.1,
  prixBordureMl: 9.5,
  minPreparationM2: 12,
  minPiquetageM2: 2,
  minPaillageM2: 5,
  minToileM2: 2.5,
  minBordureMl: 10,
  minFinitionM2: 3,
  coefPlantation: 1,
  prixPlantes: {},
};

function lire<T>(cle: string, defaut: T): T {
  try {
    const brut = localStorage.getItem(cle);
    return brut ? (JSON.parse(brut) as T) : defaut;
  } catch {
    return defaut;
  }
}

interface Etat {
  projets: Projet[];
  reglages: Reglages;
}

function chargerReglages(): Reglages {
  const r = lire<Partial<Reglages>>(CLE_REGLAGES, {});
  return {
    ...REGLAGES_DEFAUT,
    ...r,
    entreprise: { ...REGLAGES_DEFAUT.entreprise, ...(r.entreprise ?? {}) },
    prixPlantes: { ...(r.prixPlantes ?? {}) },
  };
}

let etat: Etat = {
  projets: lire<Projet[]>(CLE_PROJETS, []),
  reglages: chargerReglages(),
};

const abonnes = new Set<() => void>();

function publier(suivant: Etat) {
  etat = suivant;
  try {
    localStorage.setItem(CLE_PROJETS, JSON.stringify(etat.projets));
    localStorage.setItem(CLE_REGLAGES, JSON.stringify(etat.reglages));
  } catch {
    /* stockage plein ou indisponible : l'état reste en mémoire */
  }
  abonnes.forEach((f) => f());
}

function sAbonner(f: () => void) {
  abonnes.add(f);
  return () => abonnes.delete(f);
}

export function useProjets(): Projet[] {
  return useSyncExternalStore(sAbonner, () => etat.projets);
}

export function useProjet(id: string | undefined): Projet | undefined {
  return useSyncExternalStore(sAbonner, () => etat.projets.find((p) => p.id === id));
}

export function useReglages(): Reglages {
  return useSyncExternalStore(sAbonner, () => etat.reglages);
}

export function nouveauProjet(type: TypeProjet): Projet {
  const maintenant = new Date().toISOString();
  const haie = {
    type: 'champetre' as const,
    longueur: 20,
    largeurBande: 1,
    rangs: 1 as const,
    espacement: 0.8,
  };
  return {
    id: identifiant(),
    type,
    nom: type === 'massif' ? 'Nouveau massif' : 'Nouvelle haie',
    client: '',
    adresse: '',
    departement: '',
    creeLe: maintenant,
    modifieLe: maintenant,
    forme: type === 'massif' ? rectangle(6, 3) : rectangle(haie.longueur, haie.largeurBande),
    haie,
    contexte: 'jardin',
    exposition: 'soleil',
    sol: 'frais',
    style: type === 'massif' ? 'naturaliste' : 'champetre',
    palette: [],
    plan: {
      mode: type === 'massif' ? 'groupes' : 'lineaire',
      densite: 1,
      orientation: 0,
      graine: 1,
    },
    plantes: [],
    chiffrage: {
      epaisseurAmendement: type === 'massif' ? 5 : 3,
      epaisseurPaillage: 7,
      toile: false,
      bordure: false,
      marge: null,
    },
    notes: '',
  };
}

export function creerProjet(type: TypeProjet): Projet {
  const p = nouveauProjet(type);
  publier({ ...etat, projets: [p, ...etat.projets] });
  return p;
}

export function majProjet(id: string, modif: Partial<Projet> | ((p: Projet) => Partial<Projet>)) {
  publier({
    ...etat,
    projets: etat.projets.map((p) =>
      p.id === id
        ? {
            ...p,
            ...(typeof modif === 'function' ? modif(p) : modif),
            modifieLe: new Date().toISOString(),
          }
        : p,
    ),
  });
}

export function supprimerProjet(id: string) {
  publier({ ...etat, projets: etat.projets.filter((p) => p.id !== id) });
}

export function dupliquerProjet(id: string): Projet | undefined {
  const source = etat.projets.find((p) => p.id === id);
  if (!source) return undefined;
  const maintenant = new Date().toISOString();
  const copie: Projet = {
    ...structuredClone(source),
    id: identifiant(),
    nom: source.nom + ' (copie)',
    creeLe: maintenant,
    modifieLe: maintenant,
  };
  publier({ ...etat, projets: [copie, ...etat.projets] });
  return copie;
}

export function majReglages(modif: Partial<Reglages>) {
  publier({ ...etat, reglages: { ...etat.reglages, ...modif } });
}

/** Sauvegarde complète (projets et réglages) sous forme de texte JSON. */
export function exporterDonnees(): string {
  return JSON.stringify({ version: 1, ...etat }, null, 2);
}

/** Restaure une sauvegarde. Renvoie un message d'erreur, ou null si tout va bien. */
export function importerDonnees(texte: string): string | null {
  try {
    const d = JSON.parse(texte) as Partial<Etat>;
    if (!Array.isArray(d.projets) || typeof d.reglages !== 'object' || d.reglages === null) {
      return "Ce fichier n'est pas une sauvegarde de l'application.";
    }
    publier({
      projets: d.projets,
      reglages: {
        ...REGLAGES_DEFAUT,
        ...d.reglages,
        entreprise: { ...REGLAGES_DEFAUT.entreprise, ...(d.reglages.entreprise ?? {}) },
        prixPlantes: { ...(d.reglages.prixPlantes ?? {}) },
      },
    });
    return null;
  } catch {
    return 'Fichier illisible.';
  }
}
