// Calculateur « Pavés & dallage » : quantités, couches de structure, main-d'œuvre et coût.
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

export type ModeSurface = 'dimensions' | 'directe';
export type Pose = 'droite' | 'decalee' | 'diagonale' | 'chevrons';
export type FormatPave =
  | '10x10'
  | '10x20'
  | '15x15'
  | '20x20'
  | '40x40'
  | '50x50'
  | '60x60'
  | '60x40'
  | '80x80'
  | 'libre';

export interface EntreesPaves {
  modeSurface: ModeSurface;
  /** Longueur de la zone (m). */
  longueur: number;
  /** Largeur de la zone (m). */
  largeur: number;
  /** Surface saisie directement (m²). */
  surface: number;
  format: FormatPave;
  /** Grand côté du pavé ou de la dalle (cm). */
  formatLong: number;
  /** Petit côté du pavé ou de la dalle (cm). */
  formatLarg: number;
  /** Épaisseur du pavé ou de la dalle (cm). */
  epaisseur: number;
  /** Masse volumique du matériau (kg/m³). */
  densite: number;
  /** Largeur du joint (mm). */
  joint: number;
  pose: Pose;
  /** Pertes de coupe (%). */
  perte: number;
  /** Surface par palette (m²) ; 0 = non renseigné. */
  m2ParPalette: number;
  /** Poids maximal d'une palette (kg) ; 0 = non renseigné. */
  poidsMaxPalette: number;
  /** Épaisseur du lit de pose (cm). */
  epLit: number;
  /** Épaisseur de la fondation en grave, après compactage (cm). */
  epFondation: number;
  /** Coefficient de tassement de la grave (volume foisonné / volume compacté). */
  coefTassement: number;
  /** Masse volumique de la grave en vrac (t/m³). */
  densiteGrave: number;
  /** Rendement de l'équipe (m²/jour) ; 0 = main-d'œuvre non comptée. */
  rendement: number;
  /** Nombre d'ouvriers dans l'équipe. */
  ouvriers: number;
  /** Coût d'une journée d'ouvrier (€ HT). */
  coutJour: number;
  /** Prix des pavés ou dalles (€ HT/m²). */
  prixM2: number;
  /** Prix du sable ou gravillon de lit de pose (€ HT/t). */
  prixSable: number;
  /** Prix de la grave (€ HT/t). */
  prixGrave: number;
  /** Prix d'un sac de 25 kg de sable de jointoiement (€ HT). */
  prixSacJoint: number;
}

export interface SortiesPaves {
  /** Surface à couvrir (m²). */
  surface: number;
  /** Nombre d'unités par m², joints compris. */
  unitesParM2: number;
  /** Surface à commander, pertes comprises (m²). */
  surfaceACommander: number;
  /** Nombre d'unités à commander. */
  unites: number;
  /** Poids des pavés au m² posé (kg/m²). */
  poidsM2: number;
  /** Poids total commandé (kg). */
  poidsTotal: number;
  /** Surface réellement chargée par palette, limite de poids comprise (m²) ; 0 si non renseigné. */
  m2ParPaletteReel: number;
  /** Nombre de palettes ; 0 si le conditionnement n'est pas renseigné. */
  palettes: number;
  /** Lit de pose (m³ et tonnes). */
  volumeLit: number;
  tonnesLit: number;
  /** Fondation : volume compacté en place, volume foisonné à commander, tonnage. */
  volumeFondationCompacte: number;
  volumeFondation: number;
  tonnesFondation: number;
  /** Sable de jointoiement (kg) et sacs de 25 kg. */
  sableJoint: number;
  sacsJoint: number;
  /** Durée du chantier pour l'équipe (jours) et jours-homme. */
  jours: number;
  joursHomme: number;
  coutPaves: number;
  coutLit: number;
  coutFondation: number;
  coutJoint: number;
  coutFournitures: number;
  coutMainOeuvre: number;
  coutTotal: number;
  /** Coût total au m² (NaN si la surface est nulle). */
  prixAuM2: number;
  /** Faux si le format ne permet pas une pose en chevrons régulière. */
  chevronsPossibles: boolean;
}

/** Masse volumique du sable (lit de pose et joints), en t/m³. */
const DENSITE_SABLE = 1.6;

export const PERTE_PAR_POSE: Record<Pose, number> = {
  droite: 5,
  decalee: 5,
  diagonale: 12,
  chevrons: 10,
};

const pos = (n: number): number => (Number.isFinite(n) && n > 0 ? n : 0);

/** Arrondi à l'entier supérieur, insensible aux erreurs de virgule flottante. */
const plafond = (n: number): number =>
  Number.isFinite(n) ? Math.max(0, Math.ceil(n - 1e-9 * Math.max(1, Math.abs(n)))) : NaN;

export function calculerPaves(e: EntreesPaves): SortiesPaves {
  const surface =
    e.modeSurface === 'directe' ? pos(e.surface) : pos(e.longueur) * pos(e.largeur);
  const long = pos(e.formatLong);
  const larg = pos(e.formatLarg);
  const joint = pos(e.joint) / 10; // cm
  const formatValide = long > 0 && larg > 0;

  // Module de pose = format + un joint dans chaque sens.
  const maille = (long + joint) * (larg + joint); // cm²
  const unitesParM2 = formatValide ? 10000 / maille : 0;
  const couverture = formatValide ? (long * larg) / maille : 0; // part de la surface en pavés
  const partJoints = formatValide ? 1 - couverture : 0;

  const surfaceACommander = surface * (1 + pos(e.perte) / 100);
  const unites = plafond(surfaceACommander * unitesParM2);

  const epaisseur = pos(e.epaisseur) / 100; // m
  const poidsM2 = epaisseur * pos(e.densite) * couverture;
  const poidsTotal = surfaceACommander * poidsM2;

  const m2Palette = pos(e.m2ParPalette);
  const poidsMax = pos(e.poidsMaxPalette);
  let m2ParPaletteReel = m2Palette;
  if (poidsMax > 0 && poidsM2 > 0) {
    const m2SelonPoids = poidsMax / poidsM2;
    m2ParPaletteReel = m2Palette > 0 ? Math.min(m2Palette, m2SelonPoids) : m2SelonPoids;
  }
  const palettes = m2ParPaletteReel > 0 ? plafond(surfaceACommander / m2ParPaletteReel) : 0;

  const volumeLit = surface * (pos(e.epLit) / 100);
  const tonnesLit = volumeLit * DENSITE_SABLE;

  const volumeFondationCompacte = surface * (pos(e.epFondation) / 100);
  const volumeFondation = volumeFondationCompacte * Math.max(1, pos(e.coefTassement));
  const tonnesFondation = volumeFondation * pos(e.densiteGrave);

  const sableJoint = surface * partJoints * epaisseur * DENSITE_SABLE * 1000; // kg
  const sacsJoint = plafond(sableJoint / 25);

  const rendement = pos(e.rendement);
  const jours = rendement > 0 ? surface / rendement : 0;
  const joursHomme = jours * pos(e.ouvriers);

  const coutPaves = surfaceACommander * pos(e.prixM2);
  const coutLit = tonnesLit * pos(e.prixSable);
  const coutFondation = tonnesFondation * pos(e.prixGrave);
  const coutJoint = sacsJoint * pos(e.prixSacJoint);
  const coutFournitures = coutPaves + coutLit + coutFondation + coutJoint;
  const coutMainOeuvre = joursHomme * pos(e.coutJour);
  const coutTotal = coutFournitures + coutMainOeuvre;

  // Les chevrons demandent un grand côté multiple du petit côté (10 × 20, 10 × 30…).
  const grand = Math.max(long, larg);
  const petit = Math.min(long, larg);
  const rapport = petit > 0 ? grand / petit : 0;
  const chevronsPossibles = rapport >= 1.5 && Math.abs(rapport - Math.round(rapport)) < 0.06;

  return {
    surface,
    unitesParM2,
    surfaceACommander,
    unites,
    poidsM2,
    poidsTotal,
    m2ParPaletteReel,
    palettes,
    volumeLit,
    tonnesLit,
    volumeFondationCompacte,
    volumeFondation,
    tonnesFondation,
    sableJoint,
    sacsJoint,
    jours,
    joursHomme,
    coutPaves,
    coutLit,
    coutFondation,
    coutJoint,
    coutFournitures,
    coutMainOeuvre,
    coutTotal,
    prixAuM2: surface > 0 ? coutTotal / surface : NaN,
    chevronsPossibles,
  };
}

const FORMATS: Record<Exclude<FormatPave, 'libre'>, [number, number]> = {
  '10x10': [10, 10],
  '10x20': [20, 10],
  '15x15': [15, 15],
  '20x20': [20, 20],
  '40x40': [40, 40],
  '50x50': [50, 50],
  '60x60': [60, 60],
  '60x40': [60, 40],
  '80x80': [80, 80],
};

const OPTIONS_FORMAT: { valeur: FormatPave; label: string }[] = [
  { valeur: '10x10', label: '10 × 10 cm' },
  { valeur: '10x20', label: '10 × 20 cm' },
  { valeur: '15x15', label: '15 × 15 cm' },
  { valeur: '20x20', label: '20 × 20 cm' },
  { valeur: '40x40', label: '40 × 40 cm' },
  { valeur: '50x50', label: '50 × 50 cm' },
  { valeur: '60x60', label: '60 × 60 cm' },
  { valeur: '60x40', label: '60 × 40 cm' },
  { valeur: '80x80', label: '80 × 80 cm' },
  { valeur: 'libre', label: 'Autre format (saisie libre)' },
];

const OPTIONS_POSE: { valeur: Pose; label: string }[] = [
  { valeur: 'droite', label: 'Pose droite' },
  { valeur: 'decalee', label: 'À joints décalés' },
  { valeur: 'diagonale', label: 'En diagonale' },
  { valeur: 'chevrons', label: 'En chevrons' },
];

const OPTIONS_SURFACE: { valeur: ModeSurface; label: string }[] = [
  { valeur: 'dimensions', label: 'Longueur × largeur' },
  { valeur: 'directe', label: 'Surface en m²' },
];

const DEFAUT: EntreesPaves = {
  modeSurface: 'dimensions',
  longueur: 8,
  largeur: 4,
  surface: 32,
  format: '10x20',
  formatLong: 20,
  formatLarg: 10,
  epaisseur: 6,
  densite: 2300,
  joint: 3,
  pose: 'droite',
  perte: PERTE_PAR_POSE.droite,
  m2ParPalette: 10,
  poidsMaxPalette: 1500,
  epLit: 3,
  epFondation: 20,
  coefTassement: 1.25,
  densiteGrave: 1.7,
  rendement: 25,
  ouvriers: 2,
  coutJour: 300,
  prixM2: 18,
  prixSable: 30,
  prixGrave: 20,
  prixSacJoint: 6,
};

/** Schéma de l'appareillage, à l'échelle du format saisi. */
function SchemaPose(props: { long: number; larg: number; joint: number; pose: Pose }) {
  const W = 320;
  const H = 200;
  const { long, larg, pose } = props;
  if (!(long > 0 && larg > 0)) return null;

  const grand = Math.max(long, larg);
  // Pour le dessin seulement : on évite les formats trop effilés, illisibles.
  const a = Math.max(long, grand / 12);
  const b = Math.max(larg, grand / 12);
  const ech = W / (grand * 6.4); // px par cm : un peu plus de six éléments dans la largeur
  const j = Math.min(pos(props.joint) / 10, Math.min(a, b) / 3); // joint en cm, borné
  const pasX = (a + j) * ech;
  const pasY = (b + j) * ech;
  const jeu = Math.max(j * ech, 0.8);

  const rects: { x: number; y: number; w: number; h: number }[] = [];

  if (pose === 'chevrons') {
    const c = Math.min(pasX, pasY); // module du petit côté
    const k = Math.min(12, Math.max(1, Math.round(Math.max(a, b) / Math.min(a, b))));
    const periode = 2 * k * c;
    const nMin = -k - 1;
    const nMax = Math.ceil(H / c) + k + 1;
    for (let n = nMin; n <= nMax; n++) {
      const base = n * c;
      const mMin = Math.floor((-base - periode) / periode);
      const mMax = Math.ceil((W - base) / periode);
      for (let m = mMin; m <= mMax; m++) {
        const x = base + m * periode;
        rects.push({ x, y: n * c, w: k * c - jeu, h: c - jeu });
        rects.push({ x: x + k * c, y: n * c + c - k * c, w: c - jeu, h: k * c - jeu });
      }
    }
  } else {
    // En diagonale, on dessine une grille droite plus grande que l'on fait pivoter de 45°.
    const marge = pose === 'diagonale' ? 120 : 0;
    const cMin = Math.floor(-marge / pasX) - 1;
    const cMax = Math.ceil((W + marge) / pasX);
    const rMin = Math.floor(-marge / pasY) - 1;
    const rMax = Math.ceil((H + marge) / pasY);
    for (let r = rMin; r <= rMax; r++) {
      const decalage = pose === 'decalee' && r % 2 !== 0 ? pasX / 2 : 0;
      for (let c = cMin; c <= cMax; c++) {
        rects.push({ x: c * pasX + decalage, y: r * pasY, w: pasX - jeu, h: pasY - jeu });
      }
    }
  }

  return (
    <div className="schema">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        width="100%"
        role="img"
        aria-label="Schéma de l'appareillage des pavés"
      >
        <defs>
          <clipPath id="decoupe-paves">
            <rect x="1" y="1" width={W - 2} height={H - 2} rx="4" />
          </clipPath>
        </defs>
        <rect x="1" y="1" width={W - 2} height={H - 2} rx="4" fill="var(--fond)" />
        <g clipPath="url(#decoupe-paves)">
          <g transform={pose === 'diagonale' ? `rotate(45 ${W / 2} ${H / 2})` : undefined}>
            {rects.map((r, i) => (
              <rect
                key={i}
                x={r.x}
                y={r.y}
                width={Math.max(r.w, 0.5)}
                height={Math.max(r.h, 0.5)}
                fill="var(--sable)"
                stroke="var(--trait)"
                strokeWidth="0.6"
              />
            ))}
          </g>
        </g>
        <rect
          x="1"
          y="1"
          width={W - 2}
          height={H - 2}
          rx="4"
          fill="none"
          stroke="var(--encre)"
          strokeWidth="1"
        />
      </svg>
    </div>
  );
}

export default function Paves() {
  const [e, setE] = useMemo2<EntreesPaves>('calc-paves', DEFAUT);
  const maj =
    <K extends keyof EntreesPaves>(cle: K) =>
    (v: EntreesPaves[K]) =>
      setE((p) => ({ ...p, [cle]: v }));

  const choisirFormat = (format: FormatPave) =>
    setE((p) => {
      if (format === 'libre') return { ...p, format };
      const [formatLong, formatLarg] = FORMATS[format];
      return { ...p, format, formatLong, formatLarg };
    });
  const choisirPose = (pose: Pose) => setE((p) => ({ ...p, pose, perte: PERTE_PAR_POSE[pose] }));
  const majCote = (cle: 'formatLong' | 'formatLarg') => (v: number) =>
    setE((p) => ({ ...p, [cle]: v, format: 'libre' }));

  const s = calculerPaves(e);
  const libellePose = OPTIONS_POSE.find((o) => o.valeur === e.pose)?.label ?? '';

  return (
    <PageCalc
      titre="Pavés & dallage"
      intro="Nombre de pavés ou de dalles, palettes, lit de pose, fondation en grave, sable de joint, jours de pose et coût d'une surface pavée."
    >
      <Saisie titre="Surface à couvrir">
        <Bascule
          label="Saisie de la surface"
          valeur={e.modeSurface}
          options={OPTIONS_SURFACE}
          onChange={maj('modeSurface')}
        />
        {e.modeSurface === 'dimensions' ? (
          <>
            <Nombre label="Longueur" valeur={e.longueur} onChange={maj('longueur')} unite="m" />
            <Nombre label="Largeur" valeur={e.largeur} onChange={maj('largeur')} unite="m" />
          </>
        ) : (
          <Nombre label="Surface" valeur={e.surface} onChange={maj('surface')} unite="m²" />
        )}
      </Saisie>

      <Saisie titre="Pavé ou dalle">
        <Choix
          label="Format"
          valeur={e.format}
          options={OPTIONS_FORMAT}
          onChange={choisirFormat}
        />
        <Nombre
          label="Longueur de l'élément"
          valeur={e.formatLong}
          onChange={majCote('formatLong')}
          unite="cm"
        />
        <Nombre
          label="Largeur de l'élément"
          valeur={e.formatLarg}
          onChange={majCote('formatLarg')}
          unite="cm"
        />
        <Nombre
          label="Épaisseur"
          valeur={e.epaisseur}
          onChange={maj('epaisseur')}
          unite="cm"
          aide="6 cm pour un pavé béton piéton, 8 cm carrossable, 2 cm pour un grès cérame."
        />
        <Nombre
          label="Masse volumique"
          valeur={e.densite}
          onChange={maj('densite')}
          unite="kg/m³"
          aide="Béton ≈ 2 300, pierre naturelle ≈ 2 700."
        />
        <Nombre
          label="Largeur du joint"
          valeur={e.joint}
          onChange={maj('joint')}
          unite="mm"
          aide="2 à 4 mm pour des pavés, 5 à 10 mm pour des dalles."
        />
        <Choix
          label="Appareillage"
          valeur={e.pose}
          options={OPTIONS_POSE}
          onChange={choisirPose}
          aide="Le choix propose un taux de pertes, que vous pouvez corriger."
        />
        <Nombre label="Pertes de coupe" valeur={e.perte} onChange={maj('perte')} unite="%" />
      </Saisie>

      <Saisie titre="Conditionnement">
        <Nombre
          label="Surface par palette"
          valeur={e.m2ParPalette}
          onChange={maj('m2ParPalette')}
          unite="m²"
          aide="Laissez 0 si vous ne la connaissez pas."
        />
        <Nombre
          label="Poids maximal par palette"
          valeur={e.poidsMaxPalette}
          onChange={maj('poidsMaxPalette')}
          unite="kg"
          aide="Limite du transporteur ou de l'engin de déchargement."
        />
      </Saisie>

      <Saisie titre="Structure">
        <Nombre
          label="Épaisseur du lit de pose"
          valeur={e.epLit}
          onChange={maj('epLit')}
          unite="cm"
          aide="3 à 4 cm de sable ou de gravillon, réglé à la règle."
        />
        <Nombre
          label="Épaisseur de la fondation en grave"
          valeur={e.epFondation}
          onChange={maj('epFondation')}
          unite="cm"
          aide="Après compactage : 15 à 20 cm en piéton, 25 à 30 cm et plus en carrossable."
        />
        <Nombre
          label="Coefficient de tassement"
          valeur={e.coefTassement}
          onChange={maj('coefTassement')}
          pas={0.05}
          aide="Volume à commander pour 1 m³ compacté : 1,2 à 1,3 pour une grave 0/31,5."
        />
        <Nombre
          label="Masse volumique de la grave en vrac"
          valeur={e.densiteGrave}
          onChange={maj('densiteGrave')}
          unite="t/m³"
          pas={0.05}
        />
      </Saisie>

      <Saisie titre="Main-d'œuvre et prix">
        <Nombre
          label="Rendement de l'équipe"
          valeur={e.rendement}
          onChange={maj('rendement')}
          unite="m²/jour"
          aide="0 = main-d'œuvre non comptée."
        />
        <Nombre
          label="Nombre d'ouvriers"
          valeur={e.ouvriers}
          onChange={maj('ouvriers')}
          pas={1}
        />
        <Nombre
          label="Coût d'une journée d'ouvrier"
          valeur={e.coutJour}
          onChange={maj('coutJour')}
          unite="€ HT"
        />
        <Nombre
          label="Prix des pavés ou dalles"
          valeur={e.prixM2}
          onChange={maj('prixM2')}
          unite="€ HT/m²"
        />
        <Nombre
          label="Prix du sable de lit de pose"
          valeur={e.prixSable}
          onChange={maj('prixSable')}
          unite="€ HT/t"
        />
        <Nombre
          label="Prix de la grave"
          valeur={e.prixGrave}
          onChange={maj('prixGrave')}
          unite="€ HT/t"
        />
        <Nombre
          label="Prix du sac de sable à joint (25 kg)"
          valeur={e.prixSacJoint}
          onChange={maj('prixSacJoint')}
          unite="€ HT"
        />
      </Saisie>

      <Resultats>
        <Chiffre
          label="Éléments à commander"
          valeur={fmt(s.unites, 0)}
          unite="unités"
          note={`${fmt(s.surfaceACommander)} m² à commander pour ${fmt(s.surface)} m² posés`}
        />
        <Chiffre
          label="Coût total HT"
          valeur={euro(s.coutTotal)}
          note={`soit ${euro(s.prixAuM2)} par m²`}
        />

        <SchemaPose long={e.formatLong} larg={e.formatLarg} joint={e.joint} pose={e.pose} />

        <Ligne label="Appareillage" valeur={libellePose} />
        <Ligne label="Unités par m² (joints compris)" valeur={fmt(s.unitesParM2, 1)} />
        <Ligne label="Poids au m² posé" valeur={`${fmt(s.poidsM2, 0)} kg/m²`} />
        <Ligne label="Poids total à livrer" valeur={`${fmt(s.poidsTotal / 1000)} t`} />
        {s.palettes > 0 && (
          <Ligne
            label="Palettes"
            valeur={`${fmt(s.palettes, 0)} (${fmt(s.m2ParPaletteReel, 1)} m² par palette)`}
          />
        )}
        <Ligne
          label="Lit de pose"
          valeur={`${fmt(s.volumeLit)} m³, soit ${fmt(s.tonnesLit, 1)} t`}
        />
        <Ligne
          label="Fondation en grave, compactée"
          valeur={`${fmt(s.volumeFondationCompacte)} m³`}
        />
        <Ligne
          label="Grave à commander"
          valeur={`${fmt(s.volumeFondation)} m³, soit ${fmt(s.tonnesFondation, 1)} t`}
        />
        <Ligne
          label="Sable de jointoiement"
          valeur={`${fmt(s.sableJoint, 0)} kg (${fmt(s.sacsJoint, 0)} sacs de 25 kg)`}
        />
        {s.jours > 0 && (
          <Ligne
            label="Durée de pose"
            valeur={`${fmt(s.jours, 1)} jours à ${fmt(pos(e.ouvriers), 0)}, soit ${fmt(s.joursHomme, 1)} jours-homme`}
          />
        )}
        <Ligne label="Pavés ou dalles" valeur={euro(s.coutPaves)} />
        <Ligne label="Lit de pose" valeur={euro(s.coutLit)} />
        <Ligne label="Fondation" valeur={euro(s.coutFondation)} />
        <Ligne label="Sable à joint" valeur={euro(s.coutJoint)} />
        <Ligne label="Total fournitures HT" valeur={euro(s.coutFournitures)} fort />
        {s.jours > 0 && <Ligne label="Main-d'œuvre HT" valeur={euro(s.coutMainOeuvre)} />}

        {e.pose === 'chevrons' && !s.chevronsPossibles && (
          <Note>
            Attention : la pose en chevrons demande un élément dont la longueur est un multiple de
            la largeur (10 × 20, 10 × 30…). Avec ce format, choisissez plutôt une autre pose.
          </Note>
        )}
        <Note>
          Le nombre d'unités tient compte du joint et des pertes de coupe, et il est arrondi à
          l'unité supérieure. Les palettes sont comptées entières, en respectant le poids maximal
          indiqué.
        </Note>
        <Note>
          Lit de pose et fondation sont calculés sur la surface pavée, sans débord : ajoutez la
          surlargeur de fondation et les bordures à part. Le sable est compté à 1,6 t/m³, et le
          sable de joint remplit les joints sur toute l'épaisseur de l'élément.
        </Note>
        <Note>
          Le rendement est celui de l'équipe entière pour la pose ; terrassement et évacuation ne
          sont pas compris.
        </Note>
      </Resultats>
    </PageCalc>
  );
}
