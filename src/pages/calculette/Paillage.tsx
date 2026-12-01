// Paillage : volume, sacs, big-bags et tonnage selon le matériau.
import {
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

export type ClePaillage =
  | 'ecorce'
  | 'brf'
  | 'copeaux'
  | 'chanvre'
  | 'pouzzolane'
  | 'ardoise'
  | 'gravier';

export interface MateriauPaillage {
  cle: ClePaillage;
  label: string;
  /** Paillage minéral : vendu à la tonne. */
  mineral: boolean;
  /** Masse volumique en vrac, en t/m³. */
  densite: number;
  /** Épaisseur conseillée, en cm : valeur par défaut puis fourchette. */
  epaisseur: number;
  epaisseurMin: number;
  epaisseurMax: number;
  /** Prix indicatif en vrac, en € HT par m³. */
  prixM3: number;
}

export const MATERIAUX_PAILLAGE: MateriauPaillage[] = [
  {
    cle: 'ecorce',
    label: 'Écorce de pin',
    mineral: false,
    densite: 0.25,
    epaisseur: 7,
    epaisseurMin: 5,
    epaisseurMax: 8,
    prixM3: 65,
  },
  {
    cle: 'brf',
    label: 'BRF / bois raméal fragmenté',
    mineral: false,
    densite: 0.35,
    epaisseur: 5,
    epaisseurMin: 3,
    epaisseurMax: 5,
    prixM3: 35,
  },
  {
    cle: 'copeaux',
    label: 'Copeaux de bois',
    mineral: false,
    densite: 0.25,
    epaisseur: 7,
    epaisseurMin: 5,
    epaisseurMax: 8,
    prixM3: 45,
  },
  {
    cle: 'chanvre',
    label: 'Paillis de chanvre / miscanthus',
    mineral: false,
    densite: 0.12,
    epaisseur: 5,
    epaisseurMin: 4,
    epaisseurMax: 6,
    prixM3: 130,
  },
  {
    cle: 'pouzzolane',
    label: 'Pouzzolane',
    mineral: true,
    densite: 1,
    epaisseur: 5,
    epaisseurMin: 4,
    epaisseurMax: 6,
    prixM3: 110,
  },
  {
    cle: 'ardoise',
    label: 'Ardoise pilée',
    mineral: true,
    densite: 1.45,
    epaisseur: 5,
    epaisseurMin: 4,
    epaisseurMax: 6,
    prixM3: 220,
  },
  {
    cle: 'gravier',
    label: 'Gravier',
    mineral: true,
    densite: 1.5,
    epaisseur: 5,
    epaisseurMin: 4,
    epaisseurMax: 6,
    prixM3: 80,
  },
];

export function trouverPaillage(cle: string): MateriauPaillage {
  return MATERIAUX_PAILLAGE.find((m) => m.cle === cle) ?? MATERIAUX_PAILLAGE[0];
}

export interface EntreesPaillage {
  /** Surface à pailler, en m². */
  surface: number;
  /** Épaisseur de paillage, en cm. */
  epaisseur: number;
  materiau: ClePaillage;
  /** Masse volumique en vrac, en t/m³. */
  densite: number;
  /** Prix du matériau, en € HT par m³. */
  prixM3: number;
}

export interface SortiesPaillage {
  /** Volume de paillage, en m³. */
  volume: number;
  litres: number;
  /** Masse correspondante, en tonnes. */
  tonnes: number;
  mineral: boolean;
  /** Nombre de sacs de 50 L. */
  sacs50: number;
  /** Nombre de big-bags de 1 m³. */
  bigBags: number;
  /** Surface couverte par un sac de 50 L, en m² (NaN si l'épaisseur est nulle). */
  surfaceParSac: number;
  /** Coût de fourniture, en € HT. */
  prix: number;
}

export const LITRES_PAR_SAC = 50;

const premier = MATERIAUX_PAILLAGE[0];

export const DEFAUTS_PAILLAGE: EntreesPaillage = {
  surface: 50,
  epaisseur: premier.epaisseur,
  materiau: premier.cle,
  densite: premier.densite,
  prixM3: premier.prixM3,
};

const pos = (n: number): number => (Number.isFinite(n) && n > 0 ? n : 0);

const plafond = (n: number): number => (Number.isFinite(n) && n > 0 ? Math.ceil(n - 1e-9) : 0);

const avecUnite = (n: number, unite: string, decimales = 2): string =>
  Number.isFinite(n) ? `${fmt(n, decimales)} ${unite}` : '—';

/** Volume = surface × épaisseur ; les conditionnements sont arrondis à l'unité supérieure. */
export function calculerPaillage(e: EntreesPaillage): SortiesPaillage {
  const epaisseurM = pos(e.epaisseur) / 100;
  const volume = pos(e.surface) * epaisseurM;
  return {
    volume,
    litres: volume * 1000,
    tonnes: volume * pos(e.densite),
    mineral: trouverPaillage(e.materiau).mineral,
    sacs50: plafond((volume * 1000) / LITRES_PAR_SAC),
    bigBags: plafond(volume),
    surfaceParSac: epaisseurM > 0 ? LITRES_PAR_SAC / 1000 / epaisseurM : NaN,
    prix: volume * pos(e.prixM3),
  };
}

export default function Paillage() {
  const [e, setE] = useMemo2<EntreesPaillage>('calc-paillage', DEFAUTS_PAILLAGE);
  const maj =
    <K extends keyof EntreesPaillage>(cle: K) =>
    (v: EntreesPaillage[K]) =>
      setE((p) => ({ ...p, [cle]: v }));

  const mat = trouverPaillage(e.materiau);
  const s = calculerPaillage(e);
  const epaisseur = pos(e.epaisseur);
  const tropFin = epaisseur > 0 && epaisseur < mat.epaisseurMin;
  const tropEpais = epaisseur > mat.epaisseurMax;

  const changerMateriau = (cle: ClePaillage) => {
    const m = trouverPaillage(cle);
    setE((p) => ({
      ...p,
      materiau: m.cle,
      epaisseur: m.epaisseur,
      densite: m.densite,
      prixM3: m.prixM3,
    }));
  };

  return (
    <PageCalc
      titre="Paillage"
      intro="Volume de paillis à commander pour un massif, en vrac, en sacs de 50 L ou en big-bags, avec le tonnage pour les paillages minéraux."
    >
      <Saisie titre="Massif">
        <Nombre label="Surface à pailler" valeur={e.surface} onChange={maj('surface')} unite="m²" />
        <Choix<ClePaillage>
          label="Matériau"
          valeur={mat.cle}
          options={MATERIAUX_PAILLAGE.map((m) => ({ valeur: m.cle, label: m.label }))}
          onChange={changerMateriau}
          aide="Changer de matériau remet l'épaisseur, la masse volumique et le prix à leurs valeurs usuelles."
        />
        <Nombre
          label="Épaisseur"
          valeur={e.epaisseur}
          onChange={maj('epaisseur')}
          unite="cm"
          aide={`Conseillé : ${fmt(mat.epaisseurMin)} à ${fmt(mat.epaisseurMax)} cm.`}
        />
      </Saisie>

      <Saisie titre="Matériau">
        <Nombre
          label="Masse volumique en vrac"
          valeur={e.densite}
          onChange={maj('densite')}
          unite="t/m³"
          aide={`Valeur usuelle : ${fmt(mat.densite)} t/m³.`}
        />
        <Nombre
          label="Prix du matériau"
          valeur={e.prixM3}
          onChange={maj('prixM3')}
          unite="€ HT/m³"
        />
      </Saisie>

      <Resultats>
        <Chiffre
          label="Volume de paillage"
          valeur={fmt(s.volume, 2)}
          unite="m³"
          note={`soit ${fmt(s.litres, 0)} litres`}
        />
        <Chiffre label="Coût de fourniture" valeur={euro(s.prix)} unite="HT" />
        <Ligne label="Sacs de 50 L" valeur={avecUnite(s.sacs50, 'sacs', 0)} />
        <Ligne label="Big-bags de 1 m³" valeur={avecUnite(s.bigBags, 'big-bags', 0)} />
        <Ligne
          label={s.mineral ? 'Tonnage à commander' : 'Poids indicatif à transporter'}
          valeur={
            s.mineral ? avecUnite(s.tonnes, 't', 2) : avecUnite(s.tonnes * 1000, 'kg', 0)
          }
          fort={s.mineral}
        />
        <Ligne label="Un sac de 50 L couvre" valeur={avecUnite(s.surfaceParSac, 'm²', 2)} />
        {tropFin && (
          <Note>
            Épaisseur inférieure aux {fmt(mat.epaisseurMin)} cm conseillés pour ce matériau : le
            paillage freinera mal les adventices et se dégarnira vite.
          </Note>
        )}
        {tropEpais && (
          <Note>
            Épaisseur supérieure aux {fmt(mat.epaisseurMax)} cm conseillés pour ce matériau :
            au-delà, l'eau et l'air atteignent mal le sol.
          </Note>
        )}
        <Note>
          Volume calculé en place, sans marge, avec une masse volumique en vrac de{' '}
          {fmt(pos(e.densite))} t/m³.{' '}
          {s.mineral
            ? "Les paillages minéraux se commandent à la tonne : vérifiez la masse volumique auprès de la carrière, elle varie avec la granulométrie et l'humidité."
            : 'Les paillages organiques se tassent et se décomposent : prévoyez un complément de 1 à 2 cm tous les deux à trois ans.'}
        </Note>
      </Resultats>
    </PageCalc>
  );
}
