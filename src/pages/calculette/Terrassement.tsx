// Terrassement : déblais, foisonnement, rotations de camion et couches de remblai.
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

export type CleSol = 'terre' | 'argile' | 'sable' | 'grave' | 'roche';

export interface Sol {
  cle: CleSol;
  label: string;
  /** Coefficient de foisonnement : volume foisonné / volume en place. */
  foisonnement: number;
  /** Masse volumique du sol en place, en t/m³. */
  densite: number;
}

export const SOLS: Sol[] = [
  { cle: 'terre', label: 'Terre végétale', foisonnement: 1.25, densite: 1.5 },
  { cle: 'argile', label: 'Argile / terre argileuse', foisonnement: 1.3, densite: 1.8 },
  { cle: 'sable', label: 'Sable', foisonnement: 1.1, densite: 1.7 },
  { cle: 'grave', label: 'Grave / terrain caillouteux', foisonnement: 1.15, densite: 1.9 },
  { cle: 'roche', label: 'Roche', foisonnement: 1.5, densite: 2.5 },
];

export function trouverSol(cle: string): Sol {
  return SOLS.find((s) => s.cle === cle) ?? SOLS[0];
}

export type CleRemblai = 'aucune' | 'grave' | 'toutvenant' | 'sable' | 'gravier' | 'terre';

export interface MateriauRemblai {
  cle: CleRemblai;
  label: string;
  /** Volume foisonné à commander pour 1 m³ compacté en place. */
  coefficient: number;
  /** Masse volumique en vrac, en t/m³. */
  densite: number;
  /** Prix indicatif livré, en € HT par m³ foisonné. */
  prixM3: number;
  /** Épaisseur usuelle une fois compacté, en cm. */
  epaisseur: number;
}

export const MATERIAUX_REMBLAI: MateriauRemblai[] = [
  { cle: 'aucune', label: '— Aucune —', coefficient: 1, densite: 0, prixM3: 0, epaisseur: 0 },
  { cle: 'grave', label: 'Grave 0/31,5', coefficient: 1.25, densite: 1.8, prixM3: 45, epaisseur: 20 },
  {
    cle: 'toutvenant',
    label: 'Tout-venant 0/80',
    coefficient: 1.2,
    densite: 1.7,
    prixM3: 35,
    epaisseur: 25,
  },
  {
    cle: 'sable',
    label: 'Sable (lit de pose)',
    coefficient: 1.1,
    densite: 1.6,
    prixM3: 55,
    epaisseur: 4,
  },
  {
    cle: 'gravier',
    label: 'Gravier / gravillon',
    coefficient: 1.05,
    densite: 1.5,
    prixM3: 60,
    epaisseur: 5,
  },
  { cle: 'terre', label: 'Terre végétale', coefficient: 1.2, densite: 1.3, prixM3: 40, epaisseur: 20 },
];

export function trouverRemblai(cle: string): MateriauRemblai {
  return MATERIAUX_REMBLAI.find((m) => m.cle === cle) ?? MATERIAUX_REMBLAI[0];
}

export interface CoucheRemblai {
  materiau: CleRemblai;
  /** Épaisseur finie, compactée, en cm. */
  epaisseur: number;
  /** Volume foisonné à commander pour 1 m³ compacté. */
  coefficient: number;
  /** Masse volumique en vrac, en t/m³. */
  densite: number;
  /** Prix du matériau, en € HT par m³ foisonné. */
  prixM3: number;
}

export interface EntreesTerrassement {
  /** Dimensions de la fouille : longueur et largeur en m, profondeur en cm. */
  longueur: number;
  largeur: number;
  profondeur: number;
  sol: CleSol;
  /** Coefficient de foisonnement du sol (au moins 1). */
  foisonnement: number;
  /** Masse volumique du sol en place, en t/m³. */
  densiteSol: number;
  /** Volume utile de la benne, en m³. */
  capaciteCamion: number;
  /** Prix du terrassement, en € HT par m³ en place. */
  prixTerrassement: number;
  /** Prix de l'évacuation, en € HT par m³ foisonné. */
  prixEvacuation: number;
  /** Jusqu'à trois couches de remblai, du fond de fouille vers la surface. */
  couches: CoucheRemblai[];
}

export interface SortieCouche {
  materiau: CleRemblai;
  label: string;
  /** Épaisseur finie, en cm. */
  epaisseur: number;
  /** Volume en place une fois compacté, en m³. */
  volumeCompacte: number;
  /** Volume foisonné à commander, en m³. */
  volumeACommander: number;
  tonnes: number;
  /** Coût de fourniture, en € HT. */
  cout: number;
}

export interface SortiesTerrassement {
  /** Emprise de la fouille, en m². */
  surface: number;
  /** Volume de déblais en place, en m³. */
  volumeEnPlace: number;
  /** Volume de déblais foisonné, à évacuer, en m³. */
  volumeFoisonne: number;
  /** Coefficient de foisonnement effectivement appliqué. */
  foisonnement: number;
  /** Nombre de rotations de camion (NaN si la capacité est nulle). */
  rotations: number;
  /** Masse des déblais, en tonnes. */
  tonnageDeblais: number;
  /** Couches actives uniquement (matériau choisi et épaisseur non nulle). */
  couches: SortieCouche[];
  /** Épaisseur totale de remblai, en cm. */
  epaisseurRemblai: number;
  /** Hauteur restant libre sous le niveau du terrain, en cm (négative si le remblai dépasse). */
  hauteurLibre: number;
  volumeRemblai: number;
  tonnageRemblai: number;
  coutTerrassement: number;
  coutEvacuation: number;
  coutMateriaux: number;
  /** Coût total, en € HT. */
  coutTotal: number;
}

export const NB_COUCHES = 3;

const COUCHE_VIDE: CoucheRemblai = {
  materiau: 'aucune',
  epaisseur: 0,
  coefficient: 1,
  densite: 0,
  prixM3: 0,
};

const coucheParDefaut = (cle: CleRemblai): CoucheRemblai => {
  const m = trouverRemblai(cle);
  return {
    materiau: m.cle,
    epaisseur: m.epaisseur,
    coefficient: m.coefficient,
    densite: m.densite,
    prixM3: m.prixM3,
  };
};

export const DEFAUTS_TERRASSEMENT: EntreesTerrassement = {
  longueur: 10,
  largeur: 4,
  profondeur: 30,
  sol: 'terre',
  foisonnement: 1.25,
  densiteSol: 1.5,
  capaciteCamion: 8,
  prixTerrassement: 15,
  prixEvacuation: 25,
  couches: [coucheParDefaut('grave'), coucheParDefaut('sable'), COUCHE_VIDE],
};

const pos = (n: number): number => (Number.isFinite(n) && n > 0 ? n : 0);

/** Un coefficient de foisonnement ou de compactage ne descend jamais sous 1. */
const coef = (n: number): number => Math.max(1, pos(n));

const plafond = (n: number): number => (Number.isFinite(n) && n > 0 ? Math.ceil(n - 1e-9) : 0);

const avecUnite = (n: number, unite: string, decimales = 2): string =>
  Number.isFinite(n) ? `${fmt(n, decimales)} ${unite}` : '—';

/** Les trois couches saisies, complétées si l'état mémorisé est incomplet. */
function lireCouches(couches: CoucheRemblai[]): CoucheRemblai[] {
  const liste = Array.isArray(couches) ? couches : [];
  return Array.from({ length: NB_COUCHES }, (_, i) => ({ ...COUCHE_VIDE, ...liste[i] }));
}

/**
 * Déblais : volume en place = L × l × profondeur ; volume foisonné = volume en place × coefficient.
 * Remblais : volume à commander = L × l × épaisseur compactée × coefficient de compactage.
 */
export function calculerTerrassement(e: EntreesTerrassement): SortiesTerrassement {
  const surface = pos(e.longueur) * pos(e.largeur);
  const profondeur = pos(e.profondeur);
  const volumeEnPlace = (surface * profondeur) / 100;
  const foisonnement = coef(e.foisonnement);
  const volumeFoisonne = volumeEnPlace * foisonnement;
  const capacite = pos(e.capaciteCamion);

  const couches: SortieCouche[] = [];
  for (const c of lireCouches(e.couches)) {
    const m = trouverRemblai(c.materiau);
    const epaisseur = pos(c.epaisseur);
    if (m.cle === 'aucune' || epaisseur <= 0) continue;
    const volumeCompacte = (surface * epaisseur) / 100;
    const volumeACommander = volumeCompacte * coef(c.coefficient);
    couches.push({
      materiau: m.cle,
      label: m.label,
      epaisseur,
      volumeCompacte,
      volumeACommander,
      tonnes: volumeACommander * pos(c.densite),
      cout: volumeACommander * pos(c.prixM3),
    });
  }

  const somme = (f: (c: SortieCouche) => number): number => couches.reduce((t, c) => t + f(c), 0);
  const epaisseurRemblai = somme((c) => c.epaisseur);
  const coutTerrassement = volumeEnPlace * pos(e.prixTerrassement);
  const coutEvacuation = volumeFoisonne * pos(e.prixEvacuation);
  const coutMateriaux = somme((c) => c.cout);

  return {
    surface,
    volumeEnPlace,
    volumeFoisonne,
    foisonnement,
    rotations: capacite > 0 ? plafond(volumeFoisonne / capacite) : NaN,
    tonnageDeblais: volumeEnPlace * pos(e.densiteSol),
    couches,
    epaisseurRemblai,
    hauteurLibre: profondeur - epaisseurRemblai,
    volumeRemblai: somme((c) => c.volumeACommander),
    tonnageRemblai: somme((c) => c.tonnes),
    coutTerrassement,
    coutEvacuation,
    coutMateriaux,
    coutTotal: coutTerrassement + coutEvacuation + coutMateriaux,
  };
}

const TEINTES = ['var(--trait)', 'var(--vert-clair)', 'var(--accent)'];

/** Coupe de la fouille : terrain en place, profondeur et couches de remblai empilées. */
function SchemaFouille(props: { profondeur: number; legende: string; couches: SortieCouche[] }) {
  const profondeur = pos(props.profondeur);
  const total = props.couches.reduce((t, c) => t + c.epaisseur, 0);
  const hauteur = Math.max(profondeur, total);
  if (hauteur <= 0) return null;

  const GAUCHE = 60;
  const DROITE = 260;
  const FOND = 160;
  const k = 120 / hauteur;
  const ySol = FOND - profondeur * k;

  let y = FOND;
  const bandes = props.couches.map((c, i) => {
    const h = c.epaisseur * k;
    y -= h;
    return { y, h, texte: `${c.label} · ${fmt(c.epaisseur, 1)} cm`, teinte: TEINTES[i % TEINTES.length] };
  });

  const terrain = `M0,${ySol} H${GAUCHE} V${FOND} H${DROITE} V${ySol} H320 V180 H0 Z`;
  const profil = `M0,${ySol} H${GAUCHE} V${FOND} H${DROITE} V${ySol} H320`;

  return (
    <div className="schema">
      <svg
        viewBox="0 0 320 200"
        width="100%"
        role="img"
        aria-label={`Coupe de la fouille : ${props.legende}`}
      >
        <path d={terrain} fill="var(--sable)" />
        {bandes.map((b, i) => (
          <g key={i}>
            <rect
              x={GAUCHE}
              y={b.y}
              width={DROITE - GAUCHE}
              height={b.h}
              fill={b.teinte}
              fillOpacity={0.55}
              stroke="var(--encre)"
              strokeWidth={0.75}
            />
            {b.h >= 13 && (
              <text
                x={(GAUCHE + DROITE) / 2}
                y={b.y + b.h / 2 + 3.5}
                fontSize={10}
                textAnchor="middle"
                fill="var(--encre)"
              >
                {b.texte}
              </text>
            )}
          </g>
        ))}
        <path d={profil} fill="none" stroke="var(--encre)" strokeWidth={1.5} />
        {profondeur > 0 && (
          <g stroke="var(--vert)" strokeWidth={1.5}>
            <line x1={48} y1={ySol} x2={48} y2={FOND} />
            <line x1={43} y1={ySol} x2={53} y2={ySol} />
            <line x1={43} y1={FOND} x2={53} y2={FOND} />
          </g>
        )}
        {profondeur > 0 && (
          <text
            x={42}
            y={(ySol + FOND) / 2 + 3.5}
            fontSize={10}
            textAnchor="end"
            fill="var(--encre)"
          >
            {fmt(profondeur, 1)} cm
          </text>
        )}
        <text x={160} y={195} fontSize={10} textAnchor="middle" fill="var(--encre)">
          {props.legende}
        </text>
      </svg>
    </div>
  );
}

const TITRES_COUCHES = [
  'Remblai : couche 1 (fond de fouille)',
  'Remblai : couche 2',
  'Remblai : couche 3 (finition)',
];

export default function Terrassement() {
  const [e, setE] = useMemo2<EntreesTerrassement>('calc-terrassement', DEFAUTS_TERRASSEMENT);
  const maj =
    <K extends keyof EntreesTerrassement>(cle: K) =>
    (v: EntreesTerrassement[K]) =>
      setE((p) => ({ ...p, [cle]: v }));

  const sol = trouverSol(e.sol);
  const couches = lireCouches(e.couches);
  const s = calculerTerrassement(e);

  const changerSol = (cle: CleSol) => {
    const n = trouverSol(cle);
    setE((p) => ({ ...p, sol: n.cle, foisonnement: n.foisonnement, densiteSol: n.densite }));
  };

  const majCouche = (i: number, modif: Partial<CoucheRemblai>) =>
    setE((p) => ({
      ...p,
      couches: lireCouches(p.couches).map((c, j) => (j === i ? { ...c, ...modif } : c)),
    }));

  const changerMateriau = (i: number, cle: CleRemblai) => {
    const m = trouverRemblai(cle);
    const actuelle = pos(couches[i].epaisseur);
    majCouche(i, {
      materiau: m.cle,
      epaisseur: m.cle !== 'aucune' && actuelle <= 0 ? m.epaisseur : actuelle,
      coefficient: m.coefficient,
      densite: m.densite,
      prixM3: m.prixM3,
    });
  };

  const legende = `${fmt(pos(e.longueur))} m × ${fmt(pos(e.largeur))} m, ${fmt(s.volumeEnPlace)} m³ en place`;

  return (
    <PageCalc
      titre="Terrassement"
      intro="Volume de déblais en place et foisonné, rotations de camion, puis matériaux de remblai à commander couche par couche, avec le coût total HT."
    >
      <Saisie titre="Fouille">
        <Nombre label="Longueur" valeur={e.longueur} onChange={maj('longueur')} unite="m" />
        <Nombre label="Largeur" valeur={e.largeur} onChange={maj('largeur')} unite="m" />
        <Nombre
          label="Profondeur"
          valeur={e.profondeur}
          onChange={maj('profondeur')}
          unite="cm"
          aide="Profondeur moyenne de décaissement."
        />
      </Saisie>

      <Saisie titre="Sol et évacuation">
        <Choix<CleSol>
          label="Nature du sol"
          valeur={sol.cle}
          options={SOLS.map((n) => ({ valeur: n.cle, label: n.label }))}
          onChange={changerSol}
        />
        <Nombre
          label="Coefficient de foisonnement"
          valeur={e.foisonnement}
          onChange={maj('foisonnement')}
          min={1}
          pas={0.05}
          aide={`Valeur usuelle : ${fmt(sol.foisonnement)}. Volume foisonné pour 1 m³ en place.`}
        />
        <Nombre
          label="Masse volumique en place"
          valeur={e.densiteSol}
          onChange={maj('densiteSol')}
          unite="t/m³"
          aide={`Valeur usuelle : ${fmt(sol.densite)} t/m³.`}
        />
        <Nombre
          label="Capacité du camion"
          valeur={e.capaciteCamion}
          onChange={maj('capaciteCamion')}
          unite="m³"
          aide="Benne 3,5 t : 2 à 3 m³. Camion 19 t : 8 m³. 6×4 : 12 m³."
        />
        <Nombre
          label="Prix du terrassement"
          valeur={e.prixTerrassement}
          onChange={maj('prixTerrassement')}
          unite="€ HT/m³"
          aide="Par m³ en place."
        />
        <Nombre
          label="Prix de l'évacuation"
          valeur={e.prixEvacuation}
          onChange={maj('prixEvacuation')}
          unite="€ HT/m³"
          aide="Par m³ foisonné, transport et mise en décharge."
        />
      </Saisie>

      {couches.map((c, i) => {
        const m = trouverRemblai(c.materiau);
        return (
          <Saisie key={i} titre={TITRES_COUCHES[i]}>
            <Choix<CleRemblai>
              label="Matériau"
              valeur={m.cle}
              options={MATERIAUX_REMBLAI.map((r) => ({ valeur: r.cle, label: r.label }))}
              onChange={(cle) => changerMateriau(i, cle)}
            />
            {m.cle !== 'aucune' && (
              <>
                <Nombre
                  label="Épaisseur compactée"
                  valeur={c.epaisseur}
                  onChange={(n) => majCouche(i, { epaisseur: n })}
                  unite="cm"
                />
                <Nombre
                  label="Coefficient de compactage"
                  valeur={c.coefficient}
                  onChange={(n) => majCouche(i, { coefficient: n })}
                  min={1}
                  pas={0.05}
                  aide={`Usuel : ${fmt(m.coefficient)} m³ foisonné pour 1 m³ compacté.`}
                />
                <Nombre
                  label="Masse volumique en vrac"
                  valeur={c.densite}
                  onChange={(n) => majCouche(i, { densite: n })}
                  unite="t/m³"
                />
                <Nombre
                  label="Prix du matériau"
                  valeur={c.prixM3}
                  onChange={(n) => majCouche(i, { prixM3: n })}
                  unite="€ HT/m³"
                  aide="Par m³ foisonné livré."
                />
              </>
            )}
          </Saisie>
        );
      })}

      <Resultats>
        <Chiffre
          label="Déblais à évacuer"
          valeur={fmt(s.volumeFoisonne, 2)}
          unite="m³ foisonnés"
          note={`${fmt(s.volumeEnPlace, 2)} m³ en place × ${fmt(s.foisonnement)}`}
        />
        <Chiffre label="Coût total" valeur={euro(s.coutTotal)} unite="HT" />

        <Ligne label="Emprise de la fouille" valeur={avecUnite(s.surface, 'm²')} />
        <Ligne label="Volume en place" valeur={avecUnite(s.volumeEnPlace, 'm³')} />
        <Ligne label="Tonnage des déblais" valeur={avecUnite(s.tonnageDeblais, 't')} />
        <Ligne
          label={`Rotations de camion (${fmt(pos(e.capaciteCamion))} m³)`}
          valeur={fmt(s.rotations, 0)}
          fort
        />

        {s.couches.map((c, i) => (
          <Ligne
            key={i}
            label={`${c.label}, ${fmt(c.epaisseur, 1)} cm`}
            valeur={`${avecUnite(c.volumeACommander, 'm³')} · ${avecUnite(c.tonnes, 't')}`}
          />
        ))}
        {s.couches.length > 1 && (
          <Ligne
            label="Total des remblais à commander"
            valeur={`${avecUnite(s.volumeRemblai, 'm³')} · ${avecUnite(s.tonnageRemblai, 't')}`}
            fort
          />
        )}
        {s.couches.length > 0 && (
          <Ligne
            label={s.hauteurLibre >= 0 ? 'Hauteur restant libre' : 'Dépassement du terrain'}
            valeur={avecUnite(Math.abs(s.hauteurLibre), 'cm', 1)}
          />
        )}

        <Ligne label="Terrassement" valeur={`${euro(s.coutTerrassement)} HT`} />
        <Ligne label="Évacuation des déblais" valeur={`${euro(s.coutEvacuation)} HT`} />
        {s.couches.map((c, i) => (
          <Ligne key={i} label={`Fourniture ${c.label}`} valeur={`${euro(c.cout)} HT`} />
        ))}
        <Ligne label="Total HT" valeur={euro(s.coutTotal)} fort />

        <SchemaFouille profondeur={e.profondeur} legende={legende} couches={s.couches} />

        {s.hauteurLibre < 0 && (
          <Note>
            Les couches de remblai totalisent {fmt(s.epaisseurRemblai, 1)} cm pour une fouille de{' '}
            {fmt(pos(e.profondeur), 1)} cm : le fini dépassera le terrain de{' '}
            {fmt(-s.hauteurLibre, 1)} cm.
          </Note>
        )}
        <Note>
          Déblais foisonnés avec un coefficient de {fmt(s.foisonnement)} ({sol.label.toLowerCase()})
          et pesés à {fmt(pos(e.densiteSol))} t/m³ en place. Le nombre de rotations est calculé sur
          le volume de la benne : vérifiez aussi la charge utile du camion.
        </Note>
        <Note>
          Les épaisseurs de remblai sont des épaisseurs finies après compactage ; le volume à
          commander est majoré du coefficient de compactage de chaque matériau. Fouille supposée à
          parois verticales, sans talutage ni surlargeur.
        </Note>
      </Resultats>
    </PageCalc>
  );
}
