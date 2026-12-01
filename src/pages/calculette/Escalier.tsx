// Calculateur « Escalier paysager » : nombre de marches, hauteur, giron et confort (loi de Blondel).
import {
  Bascule,
  Chiffre,
  Ligne,
  Nombre,
  Note,
  PageCalc,
  Resultats,
  Saisie,
  fmt,
  useMemo2,
} from '../../composants/Calc';

export type Materiau = 'beton' | 'bois';
export type Verdict = 'confortable' | 'acceptable' | 'raide' | 'plat' | 'indefini';

export interface EntreesEscalier {
  /** Hauteur totale à franchir (cm). */
  hauteur: number;
  /** Reculement disponible à l'horizontale (cm) ; 0 = libre. */
  reculement: number;
  /** Nombre de marches imposé ; 0 = calcul automatique. */
  marchesForcees: number;
  /** Largeur de l'escalier (cm) ; 0 = pas de quantités. */
  largeur: number;
  materiau: Materiau;
}

export interface SortiesEscalier {
  /** Nombre de marches (= nombre de hauteurs). */
  marches: number;
  /** Nombre de girons : une marche de moins, la dernière arrive au niveau haut. */
  girons: number;
  /** Hauteur d'une marche (cm). */
  hauteurMarche: number;
  /** Giron (cm) ; 0 s'il n'y a qu'une marche. */
  giron: number;
  /** Relation de Blondel 2h + g (cm) ; NaN s'il n'y a qu'une marche. */
  blondel: number;
  /** Reculement total = girons × giron (cm). */
  reculement: number;
  /** Pente de la ligne de nez (degrés) ; NaN s'il n'y a qu'une marche. */
  angle: number;
  /** Longueur du rampant, du pied de la première marche au nez d'arrivée (cm). */
  rampant: number;
  verdict: Verdict;
  /** Verdict en clair. */
  titre: string;
  conseil: string;
  /** Volume des marches pleines (m³) ; 0 si la largeur n'est pas renseignée. */
  volume: number;
  /** Poids estimé des marches (kg). */
  poids: number;
  /** Sacs de béton prêt à l'emploi de 25 kg (béton seulement). */
  sacs: number;
}

// Repères de confort en extérieur (cm).
const H_MIN = 13;
const H_MAX = 17;
const H_IDEALE = 15;
const G_MIN = 30;
const G_MAX = 40;
const BLONDEL_MIN = 60;
const BLONDEL_MAX = 64;
const MARCHES_MAX = 500;
const TOL = 0.05;

/** Masses volumiques retenues (kg/m³) et rendement d'un sac de béton de 25 kg (L). */
const DENSITE: Record<Materiau, number> = { beton: 2300, bois: 700 };
const LITRES_PAR_SAC = 12;

const pos = (n: number): number => (Number.isFinite(n) && n > 0 ? n : 0);
const borne = (n: number, min: number, max: number): number => Math.min(max, Math.max(min, n));
const plafond = (n: number): number =>
  Number.isFinite(n) ? Math.max(0, Math.ceil(n - 1e-9 * Math.max(1, Math.abs(n)))) : NaN;

/** Giron visé quand le reculement est libre : 2h + g = 64, arrondi au demi-centimètre inférieur. */
function gironLibre(h: number): number {
  const g = Math.floor((BLONDEL_MAX - 2 * h) * 2 + 1e-9) / 2;
  return borne(g, 25, 45);
}

/** Choisit le nombre de marches le plus confortable. */
function choisirMarches(hauteur: number, reculement: number): number {
  const nMin = Math.max(1, Math.ceil(hauteur / H_MAX - 1e-9));
  const nMax = Math.max(nMin, Math.floor(hauteur / H_MIN + 1e-9));
  if (reculement <= 0 || nMax === 1) {
    return borne(Math.round(hauteur / H_IDEALE), nMin, nMax);
  }
  let meilleur = Math.max(2, nMin);
  let meilleurScore = Infinity;
  for (let n = Math.max(2, nMin); n <= Math.max(2, nMax); n++) {
    const h = hauteur / n;
    const g = reculement / (n - 1);
    // On vise 2h + g = 63,5 ; à égalité, la hauteur la plus proche de 15 cm l'emporte.
    const score = Math.abs(2 * h + g - 63.5) + 0.01 * Math.abs(h - H_IDEALE);
    if (score < meilleurScore) {
      meilleurScore = score;
      meilleur = n;
    }
  }
  return meilleur;
}

export function calculerEscalier(e: EntreesEscalier): SortiesEscalier {
  const hauteur = pos(e.hauteur);
  const reculementDispo = pos(e.reculement);
  const force = Math.round(pos(e.marchesForcees));

  if (hauteur <= 0) {
    return {
      marches: 0,
      girons: 0,
      hauteurMarche: 0,
      giron: 0,
      blondel: NaN,
      reculement: 0,
      angle: NaN,
      rampant: 0,
      verdict: 'indefini',
      titre: 'À compléter',
      conseil: 'Indiquez la hauteur totale à franchir.',
      volume: 0,
      poids: 0,
      sacs: 0,
    };
  }

  const marches = borne(force > 0 ? force : choisirMarches(hauteur, reculementDispo), 1, MARCHES_MAX);
  const girons = marches - 1;
  const h = hauteur / marches;
  let giron = 0;
  if (girons > 0) giron = reculementDispo > 0 ? reculementDispo / girons : gironLibre(h);
  const blondel = girons > 0 ? 2 * h + giron : NaN;
  const reculement = girons * giron;
  const angle = girons > 0 && giron > 0 ? (Math.atan(h / giron) * 180) / Math.PI : NaN;
  const rampant = Math.sqrt(hauteur * hauteur + reculement * reculement);

  // Verdict en français courant.
  let verdict: Verdict = 'confortable';
  let titre = 'Confortable';
  let conseil = `Marches de ${fmt(h, 1)} cm de haut pour ${fmt(giron, 1)} cm de giron : le pas est naturel (2h + g = ${fmt(blondel, 1)} cm).`;

  if (girons === 0) {
    if (h > H_MAX + TOL) {
      verdict = 'raide';
      titre = 'Trop raide';
      conseil = `Une seule marche de ${fmt(h, 1)} cm, c'est trop haut : prévoyez deux marches.`;
    } else {
      conseil = `Une seule marche de ${fmt(h, 1)} cm : il n'y a pas de giron à calculer.`;
    }
  } else if (h > H_MAX + TOL) {
    verdict = 'raide';
    titre = 'Trop raide';
    conseil = `Les marches font ${fmt(h, 1)} cm de haut, au-delà des ${H_MAX} cm conseillés au jardin. Ajoutez une marche.`;
  } else if (blondel < BLONDEL_MIN - TOL) {
    verdict = 'raide';
    titre = 'Trop raide';
    conseil =
      `Le giron de ${fmt(giron, 1)} cm est trop court pour une marche de ${fmt(h, 1)} cm ` +
      `(2h + g = ${fmt(blondel, 1)} cm, il en faut au moins ${BLONDEL_MIN}). Allongez le reculement` +
      (h < H_IDEALE ? ' ou retirez une marche.' : '.');
  } else if (blondel > BLONDEL_MAX + TOL) {
    verdict = 'plat';
    titre = 'Trop plat';
    conseil =
      `Le pas est trop long (2h + g = ${fmt(blondel, 1)} cm pour ${BLONDEL_MAX} au maximum) : on piétine sur chaque marche. ` +
      'Ajoutez une marche, raccourcissez le reculement ou coupez la montée par un palier.';
  } else if (h < H_MIN - TOL) {
    verdict = 'plat';
    titre = 'Trop plat';
    conseil = `Les marches ne font que ${fmt(h, 1)} cm de haut : en dessous de ${H_MIN} cm, on bute facilement dessus. Retirez une marche.`;
  } else if (giron < G_MIN - TOL) {
    verdict = 'acceptable';
    titre = 'Acceptable';
    conseil = `La relation de Blondel est respectée (${fmt(blondel, 1)} cm), mais le giron de ${fmt(giron, 1)} cm est un peu court pour l'extérieur : visez ${G_MIN} cm ou plus.`;
  }

  // Marches pleines : un bloc h × profondeur × largeur par marche.
  const largeur = pos(e.largeur);
  const profondeur = giron > 0 ? giron : borne(BLONDEL_MAX - 2 * h, G_MIN, G_MAX);
  const volume = largeur > 0 ? (marches * h * profondeur * largeur) / 1e6 : 0;
  const poids = volume * DENSITE[e.materiau === 'bois' ? 'bois' : 'beton'];
  const sacs = e.materiau === 'bois' ? 0 : plafond((volume * 1000) / LITRES_PAR_SAC);

  return {
    marches,
    girons,
    hauteurMarche: h,
    giron,
    blondel,
    reculement,
    angle,
    rampant,
    verdict,
    titre,
    conseil,
    volume,
    poids,
    sacs,
  };
}

const OPTIONS_MATERIAU: { valeur: Materiau; label: string }[] = [
  { valeur: 'beton', label: 'Béton' },
  { valeur: 'bois', label: 'Bois massif' },
];

const DEFAUT: EntreesEscalier = {
  hauteur: 90,
  reculement: 0,
  marchesForcees: 0,
  largeur: 120,
  materiau: 'beton',
};

/** Coupe de profil, à l'échelle. */
function SchemaCoupe(props: { hauteur: number; s: SortiesEscalier }) {
  const { hauteur, s } = props;
  if (!(hauteur > 0) || s.marches < 1) return null;

  const W = 340;
  const H = 230;
  const margeX = 34;
  const haut = 22;
  const bas = 44;
  const palier = Math.max(40, s.reculement * 0.12); // cm de terrain dessiné de part et d'autre
  const ech = Math.min(
    (W - 2 * margeX) / (s.reculement + 2 * palier),
    (H - haut - bas) / hauteur,
  ); // px par cm
  const largeurDessin = (s.reculement + 2 * palier) * ech;
  const xGauche = (W - largeurDessin) / 2;
  const x0 = xGauche + palier * ech; // pied de la première marche
  const xNez = x0 + s.reculement * ech; // nez d'arrivée
  const xDroite = xNez + palier * ech;
  const hauteurDessin = hauteur * ech;
  const yBas = haut + (H - haut - bas + hauteurDessin) / 2;
  const yHaut = yBas - hauteurDessin;

  // Profil : terrain bas, marches, terrain haut.
  const pts: [number, number][] = [[xGauche, yBas], [x0, yBas]];
  const detail = s.marches <= 150;
  if (detail) {
    const hp = s.hauteurMarche * ech;
    const gp = s.giron * ech;
    for (let i = 1; i <= s.marches; i++) {
      pts.push([x0 + (i - 1) * gp, yBas - i * hp]);
      if (i < s.marches) pts.push([x0 + i * gp, yBas - i * hp]);
    }
  } else {
    pts.push([xNez, yHaut]);
  }
  pts.push([xDroite, yHaut]);
  const profil = pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const yFond = Math.min(H - 6, yBas + 16);
  const massif = `${profil} ${xDroite.toFixed(1)},${yFond.toFixed(1)} ${xGauche.toFixed(1)},${yFond.toFixed(1)}`;

  const xCote = xDroite + 12;
  const yCote = yBas + 28;
  const couleur =
    s.verdict === 'confortable' || s.verdict === 'acceptable' ? 'var(--vert)' : 'var(--accent)';

  return (
    <div className="schema">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        width="100%"
        role="img"
        aria-label={`Coupe de l'escalier : ${s.marches} marches de ${fmt(s.hauteurMarche, 1)} cm`}
      >
        <polygon points={massif} fill="var(--sable)" stroke="none" />
        <polyline
          points={profil}
          fill="none"
          stroke="var(--encre)"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        {s.girons > 0 && (
          <line
            x1={x0}
            y1={yBas}
            x2={xNez}
            y2={yHaut}
            stroke={couleur}
            strokeWidth="1.2"
            strokeDasharray="5 4"
          />
        )}

        {/* Cote de hauteur */}
        <line x1={xCote} y1={yBas} x2={xCote} y2={yHaut} stroke="var(--trait)" strokeWidth="1" />
        <line x1={xCote - 4} y1={yBas} x2={xCote + 4} y2={yBas} stroke="var(--trait)" strokeWidth="1" />
        <line x1={xCote - 4} y1={yHaut} x2={xCote + 4} y2={yHaut} stroke="var(--trait)" strokeWidth="1" />
        <text
          x={xCote - 6}
          y={Math.max(12, yHaut - 8)}
          fontSize="11"
          textAnchor="end"
          fill="var(--encre)"
        >
          {`H = ${fmt(hauteur, 1)} cm`}
        </text>

        {/* Cote de reculement */}
        {s.girons > 0 && (
          <>
            <line x1={x0} y1={yCote} x2={xNez} y2={yCote} stroke="var(--trait)" strokeWidth="1" />
            <line x1={x0} y1={yCote - 4} x2={x0} y2={yCote + 4} stroke="var(--trait)" strokeWidth="1" />
            <line x1={xNez} y1={yCote - 4} x2={xNez} y2={yCote + 4} stroke="var(--trait)" strokeWidth="1" />
            <text
              x={(x0 + xNez) / 2}
              y={yCote + 13}
              fontSize="11"
              textAnchor="middle"
              fill="var(--encre)"
            >
              {`Reculement ${fmt(s.reculement, 1)} cm`}
            </text>
          </>
        )}
        <text x={8} y={14} fontSize="11" fill="var(--encre)">
          {s.girons > 0
            ? `${s.marches} marches · h ${fmt(s.hauteurMarche, 1)} · g ${fmt(s.giron, 1)} cm`
            : `1 marche · h ${fmt(s.hauteurMarche, 1)} cm`}
        </text>
      </svg>
    </div>
  );
}

export default function Escalier() {
  const [e, setE] = useMemo2<EntreesEscalier>('calc-escalier', DEFAUT);
  const maj =
    <K extends keyof EntreesEscalier>(cle: K) =>
    (v: EntreesEscalier[K]) =>
      setE((p) => ({ ...p, [cle]: v }));

  const s = calculerEscalier(e);
  const valide = s.verdict !== 'indefini';

  return (
    <PageCalc
      titre="Escalier paysager"
      intro="Nombre de marches, hauteur et giron d'un escalier de jardin selon la loi de Blondel, avec un avis clair sur son confort."
    >
      <Saisie titre="Dénivelé">
        <Nombre
          label="Hauteur totale à franchir"
          valeur={e.hauteur}
          onChange={maj('hauteur')}
          unite="cm"
        />
        <Nombre
          label="Reculement disponible"
          valeur={e.reculement}
          onChange={maj('reculement')}
          unite="cm"
          aide="Longueur au sol entre le pied de la première marche et le nez de la dernière. 0 = libre."
        />
        <Nombre
          label="Nombre de marches imposé"
          valeur={e.marchesForcees}
          onChange={maj('marchesForcees')}
          pas={1}
          aide="Laissez 0 pour laisser le calcul choisir."
        />
      </Saisie>

      <Saisie titre="Quantités (facultatif)">
        <Nombre
          label="Largeur de l'escalier"
          valeur={e.largeur}
          onChange={maj('largeur')}
          unite="cm"
          aide="0 = ne pas calculer le volume des marches."
        />
        <Bascule
          label="Marches pleines en"
          valeur={e.materiau}
          options={OPTIONS_MATERIAU}
          onChange={maj('materiau')}
        />
      </Saisie>

      <Resultats>
        <Chiffre
          label="Nombre de marches"
          valeur={valide ? fmt(s.marches, 0) : '—'}
          unite={s.marches > 1 ? 'marches' : 'marche'}
          note={
            valide
              ? `Hauteur ${fmt(s.hauteurMarche, 1)} cm` +
                (s.girons > 0 ? ` · giron ${fmt(s.giron, 1)} cm` : '')
              : undefined
          }
        />
        <Chiffre label="Verdict" valeur={s.titre} note={s.conseil} />

        <SchemaCoupe hauteur={pos(e.hauteur)} s={s} />

        {valide && (
          <>
            <Ligne label="Hauteur de marche" valeur={`${fmt(s.hauteurMarche, 1)} cm`} />
            <Ligne
              label="Giron"
              valeur={s.girons > 0 ? `${fmt(s.giron, 1)} cm (× ${s.girons})` : '—'}
            />
            <Ligne
              label="Relation de Blondel (2h + g)"
              valeur={Number.isFinite(s.blondel) ? `${fmt(s.blondel, 1)} cm` : '—'}
              fort
            />
            <Ligne label="Reculement total" valeur={`${fmt(s.reculement, 1)} cm`} />
            <Ligne
              label="Pente"
              valeur={Number.isFinite(s.angle) ? `${fmt(s.angle, 1)}°` : '—'}
            />
            <Ligne label="Longueur du rampant" valeur={`${fmt(s.rampant / 100)} m`} />
            {s.volume > 0 && (
              <>
                <Ligne
                  label={e.materiau === 'bois' ? 'Volume de bois' : 'Volume de béton'}
                  valeur={`${fmt(s.volume, 3)} m³`}
                />
                <Ligne label="Poids estimé" valeur={`${fmt(s.poids, 0)} kg`} />
                {e.materiau === 'beton' && (
                  <Ligne label="Sacs de béton prêt à l'emploi (25 kg)" valeur={fmt(s.sacs, 0)} />
                )}
              </>
            )}
          </>
        )}

        <Note>
          Loi de Blondel : deux hauteurs plus un giron font un pas, soit 60 à 64 cm. Au jardin, on
          vise 63 à 64 cm, avec des marches de 13 à 17 cm de haut et de 30 à 40 cm de giron.
        </Note>
        <Note>
          La dernière marche arrive au niveau haut : il y a donc un giron de moins que de hauteurs,
          et le reculement se mesure du pied de la première marche au nez de la dernière. Sans
          reculement imposé, le giron est calculé pour 2h + g = 64 cm, arrondi au demi-centimètre.
        </Note>
        <Note>
          Le volume correspond à des marches pleines (un bloc par marche, de la hauteur et du giron
          calculés), sans recouvrement, fondation ni pertes. Poids estimé à 2 300 kg/m³ pour le
          béton et 700 kg/m³ pour le bois ; un sac de 25 kg donne environ 12 L de béton.
        </Note>
      </Resultats>
    </PageCalc>
  );
}
