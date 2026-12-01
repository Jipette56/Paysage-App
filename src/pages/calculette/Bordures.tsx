// Calculateur « Bordures » : nombre d'éléments, béton de pose, coût et temps de pose.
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

export type TypeBordure = 'p1' | 'bordurette' | 'pave' | 'acier' | 'bois' | 'libre';
export type ModeBeton = 'aucun' | 'section' | 'dimensions';

export interface EntreesBordures {
  /** Longueur totale à border (m). */
  longueur: number;
  type: TypeBordure;
  /** Longueur d'un élément (cm). */
  longueurElement: number;
  /** Poids d'un élément (kg). */
  poidsElement: number;
  /** Pertes et coupes (%). */
  perte: number;
  /** Éléments par palette ; 0 = non renseigné. */
  parPalette: number;
  modeBeton: ModeBeton;
  /** Section totale de béton, lit + épaulement (cm²). */
  sectionBeton: number;
  /** Largeur du lit de pose (cm). */
  largeurBeton: number;
  /** Épaisseur du lit de pose (cm). */
  epaisseurBeton: number;
  /** Section de l'épaulement (cm²), ajoutée au lit en mode « dimensions ». */
  epaulement: number;
  /** Litres de béton obtenus avec un sac de 25 kg. */
  litresParSac: number;
  /** Prix d'un élément (€ HT). */
  prixElement: number;
  /** Prix d'un sac de béton de 25 kg (€ HT). */
  prixSac: number;
  /** Rendement de pose (ml par heure et par personne) ; 0 = main-d'œuvre non comptée. */
  rendement: number;
  /** Taux horaire de main-d'œuvre (€ HT/h). */
  tauxHoraire: number;
}

export interface SortiesBordures {
  /** Longueur à approvisionner, pertes comprises (m). */
  longueurAvecPerte: number;
  elements: number;
  /** Poids total des éléments (kg). */
  poidsTotal: number;
  /** Nombre de palettes ; 0 si le conditionnement n'est pas renseigné. */
  palettes: number;
  /** Section de béton retenue (cm²). */
  sectionBeton: number;
  /** Volume de béton (m³). */
  volumeBeton: number;
  /** Sacs de béton prêt à l'emploi de 25 kg. */
  sacs: number;
  coutElements: number;
  coutBeton: number;
  coutFournitures: number;
  /** Heures de main-d'œuvre. */
  heures: number;
  coutMainOeuvre: number;
  coutTotal: number;
  /** Coût total ramené au mètre linéaire (NaN si la longueur est nulle). */
  prixAuMetre: number;
}

const pos = (n: number): number => (Number.isFinite(n) && n > 0 ? n : 0);

/** Arrondi à l'entier supérieur, insensible aux erreurs de virgule flottante. */
const plafond = (n: number): number =>
  Number.isFinite(n) ? Math.max(0, Math.ceil(n - 1e-9 * Math.max(1, Math.abs(n)))) : NaN;

export function calculerBordures(e: EntreesBordures): SortiesBordures {
  const longueur = pos(e.longueur);
  const longueurElement = pos(e.longueurElement) / 100; // m
  const longueurAvecPerte = longueur * (1 + pos(e.perte) / 100);

  const elements = longueurElement > 0 ? plafond(longueurAvecPerte / longueurElement) : 0;
  const poidsTotal = elements * pos(e.poidsElement);
  const parPalette = pos(e.parPalette);
  const palettes = parPalette > 0 ? plafond(elements / parPalette) : 0;

  let sectionBeton = 0;
  if (e.modeBeton === 'section') sectionBeton = pos(e.sectionBeton);
  if (e.modeBeton === 'dimensions') {
    sectionBeton = pos(e.largeurBeton) * pos(e.epaisseurBeton) + pos(e.epaulement);
  }
  const volumeBeton = (sectionBeton / 10000) * longueur;
  const litresParSac = pos(e.litresParSac);
  const sacs = litresParSac > 0 ? plafond((volumeBeton * 1000) / litresParSac) : 0;

  const coutElements = elements * pos(e.prixElement);
  const coutBeton = sacs * pos(e.prixSac);
  const coutFournitures = coutElements + coutBeton;

  const rendement = pos(e.rendement);
  const heures = rendement > 0 ? longueur / rendement : 0;
  const coutMainOeuvre = heures * pos(e.tauxHoraire);
  const coutTotal = coutFournitures + coutMainOeuvre;

  return {
    longueurAvecPerte,
    elements,
    poidsTotal,
    palettes,
    sectionBeton,
    volumeBeton,
    sacs,
    coutElements,
    coutBeton,
    coutFournitures,
    heures,
    coutMainOeuvre,
    coutTotal,
    prixAuMetre: longueur > 0 ? coutTotal / longueur : NaN,
  };
}

interface Modele {
  label: string;
  longueurElement: number;
  poidsElement: number;
  parPalette: number;
  prixElement: number;
  rendement: number;
  beton: boolean;
}

const MODELES: Record<Exclude<TypeBordure, 'libre'>, Modele> = {
  p1: {
    label: 'Bordure béton P1 (1 m)',
    longueurElement: 100,
    poidsElement: 36,
    parPalette: 48,
    prixElement: 5.2,
    rendement: 2.5,
    beton: true,
  },
  bordurette: {
    label: 'Bordurette béton (50 cm)',
    longueurElement: 50,
    poidsElement: 11,
    parPalette: 120,
    prixElement: 2.4,
    rendement: 3.5,
    beton: true,
  },
  pave: {
    label: 'Pavé de rive (10 cm)',
    longueurElement: 10,
    poidsElement: 2,
    parPalette: 0,
    prixElement: 0.9,
    rendement: 2,
    beton: true,
  },
  acier: {
    label: 'Volige acier (2 m)',
    longueurElement: 200,
    poidsElement: 6,
    parPalette: 0,
    prixElement: 28,
    rendement: 8,
    beton: false,
  },
  bois: {
    label: 'Bordure bois (2 m)',
    longueurElement: 200,
    poidsElement: 6,
    parPalette: 0,
    prixElement: 9,
    rendement: 6,
    beton: false,
  },
};

const OPTIONS_TYPE: { valeur: TypeBordure; label: string }[] = [
  { valeur: 'p1', label: MODELES.p1.label },
  { valeur: 'bordurette', label: MODELES.bordurette.label },
  { valeur: 'pave', label: MODELES.pave.label },
  { valeur: 'acier', label: MODELES.acier.label },
  { valeur: 'bois', label: MODELES.bois.label },
  { valeur: 'libre', label: 'Autre élément (saisie libre)' },
];

const OPTIONS_BETON: { valeur: ModeBeton; label: string }[] = [
  { valeur: 'aucun', label: 'Sans béton' },
  { valeur: 'dimensions', label: 'Largeur × épaisseur' },
  { valeur: 'section', label: 'Section en cm²' },
];

const DEFAUT: EntreesBordures = {
  longueur: 30,
  type: 'p1',
  longueurElement: MODELES.p1.longueurElement,
  poidsElement: MODELES.p1.poidsElement,
  perte: 5,
  parPalette: MODELES.p1.parPalette,
  modeBeton: 'dimensions',
  sectionBeton: 350,
  largeurBeton: 25,
  epaisseurBeton: 10,
  epaulement: 100,
  litresParSac: 12,
  prixElement: MODELES.p1.prixElement,
  prixSac: 5.5,
  rendement: MODELES.p1.rendement,
  tauxHoraire: 45,
};

export default function Bordures() {
  const [e, setE] = useMemo2<EntreesBordures>('calc-bordures', DEFAUT);
  const maj =
    <K extends keyof EntreesBordures>(cle: K) =>
    (v: EntreesBordures[K]) =>
      setE((p) => ({ ...p, [cle]: v }));

  const choisirType = (type: TypeBordure) =>
    setE((p) => {
      if (type === 'libre') return { ...p, type };
      const m = MODELES[type];
      const modeBeton: ModeBeton = m.beton
        ? p.modeBeton === 'aucun'
          ? 'dimensions'
          : p.modeBeton
        : 'aucun';
      return {
        ...p,
        type,
        longueurElement: m.longueurElement,
        poidsElement: m.poidsElement,
        parPalette: m.parPalette,
        prixElement: m.prixElement,
        rendement: m.rendement,
        modeBeton,
      };
    });

  const s = calculerBordures(e);
  const avecBeton = e.modeBeton !== 'aucun';

  return (
    <PageCalc
      titre="Bordures"
      intro="Nombre d'éléments, poids à manutentionner, béton de pose et d'épaulement, coût et temps de pose pour un linéaire de bordures."
    >
      <Saisie titre="Linéaire et éléments">
        <Nombre label="Longueur totale" valeur={e.longueur} onChange={maj('longueur')} unite="m" />
        <Choix
          label="Type d'élément"
          valeur={e.type}
          options={OPTIONS_TYPE}
          onChange={choisirType}
          aide="Le choix remplit les valeurs courantes ; tout reste modifiable."
        />
        <Nombre
          label="Longueur d'un élément"
          valeur={e.longueurElement}
          onChange={maj('longueurElement')}
          unite="cm"
        />
        <Nombre
          label="Poids d'un élément"
          valeur={e.poidsElement}
          onChange={maj('poidsElement')}
          unite="kg"
        />
        <Nombre
          label="Pertes et coupes"
          valeur={e.perte}
          onChange={maj('perte')}
          unite="%"
          aide="5 % en ligne droite, 10 % et plus avec des courbes."
        />
        <Nombre
          label="Éléments par palette"
          valeur={e.parPalette}
          onChange={maj('parPalette')}
          unite="u"
          pas={1}
          aide="Laissez 0 si le conditionnement n'est pas connu."
        />
      </Saisie>

      <Saisie titre="Béton de pose et d'épaulement">
        <Bascule
          label="Calcul du béton"
          valeur={e.modeBeton}
          options={OPTIONS_BETON}
          onChange={maj('modeBeton')}
        />
        {e.modeBeton === 'section' && (
          <Nombre
            label="Section de béton (lit + épaulement)"
            valeur={e.sectionBeton}
            onChange={maj('sectionBeton')}
            unite="cm²"
            aide="300 à 400 cm² pour une bordure P1 avec épaulement arrière."
          />
        )}
        {e.modeBeton === 'dimensions' && (
          <>
            <Nombre
              label="Largeur du lit de pose"
              valeur={e.largeurBeton}
              onChange={maj('largeurBeton')}
              unite="cm"
            />
            <Nombre
              label="Épaisseur du lit de pose"
              valeur={e.epaisseurBeton}
              onChange={maj('epaisseurBeton')}
              unite="cm"
            />
            <Nombre
              label="Épaulement"
              valeur={e.epaulement}
              onChange={maj('epaulement')}
              unite="cm²"
              aide="Un triangle de 10 × 20 cm représente 100 cm². Mettez 0 sans épaulement."
            />
          </>
        )}
        {avecBeton && (
          <Nombre
            label="Béton obtenu par sac de 25 kg"
            valeur={e.litresParSac}
            onChange={maj('litresParSac')}
            unite="L"
            aide="Environ 12 L pour un béton prêt à l'emploi."
          />
        )}
      </Saisie>

      <Saisie titre="Prix et main-d'œuvre">
        <Nombre
          label="Prix d'un élément"
          valeur={e.prixElement}
          onChange={maj('prixElement')}
          unite="€ HT"
        />
        {avecBeton && (
          <Nombre
            label="Prix d'un sac de béton 25 kg"
            valeur={e.prixSac}
            onChange={maj('prixSac')}
            unite="€ HT"
          />
        )}
        <Nombre
          label="Rendement de pose"
          valeur={e.rendement}
          onChange={maj('rendement')}
          unite="ml/h"
          aide="Par personne, fouille et réglage compris. 0 = main-d'œuvre non comptée."
        />
        <Nombre
          label="Taux horaire"
          valeur={e.tauxHoraire}
          onChange={maj('tauxHoraire')}
          unite="€ HT/h"
        />
      </Saisie>

      <Resultats>
        <Chiffre
          label="Éléments à commander"
          valeur={fmt(s.elements, 0)}
          unite="éléments"
          note={`${fmt(s.longueurAvecPerte)} m avec ${fmt(pos(e.perte), 1)} % de pertes`}
        />
        <Chiffre
          label="Coût total HT"
          valeur={euro(s.coutTotal)}
          note={`soit ${euro(s.prixAuMetre)} par mètre linéaire`}
        />

        <Ligne label="Poids total des éléments" valeur={`${fmt(s.poidsTotal, 0)} kg`} />
        {s.palettes > 0 && <Ligne label="Palettes" valeur={fmt(s.palettes, 0)} />}
        {avecBeton && (
          <>
            <Ligne label="Section de béton" valeur={`${fmt(s.sectionBeton, 0)} cm²`} />
            <Ligne label="Volume de béton" valeur={`${fmt(s.volumeBeton)} m³`} />
            <Ligne label="Sacs de béton prêt à l'emploi (25 kg)" valeur={fmt(s.sacs, 0)} />
          </>
        )}
        <Ligne label="Fourniture des éléments" valeur={euro(s.coutElements)} />
        {avecBeton && <Ligne label="Fourniture du béton" valeur={euro(s.coutBeton)} />}
        <Ligne label="Total fournitures HT" valeur={euro(s.coutFournitures)} fort />
        {s.heures > 0 && (
          <>
            <Ligne label="Temps de pose" valeur={`${fmt(s.heures, 1)} h`} />
            <Ligne label="Main-d'œuvre HT" valeur={euro(s.coutMainOeuvre)} />
          </>
        )}

        <Note>
          Les pertes s'appliquent aux éléments, pas au béton : le volume de béton est calculé sur
          la longueur réelle, sans marge. Le nombre d'éléments est arrondi à l'unité supérieure.
        </Note>
        {avecBeton && (
          <Note>
            Un sac de 25 kg de béton prêt à l'emploi donne environ 12 litres. Au-delà de quelques
            dizaines de sacs, le béton fait à la bétonnière ou livré en toupie est en général plus
            économique.
          </Note>
        )}
        <Note>
          Les poids, conditionnements et prix proposés sont des valeurs courantes : vérifiez-les
          sur la fiche de votre fournisseur.
        </Note>
      </Resultats>
    </PageCalc>
  );
}
