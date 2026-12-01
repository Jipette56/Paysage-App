// Calculateur « Terrasse bois » : lames, lambourdes, plots, vis, géotextile, coût et temps de pose.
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

export type SensLames = 'longueur' | 'largeur';
export type OuiNon = 'oui' | 'non';

export interface EntreesTerrasse {
  /** Longueur de la terrasse (m). */
  longueur: number;
  /** Largeur de la terrasse (m). */
  largeur: number;
  /** Largeur d'une lame (mm). */
  lameLargeur: number;
  /** Épaisseur d'une lame (mm). */
  lameEpaisseur: number;
  /** Longueur commerciale d'une lame (m). */
  lameLongueur: number;
  /** Jeu entre lames (mm). */
  jeu: number;
  /** Les lames sont parallèles à la longueur ou à la largeur. */
  sens: SensLames;
  /** Pertes de coupe sur lames et lambourdes (%). */
  perte: number;
  /** Entraxe des lambourdes (cm). */
  entraxe: number;
  /** Longueur commerciale d'une lambourde (m). */
  lambourdeLongueur: number;
  /** Lambourdes doublées aux aboutages de lames. */
  doubler: OuiNon;
  /** Entraxe des plots le long des lambourdes (cm). */
  entraxePlots: number;
  /** Prix des lames (€ HT/ml). */
  prixLame: number;
  /** Prix des lambourdes (€ HT/ml). */
  prixLambourde: number;
  /** Prix d'un plot réglable (€ HT). */
  prixPlot: number;
  /** Nombre de vis par boîte. */
  visParBoite: number;
  /** Prix d'une boîte de vis inox (€ HT). */
  prixBoiteVis: number;
  /** Prix du géotextile (€ HT/m²). */
  prixGeotextile: number;
  /** Temps de pose (h/m²) ; 0 = main-d'œuvre non comptée. */
  rendement: number;
  /** Taux horaire (€ HT/h). */
  tauxHoraire: number;
}

export interface SortiesTerrasse {
  /** Surface de la terrasse (m²). */
  surface: number;
  /** Longueur d'une rangée de lames (m) et dimension couverte en travers (m). */
  portee: number;
  travers: number;
  /** Nombre de rangées de lames. */
  rangees: number;
  /** Mètres linéaires de lames à commander, pertes comprises. */
  mlLames: number;
  /** Nombre de lames à commander. */
  lames: number;
  /** Surface de lames commandée (m²). */
  m2Lames: number;
  /** Lignes de lambourdes courantes et lignes doublées aux aboutages. */
  lignesLambourdes: number;
  lignesDoublees: number;
  /** Mètres linéaires de lambourdes, pertes comprises, et nombre de pièces. */
  mlLambourdes: number;
  lambourdes: number;
  plotsParLigne: number;
  plots: number;
  vis: number;
  boitesVis: number;
  /** Géotextile, recouvrements compris (m²). */
  geotextile: number;
  /** Entraxe maximal conseillé pour l'épaisseur de lame (cm). */
  entraxeMaxConseille: number;
  entraxeTropGrand: boolean;
  coutLames: number;
  coutLambourdes: number;
  coutPlots: number;
  coutVis: number;
  coutGeotextile: number;
  coutFournitures: number;
  heures: number;
  coutMainOeuvre: number;
  coutTotal: number;
  /** Coût total au m² (NaN si la surface est nulle). */
  prixAuM2: number;
}

/** Majoration du géotextile pour les recouvrements entre lés. */
const RECOUVREMENT_GEOTEXTILE = 1.1;

const pos = (n: number): number => (Number.isFinite(n) && n > 0 ? n : 0);

/** Arrondi à l'entier supérieur, insensible aux erreurs de virgule flottante. */
const plafond = (n: number): number =>
  Number.isFinite(n) ? Math.max(0, Math.ceil(n - 1e-9 * Math.max(1, Math.abs(n)))) : NaN;

export function calculerTerrasse(e: EntreesTerrasse): SortiesTerrasse {
  const longueur = pos(e.longueur);
  const largeur = pos(e.largeur);
  const surface = longueur * largeur;
  const valide = surface > 0;

  // Les lames courent sur « portee » ; elles se juxtaposent sur « travers ».
  const portee = e.sens === 'largeur' ? largeur : longueur;
  const travers = e.sens === 'largeur' ? longueur : largeur;
  const perte = 1 + pos(e.perte) / 100;

  // Lames : n lames couvrent n × largeur + (n − 1) × jeu.
  const lameLargeur = pos(e.lameLargeur); // mm
  const jeu = pos(e.jeu); // mm
  const rangees =
    valide && lameLargeur > 0 ? plafond((travers * 1000 + jeu) / (lameLargeur + jeu)) : 0;
  const mlLames = rangees * portee * perte;
  const lameLongueur = pos(e.lameLongueur);
  const lames = lameLongueur > 0 ? plafond(mlLames / lameLongueur) : 0;
  const m2Lames = (lames * lameLongueur * lameLargeur) / 1000;

  // Lambourdes : perpendiculaires aux lames, une à chaque extrémité puis tous les « entraxe ».
  const entraxe = pos(e.entraxe) / 100; // m
  const lignesLambourdes = valide && entraxe > 0 ? plafond(portee / entraxe) + 1 : 0;
  // Aboutages : joints décalés une rangée sur deux, soit deux lignes doublées par raccord.
  const raccords =
    valide && lameLongueur > 0 && rangees > 0 ? Math.max(0, plafond(portee / lameLongueur) - 1) : 0;
  const lignesDoublees = e.doubler === 'oui' && lignesLambourdes > 0 ? 2 * raccords : 0;
  const lignesTotales = lignesLambourdes + lignesDoublees;
  const mlLambourdes = lignesTotales * travers * perte;
  const lambourdeLongueur = pos(e.lambourdeLongueur);
  const lambourdes = lambourdeLongueur > 0 ? plafond(mlLambourdes / lambourdeLongueur) : 0;

  // Plots : un à chaque bout de lambourde puis tous les « entraxePlots ».
  const entraxePlots = pos(e.entraxePlots) / 100; // m
  const plotsParLigne =
    lignesTotales > 0 && entraxePlots > 0 ? plafond(travers / entraxePlots) + 1 : 0;
  const plots = lignesTotales * plotsParLigne;

  // Vis : 2 par lame à chaque croisement avec une lambourde.
  const vis = rangees * lignesTotales * 2;
  const visParBoite = pos(e.visParBoite);
  const boitesVis = visParBoite > 0 ? plafond(vis / visParBoite) : 0;

  const geotextile = surface * RECOUVREMENT_GEOTEXTILE;

  const entraxeMaxConseille = pos(e.lameEpaisseur) >= 25 ? 50 : 40;
  const entraxeTropGrand = pos(e.entraxe) > entraxeMaxConseille + 1e-9;

  const coutLames = lames * lameLongueur * pos(e.prixLame);
  const coutLambourdes = lambourdes * lambourdeLongueur * pos(e.prixLambourde);
  const coutPlots = plots * pos(e.prixPlot);
  const coutVis = boitesVis * pos(e.prixBoiteVis);
  const coutGeotextile = geotextile * pos(e.prixGeotextile);
  const coutFournitures = coutLames + coutLambourdes + coutPlots + coutVis + coutGeotextile;

  const heures = surface * pos(e.rendement);
  const coutMainOeuvre = heures * pos(e.tauxHoraire);
  const coutTotal = coutFournitures + coutMainOeuvre;

  return {
    surface,
    portee,
    travers,
    rangees,
    mlLames,
    lames,
    m2Lames,
    lignesLambourdes,
    lignesDoublees,
    mlLambourdes,
    lambourdes,
    plotsParLigne,
    plots,
    vis,
    boitesVis,
    geotextile,
    entraxeMaxConseille,
    entraxeTropGrand,
    coutLames,
    coutLambourdes,
    coutPlots,
    coutVis,
    coutGeotextile,
    coutFournitures,
    heures,
    coutMainOeuvre,
    coutTotal,
    prixAuM2: surface > 0 ? coutTotal / surface : NaN,
  };
}

const OPTIONS_SENS: { valeur: SensLames; label: string }[] = [
  { valeur: 'longueur', label: 'Dans la longueur' },
  { valeur: 'largeur', label: 'Dans la largeur' },
];

const OPTIONS_DOUBLER: { valeur: OuiNon; label: string }[] = [
  { valeur: 'oui', label: 'Oui' },
  { valeur: 'non', label: 'Non' },
];

const DEFAUT: EntreesTerrasse = {
  longueur: 5,
  largeur: 3.5,
  lameLargeur: 145,
  lameEpaisseur: 27,
  lameLongueur: 4,
  jeu: 5,
  sens: 'longueur',
  perte: 10,
  entraxe: 40,
  lambourdeLongueur: 3,
  doubler: 'oui',
  entraxePlots: 60,
  prixLame: 4.5,
  prixLambourde: 2.8,
  prixPlot: 2.5,
  visParBoite: 200,
  prixBoiteVis: 28,
  prixGeotextile: 0.9,
  rendement: 1.2,
  tauxHoraire: 45,
};

/** Vue en plan : lames, lambourdes (traits) et plots (points). */
function SchemaPlan(props: { e: EntreesTerrasse; s: SortiesTerrasse }) {
  const { e, s } = props;
  const longueur = pos(e.longueur);
  const largeur = pos(e.largeur);
  if (!(s.surface > 0)) return null;

  const W = 340;
  const margeG = 44;
  const margeH = 26;
  const ech = Math.min((W - margeG - 16) / longueur, 230 / largeur); // px par m
  const w = longueur * ech;
  const h = largeur * ech;
  // La hauteur du dessin suit la terrasse, légende comprise.
  const H = Math.round(margeH + h + 30);
  const x0 = margeG + (W - margeG - 16 - w) / 2;
  const y0 = margeH;
  const horizontal = e.sens !== 'largeur'; // lames dessinées à l'horizontale

  // Passage du repère (le long des lames, en travers) au repère du dessin.
  const pt = (a: number, t: number): [number, number] =>
    horizontal ? [x0 + a * ech, y0 + t * ech] : [x0 + t * ech, y0 + a * ech];

  const pasLame = (pos(e.lameLargeur) + pos(e.jeu)) / 1000; // m
  const lameLongueur = pos(e.lameLongueur);
  const raccords: number[] = [];
  if (lameLongueur > 0) {
    for (let k = 1; k * lameLongueur < s.portee - 1e-9 && k <= 40; k++) raccords.push(k * lameLongueur);
  }

  // Rangées de lames (limitées pour garder un dessin lisible).
  const dessinerLames = s.rangees > 0 && s.rangees <= 160 && pasLame > 0;
  const traitsLames: [number, number, number, number][] = [];
  const traitsRaccords: [number, number, number, number][] = [];
  if (dessinerLames) {
    for (let i = 1; i < s.rangees; i++) {
      const t = Math.min(i * pasLame, s.travers);
      const [xa, ya] = pt(0, t);
      const [xb, yb] = pt(s.portee, t);
      traitsLames.push([xa, ya, xb, yb]);
    }
    for (let i = 0; i < s.rangees; i++) {
      const t1 = Math.min(i * pasLame, s.travers);
      const t2 = Math.min((i + 1) * pasLame, s.travers);
      for (const r of raccords) {
        const a = i % 2 === 0 ? r : s.portee - r;
        const [xa, ya] = pt(a, t1);
        const [xb, yb] = pt(a, t2);
        traitsRaccords.push([xa, ya, xb, yb]);
      }
    }
  }

  // Lambourdes courantes, réparties régulièrement, et lambourdes doublées aux aboutages.
  const positions: { a: number; double: boolean }[] = [];
  if (s.lignesLambourdes >= 2 && s.lignesLambourdes <= 200) {
    for (let i = 0; i < s.lignesLambourdes; i++) {
      positions.push({ a: (i * s.portee) / (s.lignesLambourdes - 1), double: false });
    }
    if (s.lignesDoublees > 0) {
      for (const r of raccords) {
        positions.push({ a: r, double: true });
        positions.push({ a: s.portee - r, double: true });
      }
    }
  }
  const dessinerPlots =
    s.plotsParLigne >= 2 && positions.length * s.plotsParLigne <= 900;

  return (
    <div className="schema">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        width="100%"
        role="img"
        aria-label={`Vue en plan de la terrasse : ${s.rangees} rangées de lames sur ${s.lignesLambourdes} lambourdes`}
      >
        <rect x={x0} y={y0} width={w} height={h} fill="var(--sable)" stroke="none" />
        {traitsLames.map(([xa, ya, xb, yb], i) => (
          <line key={`l${i}`} x1={xa} y1={ya} x2={xb} y2={yb} stroke="var(--trait)" strokeWidth="0.6" />
        ))}
        {traitsRaccords.map(([xa, ya, xb, yb], i) => (
          <line key={`r${i}`} x1={xa} y1={ya} x2={xb} y2={yb} stroke="var(--encre)" strokeWidth="0.9" />
        ))}
        {positions.map((p, i) => {
          const [xa, ya] = pt(p.a, 0);
          const [xb, yb] = pt(p.a, s.travers);
          return (
            <line
              key={`b${i}`}
              x1={xa}
              y1={ya}
              x2={xb}
              y2={yb}
              stroke={p.double ? 'var(--accent)' : 'var(--vert)'}
              strokeWidth="1.4"
              strokeDasharray={p.double ? '2 2' : '6 3'}
            />
          );
        })}
        {dessinerPlots &&
          positions.map((p, i) =>
            Array.from({ length: s.plotsParLigne }, (_, k) => {
              const [cx, cy] = pt(p.a, (k * s.travers) / (s.plotsParLigne - 1));
              return <circle key={`p${i}-${k}`} cx={cx} cy={cy} r="1.9" fill="var(--encre)" />;
            }),
          )}
        <rect x={x0} y={y0} width={w} height={h} fill="none" stroke="var(--encre)" strokeWidth="1.4" />

        <text x={x0 + w / 2} y={y0 - 8} fontSize="11" textAnchor="middle" fill="var(--encre)">
          {`${fmt(longueur)} m`}
        </text>
        <text x={x0 - 6} y={y0 + h / 2 + 4} fontSize="11" textAnchor="end" fill="var(--encre)">
          {`${fmt(largeur)} m`}
        </text>

        {/* Légende */}
        <line x1={12} y1={H - 10} x2={34} y2={H - 10} stroke="var(--vert)" strokeWidth="1.4" strokeDasharray="6 3" />
        <text x={39} y={H - 6} fontSize="10" fill="var(--encre)">
          lambourdes
        </text>
        <circle cx={112} cy={H - 10} r="1.9" fill="var(--encre)" />
        <text x={119} y={H - 6} fontSize="10" fill="var(--encre)">
          plots
        </text>
        {s.lignesDoublees > 0 && (
          <>
            <line
              x1={160}
              y1={H - 10}
              x2={182}
              y2={H - 10}
              stroke="var(--accent)"
              strokeWidth="1.4"
              strokeDasharray="2 2"
            />
            <text x={187} y={H - 6} fontSize="10" fill="var(--encre)">
              lambourdes doublées
            </text>
          </>
        )}
      </svg>
    </div>
  );
}

export default function Terrasse() {
  const [e, setE] = useMemo2<EntreesTerrasse>('calc-terrasse', DEFAUT);
  const maj =
    <K extends keyof EntreesTerrasse>(cle: K) =>
    (v: EntreesTerrasse[K]) =>
      setE((p) => ({ ...p, [cle]: v }));

  const s = calculerTerrasse(e);

  return (
    <PageCalc
      titre="Terrasse bois"
      intro="Lames, lambourdes, plots réglables, vis inox et géotextile pour une terrasse bois sur plots, avec le coût des fournitures et le temps de pose."
    >
      <Saisie titre="Terrasse et lames">
        <Nombre label="Longueur" valeur={e.longueur} onChange={maj('longueur')} unite="m" />
        <Nombre label="Largeur" valeur={e.largeur} onChange={maj('largeur')} unite="m" />
        <Bascule
          label="Sens des lames"
          valeur={e.sens}
          options={OPTIONS_SENS}
          onChange={maj('sens')}
        />
        <Nombre
          label="Largeur d'une lame"
          valeur={e.lameLargeur}
          onChange={maj('lameLargeur')}
          unite="mm"
        />
        <Nombre
          label="Épaisseur d'une lame"
          valeur={e.lameEpaisseur}
          onChange={maj('lameEpaisseur')}
          unite="mm"
        />
        <Nombre
          label="Longueur d'une lame"
          valeur={e.lameLongueur}
          onChange={maj('lameLongueur')}
          unite="m"
        />
        <Nombre
          label="Jeu entre lames"
          valeur={e.jeu}
          onChange={maj('jeu')}
          unite="mm"
          aide="4 à 6 mm selon l'essence et l'humidité du bois à la pose."
        />
        <Nombre
          label="Pertes de coupe"
          valeur={e.perte}
          onChange={maj('perte')}
          unite="%"
          aide="Appliquées aux lames et aux lambourdes."
        />
      </Saisie>

      <Saisie titre="Structure">
        <Nombre
          label="Entraxe des lambourdes"
          valeur={e.entraxe}
          onChange={maj('entraxe')}
          unite="cm"
          aide="40 cm en lames de 21 mm, 50 cm au maximum en lames de 27 mm et plus."
        />
        <Nombre
          label="Longueur d'une lambourde"
          valeur={e.lambourdeLongueur}
          onChange={maj('lambourdeLongueur')}
          unite="m"
        />
        <Bascule
          label="Lambourdes doublées aux aboutages"
          valeur={e.doubler}
          options={OPTIONS_DOUBLER}
          onChange={maj('doubler')}
        />
        <Nombre
          label="Entraxe des plots"
          valeur={e.entraxePlots}
          onChange={maj('entraxePlots')}
          unite="cm"
          aide="Le long de chaque lambourde ; 60 cm en lambourde courante."
        />
      </Saisie>

      <Saisie titre="Prix et main-d'œuvre">
        <Nombre label="Lames" valeur={e.prixLame} onChange={maj('prixLame')} unite="€ HT/ml" />
        <Nombre
          label="Lambourdes"
          valeur={e.prixLambourde}
          onChange={maj('prixLambourde')}
          unite="€ HT/ml"
        />
        <Nombre label="Plot réglable" valeur={e.prixPlot} onChange={maj('prixPlot')} unite="€ HT" />
        <Nombre
          label="Vis inox par boîte"
          valeur={e.visParBoite}
          onChange={maj('visParBoite')}
          unite="vis"
          pas={1}
        />
        <Nombre
          label="Boîte de vis inox"
          valeur={e.prixBoiteVis}
          onChange={maj('prixBoiteVis')}
          unite="€ HT"
        />
        <Nombre
          label="Géotextile"
          valeur={e.prixGeotextile}
          onChange={maj('prixGeotextile')}
          unite="€ HT/m²"
        />
        <Nombre
          label="Temps de pose"
          valeur={e.rendement}
          onChange={maj('rendement')}
          unite="h/m²"
          aide="Structure et platelage. 0 = main-d'œuvre non comptée."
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
          label="Lames à commander"
          valeur={fmt(s.lames, 0)}
          unite="lames"
          note={`${fmt(s.surface)} m² de terrasse, ${fmt(s.rangees, 0)} rangées`}
        />
        <Chiffre
          label="Coût total HT"
          valeur={euro(s.coutTotal)}
          note={`soit ${euro(s.prixAuM2)} par m²`}
        />

        <SchemaPlan e={e} s={s} />

        <Ligne
          label="Lames"
          valeur={`${fmt(s.mlLames, 1)} ml, soit ${fmt(s.m2Lames, 1)} m² commandés`}
        />
        <Ligne
          label="Lignes de lambourdes"
          valeur={
            s.lignesDoublees > 0
              ? `${fmt(s.lignesLambourdes, 0)} + ${fmt(s.lignesDoublees, 0)} doublées`
              : fmt(s.lignesLambourdes, 0)
          }
        />
        <Ligne
          label="Lambourdes à commander"
          valeur={`${fmt(s.lambourdes, 0)} pièces (${fmt(s.mlLambourdes, 1)} ml)`}
        />
        <Ligne
          label="Plots réglables"
          valeur={`${fmt(s.plots, 0)} (${fmt(s.plotsParLigne, 0)} par lambourde)`}
        />
        <Ligne
          label="Vis inox"
          valeur={`${fmt(s.vis, 0)} (${fmt(s.boitesVis, 0)} boîtes)`}
        />
        <Ligne label="Géotextile" valeur={`${fmt(s.geotextile, 1)} m²`} />
        <Ligne label="Fourniture des lames" valeur={euro(s.coutLames)} />
        <Ligne label="Fourniture des lambourdes" valeur={euro(s.coutLambourdes)} />
        <Ligne label="Plots, vis et géotextile" valeur={euro(s.coutPlots + s.coutVis + s.coutGeotextile)} />
        <Ligne label="Total fournitures HT" valeur={euro(s.coutFournitures)} fort />
        {s.heures > 0 && (
          <>
            <Ligne label="Temps de pose" valeur={`${fmt(s.heures, 1)} h`} />
            <Ligne label="Main-d'œuvre HT" valeur={euro(s.coutMainOeuvre)} />
          </>
        )}

        {s.entraxeTropGrand && (
          <Note>
            Attention : un entraxe de {fmt(pos(e.entraxe), 0)} cm est trop grand pour des lames de{' '}
            {fmt(pos(e.lameEpaisseur), 0)} mm. Restez à {s.entraxeMaxConseille} cm au maximum, ou
            suivez la préconisation du fabricant si elle est plus stricte.
          </Note>
        )}
        <Note>
          Les lambourdes sont perpendiculaires aux lames : une à chaque extrémité, puis une à chaque
          entraxe. Les vis sont comptées à 2 par lame et par croisement avec une lambourde.
        </Note>
        <Note>
          Aux aboutages, les joints sont supposés décalés une rangée sur deux, ce qui donne deux
          lignes de lambourdes doublées par raccord ; elles reçoivent leurs propres plots. Le
          géotextile est majoré de 10 % pour les recouvrements.
        </Note>
        <Note>
          Lames et lambourdes sont arrondies à la pièce entière supérieure et chiffrées à la
          longueur commerciale achetée. Bandeaux de rive, quincaillerie de structure et préparation
          du sol ne sont pas compris.
        </Note>
      </Resultats>
    </PageCalc>
  );
}
