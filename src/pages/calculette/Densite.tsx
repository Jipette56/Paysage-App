// Densité & conversions : passer du volume à la masse pour un matériau en vrac.
import {
  Bascule,
  Chiffre,
  Choix,
  Ligne,
  Nombre,
  Note,
  PageCalc,
  Resultats,
  Saisie,
  euro,
  fmt,
  useMemo2,
} from '../../composants/Calc';

export type CleMateriau =
  | 'terre'
  | 'sable'
  | 'gravier'
  | 'grave'
  | 'toutvenant'
  | 'compost'
  | 'terreau'
  | 'ecorce'
  | 'brf'
  | 'pouzzolane'
  | 'ardoise'
  | 'beton'
  | 'enrobe'
  | 'eau';

export interface Materiau {
  cle: CleMateriau;
  label: string;
  /** Masse volumique en vrac, en t/m³. */
  densite: number;
}

export const MATERIAUX: Materiau[] = [
  { cle: 'terre', label: 'Terre végétale', densite: 1.3 },
  { cle: 'sable', label: 'Sable 0/4', densite: 1.6 },
  { cle: 'gravier', label: 'Gravier / gravillon', densite: 1.5 },
  { cle: 'grave', label: 'Grave 0/31,5', densite: 1.8 },
  { cle: 'toutvenant', label: 'Tout-venant 0/80', densite: 1.7 },
  { cle: 'compost', label: 'Compost', densite: 0.6 },
  { cle: 'terreau', label: 'Terreau', densite: 0.4 },
  { cle: 'ecorce', label: 'Écorce de pin', densite: 0.25 },
  { cle: 'brf', label: 'BRF / copeaux de bois', densite: 0.3 },
  { cle: 'pouzzolane', label: 'Pouzzolane', densite: 1 },
  { cle: 'ardoise', label: 'Ardoise pilée', densite: 1.45 },
  { cle: 'beton', label: 'Béton frais', densite: 2.4 },
  { cle: 'enrobe', label: 'Enrobé (compacté)', densite: 2.35 },
  { cle: 'eau', label: 'Eau', densite: 1 },
];

export function trouverMateriau(cle: string): Materiau {
  return MATERIAUX.find((m) => m.cle === cle) ?? MATERIAUX[0];
}

export type UniteQuantite = 'm3' | 'l' | 't' | 'kg';
export type BasePrix = 'tonne' | 'm3';

export interface EntreesDensite {
  materiau: CleMateriau;
  /** Masse volumique retenue, en t/m³ (modifiable). */
  densite: number;
  quantite: number;
  unite: UniteQuantite;
  /** Prix unitaire en € HT, facultatif (0 = non renseigné). */
  prix: number;
  /** Unité à laquelle se rapporte le prix. */
  basePrix: BasePrix;
}

/**
 * Toutes les grandeurs qui dépendent de la masse volumique valent NaN
 * (affiché « — ») tant que celle-ci n'est pas strictement positive.
 */
export interface SortiesDensite {
  m3: number;
  litres: number;
  tonnes: number;
  kg: number;
  /** Prix ramené au m³ et à la tonne, en € HT. */
  prixM3: number;
  prixTonne: number;
  /** Coût de la quantité saisie, en € HT. */
  cout: number;
}

export const DEFAUTS_DENSITE: EntreesDensite = {
  materiau: 'grave',
  densite: 1.8,
  quantite: 10,
  unite: 't',
  prix: 25,
  basePrix: 'tonne',
};

const pos = (n: number): number => (Number.isFinite(n) && n > 0 ? n : 0);

const avecUnite = (n: number, unite: string, decimales = 2): string =>
  Number.isFinite(n) ? `${fmt(n, decimales)} ${unite}` : '—';

/** masse (t) = volume (m³) × masse volumique (t/m³) ; prix au m³ = prix à la tonne × masse volumique. */
export function calculerDensite(e: EntreesDensite): SortiesDensite {
  const d = pos(e.densite);
  const q = pos(e.quantite);
  const prix = pos(e.prix);

  let m3: number;
  let tonnes: number;
  if (e.unite === 't' || e.unite === 'kg') {
    tonnes = e.unite === 't' ? q : q / 1000;
    m3 = d > 0 ? tonnes / d : NaN;
  } else {
    m3 = e.unite === 'm3' ? q : q / 1000;
    tonnes = d > 0 ? m3 * d : NaN;
  }

  let prixM3: number;
  let prixTonne: number;
  if (e.basePrix === 'tonne') {
    prixTonne = prix;
    prixM3 = d > 0 ? prix * d : NaN;
  } else {
    prixM3 = prix;
    prixTonne = d > 0 ? prix / d : NaN;
  }

  return {
    m3,
    litres: m3 * 1000,
    tonnes,
    kg: tonnes * 1000,
    prixM3,
    prixTonne,
    cout: e.basePrix === 'tonne' ? tonnes * prixTonne : m3 * prixM3,
  };
}

const UNITES: { valeur: UniteQuantite; label: string }[] = [
  { valeur: 'm3', label: 'm³' },
  { valeur: 'l', label: 'litres' },
  { valeur: 't', label: 'tonnes' },
  { valeur: 'kg', label: 'kg' },
];

export default function Densite() {
  const [e, setE] = useMemo2<EntreesDensite>('calc-densite', DEFAUTS_DENSITE);
  const maj =
    <K extends keyof EntreesDensite>(cle: K) =>
    (v: EntreesDensite[K]) =>
      setE((p) => ({ ...p, [cle]: v }));

  const mat = trouverMateriau(e.materiau);
  const s = calculerDensite(e);
  const unite = UNITES.find((u) => u.valeur === e.unite) ?? UNITES[0];
  const avecPrix = pos(e.prix) > 0;
  const densiteModifiee = pos(e.densite) !== mat.densite;

  const changerMateriau = (cle: CleMateriau) => {
    const m = trouverMateriau(cle);
    setE((p) => ({ ...p, materiau: m.cle, densite: m.densite }));
  };

  return (
    <PageCalc
      titre="Densité & conversions"
      intro="Convertir un volume en tonnage, ou l'inverse, pour les matériaux courants du chantier, et comparer un prix à la tonne avec un prix au m³."
    >
      <Saisie titre="Matériau">
        <Choix<CleMateriau>
          label="Matériau"
          valeur={mat.cle}
          options={MATERIAUX.map((m) => ({ valeur: m.cle, label: m.label }))}
          onChange={changerMateriau}
        />
        <Nombre
          label="Masse volumique"
          valeur={e.densite}
          onChange={maj('densite')}
          unite="t/m³"
          aide={`Valeur usuelle : ${fmt(mat.densite)} t/m³. Modifiable d'après le bon de pesée ou la fiche du fournisseur.`}
        />
      </Saisie>

      <Saisie titre="Quantité">
        <Nombre
          label="Quantité"
          valeur={e.quantite}
          onChange={maj('quantite')}
          unite={unite.label}
        />
        <Bascule<UniteQuantite>
          label="Unité de la quantité"
          valeur={unite.valeur}
          options={UNITES}
          onChange={maj('unite')}
        />
      </Saisie>

      <Saisie titre="Prix (facultatif)">
        <Nombre
          label="Prix unitaire"
          valeur={e.prix}
          onChange={maj('prix')}
          unite={e.basePrix === 'tonne' ? '€ HT/t' : '€ HT/m³'}
          aide="Laisser à 0 pour ne convertir que les quantités."
        />
        <Bascule<BasePrix>
          label="Prix exprimé"
          valeur={e.basePrix}
          options={[
            { valeur: 'tonne', label: 'À la tonne' },
            { valeur: 'm3', label: 'Au m³' },
          ]}
          onChange={maj('basePrix')}
        />
      </Saisie>

      <Resultats>
        <Chiffre label="Volume" valeur={fmt(s.m3, 3)} unite="m³" />
        <Chiffre label="Masse" valeur={fmt(s.tonnes, 3)} unite="t" />
        <Ligne label="En litres" valeur={avecUnite(s.litres, 'L', 0)} />
        <Ligne label="En kilogrammes" valeur={avecUnite(s.kg, 'kg', 0)} />
        {avecPrix && (
          <>
            <Ligne label="Prix à la tonne" valeur={`${euro(s.prixTonne)} HT`} />
            <Ligne label="Prix au m³" valeur={`${euro(s.prixM3)} HT`} />
            <Ligne label="Coût de la quantité saisie" valeur={`${euro(s.cout)} HT`} fort />
          </>
        )}
        <Note>
          Conversion faite avec une masse volumique en vrac de {fmt(pos(e.densite))} t/m³ pour «{' '}
          {mat.label} »
          {densiteModifiee ? ` (valeur usuelle : ${fmt(mat.densite)} t/m³)` : ''}. Elle varie
          couramment de 10 à 20 % avec l'humidité, la granulométrie et le tassement : un matériau
          mouillé ou compacté pèse plus lourd au m³.
        </Note>
      </Resultats>
    </PageCalc>
  );
}
