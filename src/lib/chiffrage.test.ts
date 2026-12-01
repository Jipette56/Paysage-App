import { describe, expect, it } from 'vitest';
import { PLANTES } from '../data/plantes';
import type { Exposition, Projet, Sol, Style } from './types';
import { REGLAGES_DEFAUT, nouveauProjet } from './store';
import { chiffrer, lignesCsv } from './chiffrage';
import { codesPlantes, compatibilite, plante, proposerHaie, proposerPalette } from './composition';
import { especesDePalette, genererPlan } from './placement';
import { rectangle } from './geometrie';

function massif(modif: Partial<Projet> = {}): Projet {
  const p = { ...nouveauProjet('massif'), forme: rectangle(8, 4), departement: '35', ...modif };
  p.palette = proposerPalette(p, 1);
  p.plantes = genererPlan({
    forme: p.forme,
    especes: especesDePalette(p.palette, plante),
    mode: p.plan.mode,
    densite: 1,
    orientation: 0,
    graine: 1,
  });
  return p;
}

describe('base de végétaux', () => {
  it('a des identifiants uniques et des valeurs plausibles', () => {
    expect(new Set(PLANTES.map((p) => p.id)).size).toBe(PLANTES.length);
    for (const p of PLANTES) {
      expect(p.largeur, p.id).toBeGreaterThan(0);
      expect(p.hauteur, p.id).toBeGreaterThan(0);
      expect(p.prixAchat, p.id).toBeGreaterThan(0);
      expect(p.rusticite, p.id).toBeLessThan(0);
      expect(p.expositions.length, p.id).toBeGreaterThan(0);
      expect(p.sols.length, p.id).toBeGreaterThan(0);
    }
  });
});

describe('proposition de palette', () => {
  const expositions: Exposition[] = ['soleil', 'mi-ombre', 'ombre'];
  const sols: Sol[] = ['sec', 'frais', 'humide'];
  const styles: Style[] = ['naturaliste', 'mediterraneen', 'sous-bois', 'japonisant'];

  it('ne propose que des végétaux adaptés au lieu, quel que soit le lieu', () => {
    for (const exposition of expositions) {
      for (const sol of sols) {
        for (const style of styles) {
          const p = { ...nouveauProjet('massif'), exposition, sol, style, departement: '25' };
          const palette = proposerPalette(p, 1);
          expect(palette.length, `${exposition}/${sol}/${style}`).toBeGreaterThanOrEqual(4);
          for (const l of palette) {
            expect(compatibilite(plante(l.planteId)!, p).ok, l.planteId).toBe(true);
          }
        }
      }
    }
  });

  it('écarte les végétaux trop frileux pour le département', () => {
    const jura = { ...nouveauProjet('massif'), style: 'mediterraneen' as const, sol: 'sec' as const, departement: '39' };
    for (const l of proposerPalette(jura, 1)) {
      expect(plante(l.planteId)!.rusticite).toBeLessThanOrEqual(-23);
    }
  });

  it('change de proposition avec la variante', () => {
    const p = nouveauProjet('massif');
    expect(proposerPalette(p, 1)).not.toEqual(proposerPalette(p, 2));
  });

  it('compose une haie avec des essences de haie', () => {
    for (const type of ['persistante', 'champetre', 'fleurie', 'mixte'] as const) {
      const h = nouveauProjet('haie');
      h.haie.type = type;
      const palette = proposerHaie(h, 1);
      expect(palette.length, type).toBeGreaterThanOrEqual(2);
      for (const l of palette) expect(plante(l.planteId)!.haie, l.planteId).toBe(true);
    }
  });

  it('donne un code unique à chaque plante', () => {
    const codes = codesPlantes(PLANTES.map((p) => p.id));
    expect(new Set(codes.values()).size).toBe(PLANTES.length);
  });
});

describe('chiffrage', () => {
  it('compte les plantes du plan et tombe juste', () => {
    const p = massif();
    const c = chiffrer(p, REGLAGES_DEFAUT);
    expect(c.surface).toBeCloseTo(32);
    expect(c.nombrePlantes).toBe(p.plantes.length);
    expect(c.nombrePlantes).toBeGreaterThan(20);
    // Le total est la somme des lignes, au centime.
    const somme = c.lignes.reduce((s, l) => s + l.total, 0);
    expect(c.prixVenteHT).toBeCloseTo(somme, 2);
    expect(c.prixVenteTTC).toBeCloseTo(c.prixVenteHT * 1.2, 1);
    expect(c.debourseSec).toBeCloseTo(c.coutFournitures + c.coutMainOeuvre, 6);
  });

  it('applique frais généraux et marge sur le prix de vente', () => {
    const c = chiffrer(massif(), { ...REGLAGES_DEFAUT, fraisGeneraux: 20, marge: 25 });
    // Revient = déboursé × 1,20 ; vente = revient / 0,75 ; soit un coefficient de 1,6.
    expect(c.coefficient).toBeCloseTo(1.6, 6);
    expect(c.prixVenteHT / c.debourseSec).toBeCloseTo(1.6, 2);
    expect(c.margeMontant / c.prixVenteHT).toBeCloseTo(0.25, 2);
  });

  it('suit le plan : une plante retirée quitte le devis', () => {
    const p = massif();
    const avant = chiffrer(p, REGLAGES_DEFAUT);
    const apres = chiffrer({ ...p, plantes: p.plantes.slice(1) }, REGLAGES_DEFAUT);
    expect(apres.nombrePlantes).toBe(avant.nombrePlantes - 1);
    expect(apres.prixVenteHT).toBeLessThan(avant.prixVenteHT);
  });

  it('utilise le prix personnalisé du végétal', () => {
    const p = massif();
    const id = p.plantes[0].planteId;
    const base = chiffrer(p, REGLAGES_DEFAUT);
    const cher = chiffrer(p, { ...REGLAGES_DEFAUT, prixPlantes: { [id]: plante(id)!.prixAchat + 10 } });
    const quantite = base.comptage.find((x) => x.plante.id === id)!.quantite;
    expect(cher.coutFournitures - base.coutFournitures).toBeCloseTo(quantite * 10, 6);
  });

  it('ajoute toile et bordure à la demande', () => {
    const p = massif();
    const c = chiffrer({ ...p, chiffrage: { ...p.chiffrage, toile: true, bordure: true } }, REGLAGES_DEFAUT);
    expect(c.surfaceToile).toBeCloseTo(35.2);
    expect(c.longueurBordure).toBeCloseTo(24);
    expect(c.lignes.some((l) => l.designation.includes('toile'))).toBe(true);
    expect(c.lignes.some((l) => l.designation.includes('bordure'))).toBe(true);
  });

  it('exporte des lignes de devis lisibles par un tableur', () => {
    const csv = lignesCsv(chiffrer(massif(), REGLAGES_DEFAUT));
    const lignes = csv.replace('﻿', '').trim().split('\r\n');
    expect(lignes[0]).toBe('Désignation;Unité;Quantité;Prix unitaire HT;Total HT');
    expect(lignes.length).toBeGreaterThan(6);
    expect(lignes.every((l) => l.split(';').length === 5)).toBe(true);
  });
});
