// Du plan au prix de vente : comptage, quantités, temps de travail, déboursé,
// frais généraux, marge et lignes de devis.
import type { Plante, Projet, Reglages } from './types';
import { aire, perimetre } from './geometrie';
import { bulbeSec, conditionnement, plante as chercherPlante } from './composition';

/** Temps de plantation d'un sujet, en minutes, selon son conditionnement. */
export function minutesPlantation(contenance: number): number {
  if (contenance <= 0.5) return 1.5;
  if (contenance <= 1) return 2;
  if (contenance <= 2) return 3.5;
  if (contenance <= 3) return 4.5;
  if (contenance <= 5) return 7;
  if (contenance <= 7.5) return 9;
  if (contenance <= 10) return 12;
  if (contenance <= 15) return 16;
  if (contenance <= 30) return 30;
  return 45;
}

export interface Comptage {
  plante: Plante;
  quantite: number;
  prixAchat: number;
}

export type Categorie = 'travaux' | 'vegetaux' | 'fournitures';

export interface LigneDevis {
  categorie: Categorie;
  designation: string;
  unite: string;
  quantite: number;
  /** Fournitures de la ligne, € HT. */
  fournitures: number;
  /** Temps de travail de la ligne, en heures. */
  heures: number;
  /** Déboursé sec de la ligne (fournitures + main-d'œuvre). */
  debourse: number;
  prixUnitaire: number;
  total: number;
}

export interface Chiffrage {
  surface: number;
  perimetre: number;
  comptage: Comptage[];
  nombrePlantes: number;
  volumeAmendement: number;
  volumePaillage: number;
  surfaceToile: number;
  longueurBordure: number;
  lignes: LigneDevis[];
  heures: number;
  coutFournitures: number;
  coutMainOeuvre: number;
  debourseSec: number;
  fraisGeneraux: number;
  prixRevient: number;
  margePct: number;
  margeMontant: number;
  /** Coefficient de vente : prix de vente / déboursé sec. */
  coefficient: number;
  prixVenteHT: number;
  tva: number;
  prixVenteTTC: number;
}

const cents = (n: number) => Math.round(n * 100) / 100;
const minuscule = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/** Compte les plantes posées sur le plan, espèce par espèce. */
export function compter(projet: Projet, reglages: Reglages): Comptage[] {
  const parId = new Map<string, number>();
  for (const pl of projet.plantes) parId.set(pl.planteId, (parId.get(pl.planteId) ?? 0) + 1);
  const comptage: Comptage[] = [];
  // On suit l'ordre de la palette, puis les plantes ajoutées à la main.
  const ordre = [...projet.palette.map((l) => l.planteId), ...parId.keys()];
  const vus = new Set<string>();
  for (const id of ordre) {
    if (vus.has(id)) continue;
    vus.add(id);
    const p = chercherPlante(id);
    const quantite = parId.get(id) ?? 0;
    if (!p || quantite === 0) continue;
    comptage.push({ plante: p, quantite, prixAchat: reglages.prixPlantes[id] ?? p.prixAchat });
  }
  return comptage;
}

export function chiffrer(projet: Projet, reglages: Reglages): Chiffrage {
  const surface = aire(projet.forme);
  const perim = projet.type === 'haie' ? projet.haie.longueur * 2 : perimetre(projet.forme);
  const comptage = compter(projet, reglages);
  const o = projet.chiffrage;
  const taux = reglages.tauxHoraire;

  const volumeAmendement = cents(surface * (o.epaisseurAmendement / 100));
  const volumePaillage = cents(surface * (o.epaisseurPaillage / 100));
  // 10 % de recouvrement et de chutes sur la toile.
  const surfaceToile = o.toile ? cents(surface * 1.1) : 0;
  const longueurBordure = o.bordure ? cents(perim) : 0;

  const brutes: Omit<LigneDevis, 'prixUnitaire' | 'total' | 'debourse'>[] = [];
  const ajouter = (
    categorie: Categorie,
    designation: string,
    unite: string,
    quantite: number,
    fournitures: number,
    minutes: number,
  ) => {
    if (quantite <= 0) return;
    brutes.push({ categorie, designation, unite, quantite, fournitures, heures: minutes / 60 });
  };

  ajouter(
    'travaux',
    'Préparation du sol : désherbage, décompactage et nivellement',
    'm²',
    cents(surface),
    0,
    surface * reglages.minPreparationM2,
  );
  ajouter(
    'fournitures',
    `Fourniture et incorporation d'amendement organique (${o.epaisseurAmendement} cm)`,
    'm³',
    volumeAmendement,
    volumeAmendement * reglages.prixAmendementM3,
    volumeAmendement * 25,
  );
  ajouter(
    'fournitures',
    'Fourniture et pose de toile de paillage',
    'm²',
    surfaceToile,
    surfaceToile * reglages.prixToileM2,
    surfaceToile * reglages.minToileM2,
  );
  ajouter(
    'travaux',
    'Piquetage et mise en place des végétaux selon le plan',
    'm²',
    cents(surface),
    0,
    surface * reglages.minPiquetageM2,
  );
  for (const c of comptage) {
    ajouter(
      'vegetaux',
      `Fourniture et plantation — ${c.plante.nomLatin} (${minuscule(conditionnement(c.plante))})`,
      'u',
      c.quantite,
      c.quantite * c.prixAchat,
      c.quantite *
        // Un bulbe sec se plante au plantoir, bien plus vite qu'un godet.
        (bulbeSec(c.plante) ? 0.5 : minutesPlantation(c.plante.contenance)) *
        reglages.coefPlantation,
    );
  }
  ajouter(
    'fournitures',
    `Fourniture et mise en œuvre de paillage (${o.epaisseurPaillage} cm)`,
    'm³',
    volumePaillage,
    volumePaillage * reglages.prixPaillageM3,
    surface * reglages.minPaillageM2,
  );
  ajouter(
    'fournitures',
    'Fourniture et pose de bordure en périphérie',
    'ml',
    longueurBordure,
    longueurBordure * reglages.prixBordureMl,
    longueurBordure * reglages.minBordureMl,
  );
  ajouter(
    'travaux',
    'Arrosage de plombage, nettoyage et finitions',
    'm²',
    cents(surface),
    0,
    surface * reglages.minFinitionM2,
  );

  const heures = brutes.reduce((s, l) => s + l.heures, 0);
  const coutFournitures = brutes.reduce((s, l) => s + l.fournitures, 0);
  const coutMainOeuvre = heures * taux;
  const debourseSec = coutFournitures + coutMainOeuvre;
  const fraisGeneraux = debourseSec * (reglages.fraisGeneraux / 100);
  const prixRevient = debourseSec + fraisGeneraux;
  const margePct = Math.min(90, Math.max(0, o.marge ?? reglages.marge));
  // Marge exprimée en part du prix de vente (taux de marque).
  const venteTheorique = prixRevient / (1 - margePct / 100);
  const coefficient = debourseSec > 0 ? venteTheorique / debourseSec : 0;

  // Le prix de vente est la somme des lignes arrondies : le devis tombe juste.
  const lignes: LigneDevis[] = brutes.map((l) => {
    const debourse = l.fournitures + l.heures * taux;
    const prixUnitaire = cents((debourse / l.quantite) * coefficient);
    return { ...l, debourse, prixUnitaire, total: cents(prixUnitaire * l.quantite) };
  });
  const prixVenteHT = cents(lignes.reduce((s, l) => s + l.total, 0));
  const tva = cents(prixVenteHT * (reglages.tva / 100));

  return {
    surface,
    perimetre: perim,
    comptage,
    nombrePlantes: comptage.reduce((s, c) => s + c.quantite, 0),
    volumeAmendement,
    volumePaillage,
    surfaceToile,
    longueurBordure,
    lignes,
    heures,
    coutFournitures,
    coutMainOeuvre,
    debourseSec,
    fraisGeneraux,
    prixRevient,
    margePct,
    margeMontant: prixVenteHT - prixRevient,
    coefficient,
    prixVenteHT,
    tva,
    prixVenteTTC: cents(prixVenteHT + tva),
  };
}

function champCsv(v: string | number): string {
  const texte = typeof v === 'number' ? String(v).replace('.', ',') : v;
  return /[";\n]/.test(texte) ? `"${texte.replace(/"/g, '""')}"` : texte;
}

/** Lignes de devis au format CSV (séparateur point-virgule, lisible par Excel). */
export function lignesCsv(c: Chiffrage): string {
  const lignes = [
    ['Désignation', 'Unité', 'Quantité', 'Prix unitaire HT', 'Total HT'],
    ...c.lignes.map((l) => [l.designation, l.unite, l.quantite, l.prixUnitaire, l.total]),
  ];
  return '﻿' + lignes.map((l) => l.map(champCsv).join(';')).join('\r\n') + '\r\n';
}

/** Demande de prix fournisseur au format CSV. */
export function fournisseurCsv(c: Chiffrage): string {
  const lignes: (string | number)[][] = [
    ['Désignation', 'Nom commun', 'Conditionnement', 'Quantité'],
    ...c.comptage.map((x) => [
      x.plante.nomLatin,
      x.plante.nomCommun,
      conditionnement(x.plante),
      x.quantite,
    ]),
  ];
  if (c.volumeAmendement > 0) lignes.push(['Amendement organique', '', 'm³', c.volumeAmendement]);
  if (c.volumePaillage > 0) lignes.push(['Paillage', '', 'm³', c.volumePaillage]);
  if (c.surfaceToile > 0) lignes.push(['Toile de paillage', '', 'm²', c.surfaceToile]);
  if (c.longueurBordure > 0) lignes.push(['Bordure', '', 'ml', c.longueurBordure]);
  return '﻿' + lignes.map((l) => l.map(champCsv).join(';')).join('\r\n') + '\r\n';
}

export function telecharger(nomFichier: string, contenu: string, type = 'text/csv;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([contenu], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nomFichier;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
