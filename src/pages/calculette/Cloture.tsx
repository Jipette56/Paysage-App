// Calculateur « Clôture » : panneaux ou rouleaux, poteaux, scellements, coût et temps de pose.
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

export type TypeCloture = 'panneaux' | 'torsion' | 'soude';
/** Hauteur de la clôture, en centimètres. */
export type Hauteur = '100' | '120' | '150' | '180' | '200';

export interface EntreesCloture {
  /** Longueur totale du tracé, ouvertures comprises (m). */
  longueur: number;
  /** Nombre d'angles du tracé. */
  angles: number;
  portillons: number;
  /** Largeur d'un portillon (m). */
  largeurPortillon: number;
  portails: number;
  /** Largeur d'un portail (m). */
  largeurPortail: number;
  type: TypeCloture;
  hauteur: Hauteur;
  /** Largeur d'un panneau rigide (m). */
  largeurPanneau: number;
  /** Longueur d'un rouleau de grillage (m). */
  longueurRouleau: number;
  /** Entraxe des poteaux pour le grillage (m). */
  entraxe: number;
  /** Nombre de rangs de fil de tension. */
  rangsFil: number;
  /** Côté du trou de scellement, de section carrée (cm). */
  trouCote: number;
  /** Profondeur du trou de scellement (cm). */
  trouProfondeur: number;
  /** Litres de béton obtenus avec un sac de 25 kg. */
  litresParSac: number;
  prixPanneau: number;
  prixRouleau: number;
  prixPoteau: number;
  prixJambe: number;
  /** Prix d'une bobine de 100 m de fil de tension (€ HT). */
  prixBobineFil: number;
  prixTendeur: number;
  /** Prix d'une fixation de panneau (€ HT). */
  prixFixation: number;
  /** Prix d'un sac de béton de 25 kg (€ HT). */
  prixSac: number;
  prixPortillon: number;
  prixPortail: number;
  /** Temps de pose pour 10 m de clôture (h) ; 0 = main-d'œuvre non comptée. */
  rendement: number;
  tauxHoraire: number;
}

export interface SortiesCloture {
  /** Longueur de clôture, ouvertures déduites (m). */
  longueurNette: number;
  /** Tronçons continus de clôture, séparés par les ouvertures. */
  troncons: number;
  panneaux: number;
  rouleaux: number;
  poteaux: number;
  poteauxIntermediaires: number;
  poteauxExtremite: number;
  poteauxAngle: number;
  jambesDeForce: number;
  /** Fixations par poteau et par panneau, selon la hauteur. */
  fixationsParPoteau: number;
  fixations: number;
  /** Fil de tension (m) et bobines de 100 m. */
  filTension: number;
  bobinesFil: number;
  tendeurs: number;
  /** Nombre de trous de scellement. */
  trous: number;
  /** Béton de scellement (m³) et sacs de 25 kg. */
  volumeBeton: number;
  sacs: number;
  /** Terre extraite, en place puis foisonnée (m³). */
  terreEnPlace: number;
  terreFoisonnee: number;
  coutGrillage: number;
  coutPoteaux: number;
  coutAccessoires: number;
  coutBeton: number;
  coutOuvertures: number;
  coutFournitures: number;
  heures: number;
  coutMainOeuvre: number;
  coutTotal: number;
  /** Coût total par mètre de clôture posée (NaN si la longueur nette est nulle). */
  prixAuMetre: number;
}

/** Fixations par extrémité de panneau, selon la hauteur. */
export const FIXATIONS_PAR_HAUTEUR: Record<Hauteur, number> = {
  '100': 2,
  '120': 3,
  '150': 3,
  '180': 4,
  '200': 4,
};

const LONGUEUR_BOBINE = 100; // m de fil de tension par bobine
const FOISONNEMENT = 1.25; // terre extraite / terre en place

const pos = (n: number): number => (Number.isFinite(n) && n > 0 ? n : 0);
const entier = (n: number): number => Math.round(pos(n));

/** Arrondi à l'entier supérieur, insensible aux erreurs de virgule flottante. */
const plafond = (n: number): number =>
  Number.isFinite(n) ? Math.max(0, Math.ceil(n - 1e-9 * Math.max(1, Math.abs(n)))) : NaN;

export function calculerCloture(e: EntreesCloture): SortiesCloture {
  const portillons = entier(e.portillons);
  const portails = entier(e.portails);
  const ouvertures = portillons + portails;
  const longueurNette = Math.max(
    0,
    pos(e.longueur) - portillons * pos(e.largeurPortillon) - portails * pos(e.largeurPortail),
  );
  const rigide = e.type === 'panneaux';
  const pas = rigide ? pos(e.largeurPanneau) : pos(e.entraxe);
  const valide = longueurNette > 0 && pas > 0;

  // Chaque ouverture coupe la clôture : n ouvertures donnent n + 1 tronçons.
  const troncons = valide ? ouvertures + 1 : 0;
  const travees = valide ? plafond(longueurNette / pas) : 0;
  const panneaux = rigide ? travees : 0;
  const longueurRouleau = pos(e.longueurRouleau);
  const rouleaux = !rigide && valide && longueurRouleau > 0 ? plafond(longueurNette / longueurRouleau) : 0;

  // Un tronçon de n travées demande n + 1 poteaux.
  const poteaux = travees + troncons;
  const poteauxExtremite = Math.min(2 * troncons, poteaux);
  const poteauxAngle = Math.min(entier(e.angles), poteaux - poteauxExtremite);
  const poteauxIntermediaires = poteaux - poteauxExtremite - poteauxAngle;

  // Panneaux rigides : fixations à chaque extrémité de panneau.
  const fixationsParPoteau = FIXATIONS_PAR_HAUTEUR[e.hauteur] ?? 3;
  const fixations = rigide ? panneaux * 2 * fixationsParPoteau : 0;

  // Grillage : jambes de force, fils de tension et tendeurs.
  const jambesDeForce = rigide ? 0 : poteauxExtremite + 2 * poteauxAngle;
  const rangs = rigide ? 0 : entier(e.rangsFil);
  const filTension = longueurNette * rangs * (valide ? 1 : 0);
  const bobinesFil = plafond(filTension / LONGUEUR_BOBINE);
  const sectionsTendues = troncons + poteauxAngle;
  const tendeurs = rangs * sectionsTendues;

  // Scellements : un trou par poteau et par jambe de force.
  const trous = poteaux + jambesDeForce;
  const volumeTrou = (pos(e.trouCote) / 100) ** 2 * (pos(e.trouProfondeur) / 100);
  const volumeBeton = trous * volumeTrou;
  const litresParSac = pos(e.litresParSac);
  const sacs = litresParSac > 0 ? plafond((volumeBeton * 1000) / litresParSac) : 0;
  const terreEnPlace = volumeBeton;
  const terreFoisonnee = terreEnPlace * FOISONNEMENT;

  const coutGrillage = rigide ? panneaux * pos(e.prixPanneau) : rouleaux * pos(e.prixRouleau);
  const coutPoteaux = poteaux * pos(e.prixPoteau) + jambesDeForce * pos(e.prixJambe);
  const coutAccessoires =
    fixations * pos(e.prixFixation) + bobinesFil * pos(e.prixBobineFil) + tendeurs * pos(e.prixTendeur);
  const coutBeton = sacs * pos(e.prixSac);
  const coutOuvertures = portillons * pos(e.prixPortillon) + portails * pos(e.prixPortail);
  const coutFournitures = coutGrillage + coutPoteaux + coutAccessoires + coutBeton + coutOuvertures;

  const heures = (longueurNette / 10) * pos(e.rendement);
  const coutMainOeuvre = heures * pos(e.tauxHoraire);
  const coutTotal = coutFournitures + coutMainOeuvre;

  return {
    longueurNette,
    troncons,
    panneaux,
    rouleaux,
    poteaux,
    poteauxIntermediaires,
    poteauxExtremite,
    poteauxAngle,
    jambesDeForce,
    fixationsParPoteau,
    fixations,
    filTension,
    bobinesFil,
    tendeurs,
    trous,
    volumeBeton,
    sacs,
    terreEnPlace,
    terreFoisonnee,
    coutGrillage,
    coutPoteaux,
    coutAccessoires,
    coutBeton,
    coutOuvertures,
    coutFournitures,
    heures,
    coutMainOeuvre,
    coutTotal,
    prixAuMetre: longueurNette > 0 ? coutTotal / longueurNette : NaN,
  };
}

// Prix courants HT selon la hauteur, proposés à chaque changement de type ou de hauteur.
const PRIX_PANNEAU: Record<Hauteur, number> = { '100': 20, '120': 23, '150': 28, '180': 34, '200': 38 };
const PRIX_POTEAU: Record<Hauteur, number> = { '100': 10, '120': 12, '150': 15, '180': 18, '200': 21 };
const PRIX_JAMBE: Record<Hauteur, number> = { '100': 8, '120': 9, '150': 11, '180': 13, '200': 15 };
const PRIX_ROULEAU: Record<Exclude<TypeCloture, 'panneaux'>, Record<Hauteur, number>> = {
  torsion: { '100': 45, '120': 55, '150': 68, '180': 85, '200': 95 },
  soude: { '100': 50, '120': 60, '150': 75, '180': 90, '200': 100 },
};

function prixCourants(type: TypeCloture, hauteur: Hauteur) {
  return {
    prixPanneau: PRIX_PANNEAU[hauteur],
    prixPoteau: PRIX_POTEAU[hauteur],
    prixJambe: PRIX_JAMBE[hauteur],
    prixRouleau: PRIX_ROULEAU[type === 'soude' ? 'soude' : 'torsion'][hauteur],
    rangsFil: hauteur === '180' || hauteur === '200' ? 4 : 3,
    rendement: type === 'panneaux' ? 4 : 5,
  };
}

const OPTIONS_TYPE: { valeur: TypeCloture; label: string }[] = [
  { valeur: 'panneaux', label: 'Panneaux rigides' },
  { valeur: 'torsion', label: 'Grillage simple torsion (rouleaux)' },
  { valeur: 'soude', label: 'Grillage soudé (rouleaux)' },
];

const OPTIONS_HAUTEUR: { valeur: Hauteur; label: string }[] = [
  { valeur: '100', label: '1,00 m' },
  { valeur: '120', label: '1,20 m' },
  { valeur: '150', label: '1,50 m' },
  { valeur: '180', label: '1,80 m' },
  { valeur: '200', label: '2,00 m' },
];

const DEFAUT: EntreesCloture = {
  longueur: 40,
  angles: 2,
  portillons: 1,
  largeurPortillon: 1,
  portails: 0,
  largeurPortail: 3.5,
  type: 'panneaux',
  hauteur: '150',
  largeurPanneau: 2.5,
  longueurRouleau: 25,
  entraxe: 2.5,
  trouCote: 30,
  trouProfondeur: 50,
  litresParSac: 12,
  prixBobineFil: 12,
  prixTendeur: 1.5,
  prixFixation: 0.45,
  prixSac: 5.5,
  prixPortillon: 220,
  prixPortail: 850,
  tauxHoraire: 45,
  ...prixCourants('panneaux', '150'),
};

/** Élévation de trois travées, à l'échelle : poteaux, remplissage et plots de scellement. */
function SchemaElevation(props: { e: EntreesCloture }) {
  const { e } = props;
  const rigide = e.type === 'panneaux';
  const travee = rigide ? pos(e.largeurPanneau) : pos(e.entraxe); // m
  const hauteur = Number(e.hauteur) / 100; // m
  if (!(travee > 0) || !(hauteur > 0)) return null;

  const W = 340;
  const cote = Math.min(pos(e.trouCote) / 100, travee * 0.8); // m
  const profondeur = Math.min(pos(e.trouProfondeur) / 100, hauteur * 1.5); // m
  const margeG = 46;
  const margeH = 28;
  const ech = Math.min(
    (W - margeG - 20) / (3 * travee + Math.max(cote, 0.1)),
    170 / (hauteur + profondeur),
  ); // px par m
  // La hauteur du dessin suit l'échelle, pour ne pas laisser de vide sous les scellements.
  const H = Math.round(margeH + (hauteur + profondeur) * ech + 26);
  const largeurDessin = 3 * travee * ech;
  const x0 = margeG + (W - margeG - 20 - largeurDessin) / 2;
  const ySol = margeH + hauteur * ech;
  const yHaut = margeH;
  const xs = [0, 1, 2, 3].map((i) => x0 + i * travee * ech);
  const scelle = Math.max(0, profondeur - 0.1) * ech; // poteau scellé à 10 cm du fond
  const rangs = entier(e.rangsFil);

  // Maille : traits verticaux et horizontaux pour les panneaux, croisillons pour le grillage.
  const maille: [number, number, number, number][] = [];
  const garde = 0.05 * ech;
  for (let t = 0; t < 3; t++) {
    const xa = xs[t];
    const xb = xs[t + 1];
    if (rigide) {
      for (let k = 1; k < 10; k++) {
        const x = xa + ((xb - xa) * k) / 10;
        maille.push([x, yHaut, x, ySol - garde]);
      }
      const nb = Math.max(2, Math.round(hauteur / 0.2));
      for (let k = 0; k <= nb; k++) {
        const y = yHaut + ((ySol - garde - yHaut) * k) / nb;
        maille.push([xa, y, xb, y]);
      }
    } else {
      const nb = 8;
      const dx = (xb - xa) / nb;
      for (let k = 0; k < nb; k++) {
        maille.push([xa + k * dx, yHaut, xa + (k + 1) * dx, ySol - garde]);
        maille.push([xa + (k + 1) * dx, yHaut, xa + k * dx, ySol - garde]);
      }
    }
  }

  return (
    <div className="schema">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        width="100%"
        role="img"
        aria-label={`Élévation de trois travées de clôture de ${fmt(hauteur)} m de haut`}
      >
        {/* Plots de scellement */}
        {cote > 0 &&
          profondeur > 0 &&
          xs.map((x, i) => (
            <rect
              key={`s${i}`}
              x={x - (cote * ech) / 2}
              y={ySol}
              width={cote * ech}
              height={profondeur * ech}
              fill="var(--sable)"
              stroke="var(--trait)"
              strokeWidth="1"
            />
          ))}
        {maille.map(([xa, ya, xb, yb], i) => (
          <line
            key={`m${i}`}
            x1={xa}
            y1={ya}
            x2={xb}
            y2={yb}
            stroke="var(--vert)"
            strokeWidth="0.6"
            opacity={rigide ? 1 : 0.7}
          />
        ))}
        {/* Fils de tension et jambe de force (grillage) */}
        {!rigide &&
          rangs > 0 &&
          rangs <= 12 &&
          Array.from({ length: rangs }, (_, k) => {
            const y = rangs === 1 ? yHaut + 2 : yHaut + 2 + ((ySol - garde - yHaut - 4) * k) / (rangs - 1);
            return (
              <line
                key={`f${k}`}
                x1={xs[0]}
                y1={y}
                x2={xs[3]}
                y2={y}
                stroke="var(--accent)"
                strokeWidth="1"
              />
            );
          })}
        {!rigide && (
          <line
            x1={xs[0]}
            y1={yHaut + (ySol - yHaut) * 0.25}
            x2={xs[0] + Math.min(travee * 0.6, hauteur * 0.6) * ech}
            y2={ySol + Math.min(scelle, 0.25 * ech)}
            stroke="var(--encre)"
            strokeWidth="2"
          />
        )}
        {/* Poteaux */}
        {xs.map((x, i) => (
          <line
            key={`p${i}`}
            x1={x}
            y1={yHaut - 4}
            x2={x}
            y2={ySol + scelle}
            stroke="var(--encre)"
            strokeWidth="3"
          />
        ))}
        {/* Sol */}
        <line x1={8} y1={ySol} x2={W - 8} y2={ySol} stroke="var(--vert)" strokeWidth="1.6" />

        {/* Cotes */}
        <line x1={x0 - 14} y1={yHaut} x2={x0 - 14} y2={ySol} stroke="var(--trait)" strokeWidth="1" />
        <line x1={x0 - 18} y1={yHaut} x2={x0 - 10} y2={yHaut} stroke="var(--trait)" strokeWidth="1" />
        <text x={x0 - 18} y={(yHaut + ySol) / 2 + 4} fontSize="11" textAnchor="end" fill="var(--encre)">
          {`${fmt(hauteur)} m`}
        </text>
        <line x1={xs[1]} y1={yHaut - 12} x2={xs[2]} y2={yHaut - 12} stroke="var(--trait)" strokeWidth="1" />
        <line x1={xs[1]} y1={yHaut - 16} x2={xs[1]} y2={yHaut - 8} stroke="var(--trait)" strokeWidth="1" />
        <line x1={xs[2]} y1={yHaut - 16} x2={xs[2]} y2={yHaut - 8} stroke="var(--trait)" strokeWidth="1" />
        <text x={(xs[1] + xs[2]) / 2} y={yHaut - 16} fontSize="11" textAnchor="middle" fill="var(--encre)">
          {`${fmt(travee)} m`}
        </text>
        <text x={(xs[1] + xs[2]) / 2} y={H - 6} fontSize="10" textAnchor="middle" fill="var(--encre)">
          {`Scellement ${fmt(pos(e.trouCote), 0)} × ${fmt(pos(e.trouCote), 0)} × ${fmt(pos(e.trouProfondeur), 0)} cm`}
        </text>
      </svg>
    </div>
  );
}

export default function Cloture() {
  const [e, setE] = useMemo2<EntreesCloture>('calc-cloture', DEFAUT);
  const maj =
    <K extends keyof EntreesCloture>(cle: K) =>
    (v: EntreesCloture[K]) =>
      setE((p) => ({ ...p, [cle]: v }));

  const choisirType = (type: TypeCloture) =>
    setE((p) => ({ ...p, type, ...prixCourants(type, p.hauteur) }));
  const choisirHauteur = (hauteur: Hauteur) =>
    setE((p) => ({ ...p, hauteur, ...prixCourants(p.type, hauteur) }));

  const s = calculerCloture(e);
  const rigide = e.type === 'panneaux';

  return (
    <PageCalc
      titre="Clôture"
      intro="Panneaux rigides ou grillage en rouleaux : poteaux, fixations, béton de scellement, terre extraite, coût des fournitures et temps de pose."
    >
      <Saisie titre="Tracé">
        <Nombre
          label="Longueur totale"
          valeur={e.longueur}
          onChange={maj('longueur')}
          unite="m"
          aide="Ouvertures comprises : elles sont déduites ci-dessous."
        />
        <Nombre label="Nombre d'angles" valeur={e.angles} onChange={maj('angles')} pas={1} />
        <Nombre label="Portillons" valeur={e.portillons} onChange={maj('portillons')} pas={1} />
        <Nombre
          label="Largeur d'un portillon"
          valeur={e.largeurPortillon}
          onChange={maj('largeurPortillon')}
          unite="m"
        />
        <Nombre label="Portails" valeur={e.portails} onChange={maj('portails')} pas={1} />
        <Nombre
          label="Largeur d'un portail"
          valeur={e.largeurPortail}
          onChange={maj('largeurPortail')}
          unite="m"
        />
      </Saisie>

      <Saisie titre="Clôture">
        <Choix
          label="Type"
          valeur={e.type}
          options={OPTIONS_TYPE}
          onChange={choisirType}
          aide="Le type et la hauteur proposent des prix courants, à corriger au besoin."
        />
        <Choix label="Hauteur" valeur={e.hauteur} options={OPTIONS_HAUTEUR} onChange={choisirHauteur} />
        {rigide ? (
          <Nombre
            label="Largeur d'un panneau"
            valeur={e.largeurPanneau}
            onChange={maj('largeurPanneau')}
            unite="m"
            aide="Un poteau à chaque panneau."
          />
        ) : (
          <>
            <Nombre
              label="Longueur d'un rouleau"
              valeur={e.longueurRouleau}
              onChange={maj('longueurRouleau')}
              unite="m"
            />
            <Nombre
              label="Entraxe des poteaux"
              valeur={e.entraxe}
              onChange={maj('entraxe')}
              unite="m"
            />
            <Nombre
              label="Rangs de fil de tension"
              valeur={e.rangsFil}
              onChange={maj('rangsFil')}
              pas={1}
              aide="3 rangs jusqu'à 1,50 m, 4 au-delà."
            />
          </>
        )}
      </Saisie>

      <Saisie titre="Scellement">
        <Nombre
          label="Côté du trou"
          valeur={e.trouCote}
          onChange={maj('trouCote')}
          unite="cm"
          aide="Trou de section carrée : 30 × 30 cm par défaut."
        />
        <Nombre
          label="Profondeur du trou"
          valeur={e.trouProfondeur}
          onChange={maj('trouProfondeur')}
          unite="cm"
        />
        <Nombre
          label="Béton obtenu par sac de 25 kg"
          valeur={e.litresParSac}
          onChange={maj('litresParSac')}
          unite="L"
        />
      </Saisie>

      <Saisie titre="Prix et main-d'œuvre">
        {rigide ? (
          <>
            <Nombre label="Panneau" valeur={e.prixPanneau} onChange={maj('prixPanneau')} unite="€ HT" />
            <Nombre label="Poteau" valeur={e.prixPoteau} onChange={maj('prixPoteau')} unite="€ HT" />
            <Nombre
              label="Fixation de panneau"
              valeur={e.prixFixation}
              onChange={maj('prixFixation')}
              unite="€ HT"
            />
          </>
        ) : (
          <>
            <Nombre label="Rouleau" valeur={e.prixRouleau} onChange={maj('prixRouleau')} unite="€ HT" />
            <Nombre label="Poteau" valeur={e.prixPoteau} onChange={maj('prixPoteau')} unite="€ HT" />
            <Nombre label="Jambe de force" valeur={e.prixJambe} onChange={maj('prixJambe')} unite="€ HT" />
            <Nombre
              label="Bobine de fil de tension (100 m)"
              valeur={e.prixBobineFil}
              onChange={maj('prixBobineFil')}
              unite="€ HT"
            />
            <Nombre label="Tendeur" valeur={e.prixTendeur} onChange={maj('prixTendeur')} unite="€ HT" />
          </>
        )}
        <Nombre label="Sac de béton 25 kg" valeur={e.prixSac} onChange={maj('prixSac')} unite="€ HT" />
        <Nombre
          label="Portillon"
          valeur={e.prixPortillon}
          onChange={maj('prixPortillon')}
          unite="€ HT"
        />
        <Nombre label="Portail" valeur={e.prixPortail} onChange={maj('prixPortail')} unite="€ HT" />
        <Nombre
          label="Temps de pose"
          valeur={e.rendement}
          onChange={maj('rendement')}
          unite="h/10 ml"
          aide="Par tranche de 10 m de clôture. 0 = main-d'œuvre non comptée."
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
          label={rigide ? 'Panneaux' : 'Rouleaux de grillage'}
          valeur={fmt(rigide ? s.panneaux : s.rouleaux, 0)}
          unite={rigide ? 'panneaux' : 'rouleaux'}
          note={`${fmt(s.poteaux, 0)} poteaux pour ${fmt(s.longueurNette)} m de clôture`}
        />
        <Chiffre
          label="Coût total HT"
          valeur={euro(s.coutTotal)}
          note={`soit ${euro(s.prixAuMetre)} par mètre de clôture`}
        />

        <SchemaElevation e={e} />

        <Ligne label="Longueur de clôture, ouvertures déduites" valeur={`${fmt(s.longueurNette)} m`} />
        <Ligne label="Poteaux intermédiaires" valeur={fmt(s.poteauxIntermediaires, 0)} />
        <Ligne label="Poteaux d'extrémité" valeur={fmt(s.poteauxExtremite, 0)} />
        <Ligne label="Poteaux d'angle" valeur={fmt(s.poteauxAngle, 0)} />
        <Ligne label="Total poteaux" valeur={fmt(s.poteaux, 0)} fort />
        {rigide ? (
          <Ligne
            label="Fixations de panneaux"
            valeur={`${fmt(s.fixations, 0)} (${s.fixationsParPoteau} par poteau et par panneau)`}
          />
        ) : (
          <>
            <Ligne label="Jambes de force" valeur={fmt(s.jambesDeForce, 0)} />
            <Ligne
              label="Fil de tension"
              valeur={`${fmt(s.filTension, 0)} m (${fmt(s.bobinesFil, 0)} bobines de 100 m)`}
            />
            <Ligne label="Tendeurs" valeur={fmt(s.tendeurs, 0)} />
          </>
        )}
        <Ligne label="Trous de scellement" valeur={fmt(s.trous, 0)} />
        <Ligne
          label="Béton de scellement"
          valeur={`${fmt(s.volumeBeton)} m³ (${fmt(s.sacs, 0)} sacs de 25 kg)`}
        />
        <Ligne
          label="Terre extraite"
          valeur={`${fmt(s.terreEnPlace)} m³ en place, ${fmt(s.terreFoisonnee)} m³ foisonnés`}
        />
        <Ligne label={rigide ? 'Panneaux' : 'Grillage'} valeur={euro(s.coutGrillage)} />
        <Ligne label={rigide ? 'Poteaux' : 'Poteaux et jambes de force'} valeur={euro(s.coutPoteaux)} />
        <Ligne label={rigide ? 'Fixations' : 'Fil de tension et tendeurs'} valeur={euro(s.coutAccessoires)} />
        <Ligne label="Béton" valeur={euro(s.coutBeton)} />
        {s.coutOuvertures > 0 && <Ligne label="Portillons et portails" valeur={euro(s.coutOuvertures)} />}
        <Ligne label="Total fournitures HT" valeur={euro(s.coutFournitures)} fort />
        {s.heures > 0 && (
          <>
            <Ligne label="Temps de pose" valeur={`${fmt(s.heures, 1)} h`} />
            <Ligne label="Main-d'œuvre HT" valeur={euro(s.coutMainOeuvre)} />
          </>
        )}

        <Note>
          Chaque ouverture coupe la clôture en tronçons, et un tronçon de n travées demande n + 1
          poteaux. Les poteaux des portillons et portails sont supposés fournis avec eux ; leur pose
          n'est pas comptée dans le temps.
        </Note>
        {rigide ? (
          <Note>
            Le nombre de panneaux est calculé sur la longueur totale : les chutes de recoupe sont
            supposées réutilisées. Fixations comptées à chaque extrémité de panneau, selon la hauteur
            (2 à 1,00 m, 3 jusqu'à 1,50 m, 4 au-delà).
          </Note>
        ) : (
          <Note>
            Une jambe de force à chaque poteau d'extrémité, deux à chaque angle, et un tendeur par
            fil sur chaque section tendue. Sur les longues lignes droites, ajoutez un poteau de
            tension avec ses jambes de force tous les 25 m environ. Fil d'attache et agrafes non
            comptés.
          </Note>
        )}
        <Note>
          Le béton remplit entièrement chaque trou (poteaux et jambes de force), à raison de 12 L
          environ par sac de 25 kg. La terre extraite est majorée de 25 % pour le foisonnement.
        </Note>
      </Resultats>
    </PageCalc>
  );
}
