// Gazon : semis ou placage en rouleaux, terre végétale et engrais de fond.
import {
  Bascule,
  Chiffre,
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

export type ModeGazon = 'semis' | 'rouleaux';

export interface EntreesGazon {
  /** Surface à engazonner, en m². */
  surface: number;
  mode: ModeGazon;
  /** Dose de semis, en g/m². */
  dose: number;
  /** Conditionnement des semences, en kg par sac (5 ou 10). */
  sacKg: number;
  /** Prix des semences, en € HT par kg. */
  prixSemenceKg: number;
  /** Pertes à la découpe des rouleaux, en %. */
  perte: number;
  /** Prix du gazon en rouleaux, en € HT par rouleau de 1 m². */
  prixRouleau: number;
  /** Épaisseur de terre végétale apportée, en cm (0 = pas d'apport). */
  epaisseurTerre: number;
  /** Prix de la terre végétale, en € HT par m³. */
  prixTerreM3: number;
  /** Dose d'engrais starter, en g/m² (0 = pas d'engrais). */
  doseEngrais: number;
  /** Prix de l'engrais, en € HT par kg. */
  prixEngraisKg: number;
}

export interface SortiesGazon {
  /** Semis : masse de semences nécessaire, en kg. */
  semencesKg: number;
  /** Semis : nombre de sacs (NaN si le conditionnement est nul). */
  sacsSemence: number;
  coutSemence: number;
  /** Placage : surface à commander, pertes comprises, en m². */
  surfaceRouleaux: number;
  rouleaux: number;
  /** Placage : nombre de palettes de 50 m². */
  palettes: number;
  coutRouleaux: number;
  /** Terre végétale, en m³ en place. */
  terreM3: number;
  coutTerre: number;
  engraisKg: number;
  /** Sacs d'engrais de 25 kg. */
  sacsEngrais: number;
  coutEngrais: number;
  /** Coût du gazon seul, selon la technique choisie, en € HT. */
  coutGazon: number;
  /** Coût total des fournitures, en € HT. */
  coutTotal: number;
}

/** Un rouleau standard : 0,40 m × 2,50 m. */
export const LARGEUR_ROULEAU = 0.4;
export const LONGUEUR_ROULEAU = 2.5;
export const SURFACE_ROULEAU = LARGEUR_ROULEAU * LONGUEUR_ROULEAU;
/** Surface de gazon par palette, en m². */
export const SURFACE_PALETTE = 50;
/** Conditionnement de l'engrais, en kg par sac. */
export const SAC_ENGRAIS_KG = 25;

export const DEFAUTS_GAZON: EntreesGazon = {
  surface: 200,
  mode: 'semis',
  dose: 35,
  sacKg: 10,
  prixSemenceKg: 8,
  perte: 5,
  prixRouleau: 4.5,
  epaisseurTerre: 0,
  prixTerreM3: 40,
  doseEngrais: 30,
  prixEngraisKg: 2.2,
};

const pos = (n: number): number => (Number.isFinite(n) && n > 0 ? n : 0);

const plafond = (n: number): number => (Number.isFinite(n) && n > 0 ? Math.ceil(n - 1e-9) : 0);

const avecUnite = (n: number, unite: string, decimales = 2): string =>
  Number.isFinite(n) ? `${fmt(n, decimales)} ${unite}` : '—';

const pluriel = (n: number, mot: string): string => `${fmt(n, 0)} ${mot}${n > 1 ? 's' : ''}`;

/**
 * Semis : kg = surface × dose / 1000, en sacs entiers.
 * Rouleaux : nombre = surface × (1 + pertes) / 1 m², par palettes de 50 m².
 */
export function calculerGazon(e: EntreesGazon): SortiesGazon {
  const surface = pos(e.surface);

  const sacKg = pos(e.sacKg);
  const semencesKg = (surface * pos(e.dose)) / 1000;
  const sacsSemence = sacKg > 0 ? plafond(semencesKg / sacKg) : NaN;
  const coutSemence = sacsSemence * sacKg * pos(e.prixSemenceKg);

  const surfaceRouleaux = surface * (1 + pos(e.perte) / 100);
  const rouleaux = plafond(surfaceRouleaux / SURFACE_ROULEAU);
  const palettes = plafond((rouleaux * SURFACE_ROULEAU) / SURFACE_PALETTE);
  const coutRouleaux = rouleaux * pos(e.prixRouleau);

  const terreM3 = (surface * pos(e.epaisseurTerre)) / 100;
  const coutTerre = terreM3 * pos(e.prixTerreM3);

  const engraisKg = (surface * pos(e.doseEngrais)) / 1000;
  const sacsEngrais = plafond(engraisKg / SAC_ENGRAIS_KG);
  const coutEngrais = sacsEngrais * SAC_ENGRAIS_KG * pos(e.prixEngraisKg);

  const coutGazon = e.mode === 'rouleaux' ? coutRouleaux : coutSemence;

  return {
    semencesKg,
    sacsSemence,
    coutSemence,
    surfaceRouleaux,
    rouleaux,
    palettes,
    coutRouleaux,
    terreM3,
    coutTerre,
    engraisKg,
    sacsEngrais,
    coutEngrais,
    coutGazon,
    coutTotal: coutGazon + coutTerre + coutEngrais,
  };
}

type TailleSac = '5' | '10';

export default function Gazon() {
  const [e, setE] = useMemo2<EntreesGazon>('calc-gazon', DEFAUTS_GAZON);
  const maj =
    <K extends keyof EntreesGazon>(cle: K) =>
    (v: EntreesGazon[K]) =>
      setE((p) => ({ ...p, [cle]: v }));

  const s = calculerGazon(e);
  const semis = e.mode !== 'rouleaux';
  const sacKg = e.sacKg === 5 ? 5 : 10;
  const avecTerre = s.terreM3 > 0;
  const avecEngrais = s.engraisKg > 0;

  return (
    <PageCalc
      titre="Gazon"
      intro="Semences ou rouleaux à commander pour une pelouse, avec l'apport de terre végétale et l'engrais de fond, et le coût des fournitures HT."
    >
      <Saisie titre="Pelouse">
        <Nombre
          label="Surface à engazonner"
          valeur={e.surface}
          onChange={maj('surface')}
          unite="m²"
        />
        <Bascule<ModeGazon>
          label="Technique"
          valeur={semis ? 'semis' : 'rouleaux'}
          options={[
            { valeur: 'semis', label: 'Semis' },
            { valeur: 'rouleaux', label: 'Placage en rouleaux' },
          ]}
          onChange={maj('mode')}
        />
        {semis ? (
          <>
            <Nombre
              label="Dose de semis"
              valeur={e.dose}
              onChange={maj('dose')}
              unite="g/m²"
              aide="Création : 30 à 40 g/m². Regarnissage : 15 à 20 g/m²."
            />
            <Bascule<TailleSac>
              label="Conditionnement des semences"
              valeur={sacKg === 5 ? '5' : '10'}
              options={[
                { valeur: '5', label: 'Sac de 5 kg' },
                { valeur: '10', label: 'Sac de 10 kg' },
              ]}
              onChange={(v) => maj('sacKg')(Number(v))}
            />
            <Nombre
              label="Prix des semences"
              valeur={e.prixSemenceKg}
              onChange={maj('prixSemenceKg')}
              unite="€ HT/kg"
            />
          </>
        ) : (
          <>
            <Nombre
              label="Pertes à la découpe"
              valeur={e.perte}
              onChange={maj('perte')}
              unite="%"
              aide="5 % pour une forme simple, 10 % avec des courbes ou des massifs."
            />
            <Nombre
              label="Prix du rouleau"
              valeur={e.prixRouleau}
              onChange={maj('prixRouleau')}
              unite="€ HT/m²"
              aide="Un rouleau de 0,40 m × 2,50 m couvre 1 m²."
            />
          </>
        )}
      </Saisie>

      <Saisie titre="Préparation du sol">
        <Nombre
          label="Terre végétale apportée"
          valeur={e.epaisseurTerre}
          onChange={maj('epaisseurTerre')}
          unite="cm"
          aide="0 si le sol en place convient. Création sur sol pauvre : 10 à 15 cm."
        />
        <Nombre
          label="Prix de la terre végétale"
          valeur={e.prixTerreM3}
          onChange={maj('prixTerreM3')}
          unite="€ HT/m³"
        />
        <Nombre
          label="Engrais starter"
          valeur={e.doseEngrais}
          onChange={maj('doseEngrais')}
          unite="g/m²"
          aide="30 à 40 g/m² à la préparation du sol ; 0 pour s'en passer."
        />
        <Nombre
          label="Prix de l'engrais"
          valeur={e.prixEngraisKg}
          onChange={maj('prixEngraisKg')}
          unite="€ HT/kg"
        />
      </Saisie>

      <Resultats>
        {semis ? (
          <Chiffre
            label="Semences"
            valeur={fmt(s.semencesKg, 1)}
            unite="kg"
            note={
              Number.isFinite(s.sacsSemence)
                ? `soit ${pluriel(s.sacsSemence, 'sac')} de ${fmt(sacKg, 0)} kg`
                : undefined
            }
          />
        ) : (
          <Chiffre
            label="Rouleaux à commander"
            valeur={fmt(s.rouleaux, 0)}
            unite="rouleaux"
            note={`soit ${pluriel(s.palettes, 'palette')} de ${fmt(SURFACE_PALETTE, 0)} m²`}
          />
        )}
        <Chiffre label="Coût des fournitures" valeur={euro(s.coutTotal)} unite="HT" />

        {semis ? (
          <>
            <Ligne label="Semences nécessaires" valeur={avecUnite(s.semencesKg, 'kg', 2)} />
            <Ligne
              label={`Sacs de ${fmt(sacKg, 0)} kg`}
              valeur={avecUnite(s.sacsSemence, 'sacs', 0)}
              fort
            />
          </>
        ) : (
          <>
            <Ligne
              label="Surface à commander, pertes comprises"
              valeur={avecUnite(s.surfaceRouleaux, 'm²', 1)}
            />
            <Ligne label="Rouleaux de 1 m²" valeur={avecUnite(s.rouleaux, 'rouleaux', 0)} fort />
            <Ligne
              label={`Palettes de ${fmt(SURFACE_PALETTE, 0)} m²`}
              valeur={avecUnite(s.palettes, 'palettes', 0)}
            />
          </>
        )}
        {avecTerre && <Ligne label="Terre végétale" valeur={avecUnite(s.terreM3, 'm³', 2)} />}
        {avecEngrais && (
          <Ligne
            label="Engrais starter"
            valeur={`${avecUnite(s.engraisKg, 'kg', 1)} · ${pluriel(s.sacsEngrais, 'sac')} de ${fmt(SAC_ENGRAIS_KG, 0)} kg`}
          />
        )}

        <Ligne
          label={semis ? 'Coût des semences' : 'Coût des rouleaux'}
          valeur={`${euro(s.coutGazon)} HT`}
        />
        {avecTerre && <Ligne label="Coût de la terre végétale" valeur={`${euro(s.coutTerre)} HT`} />}
        {avecEngrais && <Ligne label="Coût de l'engrais" valeur={`${euro(s.coutEngrais)} HT`} />}
        <Ligne label="Total HT" valeur={euro(s.coutTotal)} fort />

        <Note>
          {semis
            ? `Semis à ${fmt(pos(e.dose))} g/m², sans marge.`
            : `Rouleaux de 0,40 m × 2,50 m (1 m²), majorés de ${fmt(pos(e.perte), 1)} % pour les découpes ; à poser dans les 24 heures qui suivent la livraison.`}{' '}
          Semences et engrais sont chiffrés par sacs entiers, les rouleaux à l'unité.
        </Note>
        {avecTerre && (
          <Note>
            Terre végétale comptée en volume en place : commandez 15 à 20 % de plus pour compenser
            le tassement.
          </Note>
        )}
      </Resultats>
    </PageCalc>
  );
}
