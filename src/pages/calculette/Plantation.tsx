// Plantation en nombre : combien de plants pour une surface donnée.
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

export type ModePlantation = 'distance' | 'densite';
export type Disposition = 'carre' | 'quinconce';

export interface EntreesPlantation {
  /** Surface à planter, en m². */
  surface: number;
  /** Donnée connue : l'écartement ou la densité. */
  mode: ModePlantation;
  /** Distance entre deux plants voisins, en cm (mode « distance »). */
  distance: number;
  /** Densité de plantation, en plants/m² (mode « densité »). */
  densite: number;
  disposition: Disposition;
  /** Marge pour pertes et remplacements, en %. */
  perte: number;
  /** Prix d'achat d'un plant, en € HT. */
  prixUnitaire: number;
}

export interface SortiesPlantation {
  /** Densité obtenue, en plants/m² (NaN si l'écartement est nul). */
  densite: number;
  /** Distance entre plants, en cm (NaN si la densité est nulle). */
  distance: number;
  /** Distance entre deux rangs, en cm. */
  interligne: number;
  /** Plants strictement nécessaires, sans marge. */
  plantsNets: number;
  /** Plants à commander, marge comprise. */
  plantsACommander: number;
  /** Plants de marge compris dans la commande. */
  plantsDeMarge: number;
  /** Budget de fourniture, en € HT. */
  budget: number;
}

export const DEFAUTS_PLANTATION: EntreesPlantation = {
  surface: 20,
  mode: 'distance',
  distance: 40,
  densite: 7,
  disposition: 'quinconce',
  perte: 5,
  prixUnitaire: 3.2,
};

/** sin 60° : rapport entre l'interligne et l'écartement en quinconce. */
export const SIN60 = Math.sqrt(3) / 2;

/** Ramène une saisie à un nombre positif ou nul. */
const pos = (n: number): number => (Number.isFinite(n) && n > 0 ? n : 0);

/** Arrondi à l'unité supérieure, insensible aux erreurs de virgule flottante. */
const plafond = (n: number): number => (Number.isFinite(n) && n > 0 ? Math.ceil(n - 1e-9) : 0);

const avecUnite = (n: number, unite: string, decimales = 2): string =>
  Number.isFinite(n) ? `${fmt(n, decimales)} ${unite}` : '—';

/**
 * Chaque plant occupe e² en carré et e² × sin 60° en quinconce
 * (e = distance entre plants) : la densité est l'inverse de cette surface.
 */
export function calculerPlantation(e: EntreesPlantation): SortiesPlantation {
  const surface = pos(e.surface);
  const k = e.disposition === 'quinconce' ? SIN60 : 1;

  let densite: number;
  let distanceM: number;
  if (e.mode === 'densite') {
    densite = pos(e.densite);
    distanceM = densite > 0 ? Math.sqrt(1 / (densite * k)) : NaN;
  } else {
    distanceM = pos(e.distance) / 100;
    densite = distanceM > 0 ? 1 / (distanceM * distanceM * k) : NaN;
  }

  const connu = Number.isFinite(densite);
  const plantsNets = connu ? plafond(surface * densite) : NaN;
  const plantsACommander = connu ? plafond(surface * densite * (1 + pos(e.perte) / 100)) : NaN;

  return {
    densite,
    distance: distanceM * 100,
    interligne: distanceM * 100 * k,
    plantsNets,
    plantsACommander,
    plantsDeMarge: plantsACommander - plantsNets,
    budget: plantsACommander * pos(e.prixUnitaire),
  };
}

/** Largeurs réelles représentées par le schéma, en mètres. */
const FENETRES = [0.25, 0.5, 1, 2, 5, 10, 20, 50];

/** Vue de dessus du motif de plantation, à l'échelle de l'écartement. */
function SchemaPlantation(props: { distance: number; disposition: Disposition }) {
  const d = props.distance / 100;
  if (!Number.isFinite(d) || d <= 0) return null;

  const quinconce = props.disposition === 'quinconce';
  // Fenêtre choisie pour montrer entre 4 et 12 plants par rang.
  const largeur = Math.min(FENETRES.find((f) => f >= 4 * d) ?? 4 * d, 12 * d);
  const X0 = 10;
  const Y0 = 10;
  const L = 300;
  const H = 150;
  const pas = (d * L) / largeur;
  const pasRang = quinconce ? pas * SIN60 : pas;
  const r = Math.max(2, Math.min(pas * 0.3, 14));

  const points: { x: number; y: number }[] = [];
  for (let rang = 0; rang < 40; rang++) {
    const y = Y0 + pas / 2 + rang * pasRang;
    if (y + r > Y0 + H) break;
    const decalage = quinconce && rang % 2 === 1 ? pas / 2 : 0;
    for (let col = 0; col < 40; col++) {
      const x = X0 + pas / 2 + decalage + col * pas;
      if (x + r > X0 + L) break;
      points.push({ x, y });
    }
  }

  // Maille élémentaire : un triangle équilatéral en quinconce, un carré en lignes.
  const ax = X0 + pas / 2;
  const ay = Y0 + pas / 2;
  const maille = quinconce
    ? `${ax},${ay} ${ax + pas},${ay} ${ax + pas / 2},${ay + pasRang}`
    : `${ax},${ay} ${ax + pas},${ay} ${ax + pas},${ay + pas} ${ax},${ay + pas}`;

  const description = quinconce
    ? `Plantation en quinconce, ${fmt(props.distance, 1)} cm entre plants`
    : `Plantation en lignes, ${fmt(props.distance, 1)} cm entre plants`;

  return (
    <div className="schema">
      <svg viewBox="0 0 320 200" width="100%" role="img" aria-label={description}>
        <rect
          x={X0}
          y={Y0}
          width={L}
          height={H}
          rx={4}
          fill="var(--fond)"
          stroke="var(--trait)"
        />
        {points.map((p, i) => (
          <circle
            key={i}
            cx={p.x}
            cy={p.y}
            r={r}
            fill="var(--vert-clair)"
            stroke="var(--vert)"
            strokeWidth={1.5}
          />
        ))}
        <polygon
          points={maille}
          fill="none"
          stroke="var(--accent)"
          strokeWidth={1.5}
          strokeDasharray="4 3"
        />
        <line x1={X0} y1={182} x2={X0 + pas} y2={182} stroke="var(--encre)" strokeWidth={1.5} />
        <line x1={X0} y1={177} x2={X0} y2={187} stroke="var(--encre)" strokeWidth={1.5} />
        <line
          x1={X0 + pas}
          y1={177}
          x2={X0 + pas}
          y2={187}
          stroke="var(--encre)"
          strokeWidth={1.5}
        />
        <text x={X0 + pas + 8} y={186} fontSize={11} fill="var(--encre)">
          {fmt(props.distance, 1)} cm
        </text>
        <text x={X0 + L} y={186} fontSize={11} textAnchor="end" fill="var(--encre)">
          vue de {fmt(largeur, 2)} m de large
        </text>
      </svg>
    </div>
  );
}

export default function Plantation() {
  const [e, setE] = useMemo2<EntreesPlantation>('calc-plantation', DEFAUTS_PLANTATION);
  const maj =
    <K extends keyof EntreesPlantation>(cle: K) =>
    (v: EntreesPlantation[K]) =>
      setE((p) => ({ ...p, [cle]: v }));

  const s = calculerPlantation(e);
  const quinconce = e.disposition === 'quinconce';

  return (
    <PageCalc
      titre="Plantation en nombre"
      intro="Nombre de plants pour un massif, un talus ou un couvre-sol, à partir de l'écartement ou de la densité de plantation."
    >
      <Saisie titre="Surface et écartement">
        <Nombre label="Surface à planter" valeur={e.surface} onChange={maj('surface')} unite="m²" />
        <Bascule<ModePlantation>
          label="Donnée connue"
          valeur={e.mode}
          options={[
            { valeur: 'distance', label: 'Écartement' },
            { valeur: 'densite', label: 'Densité' },
          ]}
          onChange={maj('mode')}
        />
        {e.mode === 'distance' ? (
          <Nombre
            label="Distance entre plants"
            valeur={e.distance}
            onChange={maj('distance')}
            unite="cm"
            aide="Couvre-sols : 25 à 35 cm. Vivaces : 35 à 50 cm. Arbustes : 80 à 150 cm."
          />
        ) : (
          <Nombre
            label="Densité de plantation"
            valeur={e.densite}
            onChange={maj('densite')}
            unite="plants/m²"
            aide="Couvre-sols : 8 à 12. Vivaces : 5 à 9. Arbustes : 1 à 2."
          />
        )}
        <Bascule<Disposition>
          label="Disposition"
          valeur={e.disposition}
          options={[
            { valeur: 'quinconce', label: 'Quinconce' },
            { valeur: 'carre', label: 'Lignes (carré)' },
          ]}
          onChange={maj('disposition')}
        />
      </Saisie>

      <Saisie titre="Marge et prix">
        <Nombre
          label="Pertes et remplacements"
          valeur={e.perte}
          onChange={maj('perte')}
          unite="%"
          aide="Casse au transport, reprise, regarnissage."
        />
        <Nombre
          label="Prix unitaire du plant"
          valeur={e.prixUnitaire}
          onChange={maj('prixUnitaire')}
          unite="€ HT"
        />
      </Saisie>

      <Resultats>
        <Chiffre
          label="Plants à commander"
          valeur={fmt(s.plantsACommander, 0)}
          unite="plants"
          note={
            Number.isFinite(s.plantsDeMarge) && s.plantsDeMarge > 0
              ? `dont ${fmt(s.plantsDeMarge, 0)} de marge (${fmt(pos(e.perte), 1)} %)`
              : undefined
          }
        />
        <Chiffre label="Budget fourniture" valeur={euro(s.budget)} unite="HT" />
        <Ligne label="Plants nécessaires, hors marge" valeur={fmt(s.plantsNets, 0)} />
        <Ligne label="Densité" valeur={avecUnite(s.densite, 'plants/m²')} />
        <Ligne label="Distance entre plants" valeur={avecUnite(s.distance, 'cm', 1)} />
        <Ligne label="Distance entre rangs" valeur={avecUnite(s.interligne, 'cm', 1)} />
        <SchemaPlantation distance={s.distance} disposition={e.disposition} />
        <Note>
          {quinconce
            ? "En quinconce, les plants forment des triangles équilatéraux : les rangs sont espacés de 0,866 fois la distance entre plants, soit 15 % de plants en plus qu'en carré pour le même écartement."
            : 'En lignes, chaque plant occupe un carré dont le côté est la distance entre plants : les rangs ont le même espacement que les plants.'}{' '}
          Le calcul porte sur la surface pleine, sans retrait en bordure ; le nombre de plants est
          arrondi à l'unité supérieure.
        </Note>
      </Resultats>
    </PageCalc>
  );
}
