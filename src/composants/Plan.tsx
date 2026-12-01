// Le plan de plantation, dessiné à l'échelle en SVG.
// Les coordonnées du projet sont en mètres ; le dessin travaille en centimètres.
import { useRef } from 'react';
import type { Plante, PlantePlacee, Point, Projet } from '../lib/types';
import { boite } from '../lib/geometrie';
import { plante as chercherPlante } from '../lib/composition';
import { diametre } from '../lib/placement';

export interface Fenetre {
  x: number;
  y: number;
  largeur: number;
  hauteur: number;
}

/** Cadre du dessin autour d'une forme, avec une marge en mètres. */
export function fenetreDe(forme: Point[], marge = 0.6): Fenetre {
  const b = boite(forme);
  return {
    x: b.minX - marge,
    y: b.minY - marge,
    largeur: Math.max(1, b.largeur + marge * 2),
    hauteur: Math.max(1, b.hauteur + marge * 2),
  };
}

/** Découpe une haie en tronçons, pour qu'un long linéaire reste lisible. */
export function tronconsHaie(longueur: number, largeurBande: number, pas = 12): Fenetre[] {
  const troncons: Fenetre[] = [];
  const marge = 0.5;
  // Tous les tronçons ont la même largeur : l'échelle reste la même d'une ligne à l'autre.
  const portee = Math.min(pas, Math.max(1, longueur));
  for (let x = 0; x < longueur - 0.01; x += pas) {
    troncons.push({
      x: x - marge,
      y: -marge - 0.3,
      largeur: portee + marge * 2,
      hauteur: largeurBande + marge * 2 + 0.6,
    });
  }
  return troncons.length > 0 ? troncons : [fenetreDe([{ x: 0, y: 0 }], 1)];
}

/**
 * En haie, les sujets sont taillés : on les dessine à l'espacement de
 * plantation, pas à leur envergure d'arbre libre.
 */
export function diametreMaxDe(projet: Pick<Projet, 'type' | 'haie'>): number | undefined {
  return projet.type === 'haie' ? Math.max(0.4, projet.haie.espacement * 1.1) : undefined;
}

export function couleurPlante(p: Plante): { fond: string; bord: string } {
  return { fond: p.couleurFleur || p.couleurFeuillage, bord: p.couleurFeuillage };
}

interface Props {
  forme: Point[];
  plantes: PlantePlacee[];
  codes?: Map<string, string>;
  fenetre?: Fenetre;
  grille?: boolean;
  /** Affiche le code de chaque plante. */
  etiquettes?: boolean;
  echelle?: boolean;
  selection?: Set<string>;
  onSelection?: (id: string | null, cumul: boolean) => void;
  onDeplacer?: (id: string, p: Point) => void;
  /** Fin d'un déplacement à la souris ou au doigt. */
  onLacher?: () => void;
  /** Clic sur une zone vide du plan. */
  onClicVide?: (p: Point) => void;
  titre?: string;
  /** Diamètre maximal dessiné, en mètres (haies). */
  diametreMax?: number;
}

const CM = 100;

export default function Plan(props: Props) {
  const svg = useRef<SVGSVGElement>(null);
  const glisse = useRef<{ id: string; bouge: boolean } | null>(null);
  const f = props.fenetre ?? fenetreDe(props.forme);
  const interactif = Boolean(props.onDeplacer || props.onSelection);
  const diam = (p: Plante) => Math.min(diametre(p), props.diametreMax ?? Infinity);

  const versMetres = (e: { clientX: number; clientY: number }): Point | null => {
    const el = svg.current;
    const m = el?.getScreenCTM();
    if (!el || !m) return null;
    const pt = el.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const r = pt.matrixTransform(m.inverse());
    return { x: r.x / CM, y: r.y / CM };
  };

  const lignes: JSX.Element[] = [];
  if (props.grille !== false) {
    for (let x = Math.ceil(f.x); x <= f.x + f.largeur; x++) {
      lignes.push(
        <line
          key={'v' + x}
          x1={x * CM}
          x2={x * CM}
          y1={f.y * CM}
          y2={(f.y + f.hauteur) * CM}
          stroke="#e4ddcd"
          strokeWidth={x % 5 === 0 ? 1.6 : 0.7}
          vectorEffect="non-scaling-stroke"
        />,
      );
    }
    for (let y = Math.ceil(f.y); y <= f.y + f.hauteur; y++) {
      lignes.push(
        <line
          key={'h' + y}
          y1={y * CM}
          y2={y * CM}
          x1={f.x * CM}
          x2={(f.x + f.largeur) * CM}
          stroke="#e4ddcd"
          strokeWidth={y % 5 === 0 ? 1.6 : 0.7}
          vectorEffect="non-scaling-stroke"
        />,
      );
    }
  }

  const visibles = props.plantes.filter(
    (p) => p.x >= f.x - 1 && p.x <= f.x + f.largeur + 1 && p.y >= f.y - 1 && p.y <= f.y + f.hauteur + 1,
  );
  // Les grands sujets dessous, les petits dessus : tout reste cliquable.
  const tries = visibles
    .map((pl) => ({ pl, fiche: chercherPlante(pl.planteId) }))
    .filter((v): v is { pl: PlantePlacee; fiche: Plante } => Boolean(v.fiche))
    .sort((a, b) => diam(b.fiche) - diam(a.fiche));

  const barre = f.largeur > 30 ? 5 : f.largeur > 8 ? 2 : 1;
  const barreX = (f.x + 0.25) * CM;
  const barreY = (f.y + f.hauteur - 0.25) * CM;
  const corpsTexte = Math.max(9, Math.min(f.largeur, f.hauteur * 4) * 1.5);

  return (
    <svg
      ref={svg}
      viewBox={`${f.x * CM} ${f.y * CM} ${f.largeur * CM} ${f.hauteur * CM}`}
      role="img"
      aria-label={props.titre ?? 'Plan de plantation'}
      style={{ cursor: props.onClicVide ? 'crosshair' : undefined }}
      onPointerMove={(e) => {
        const g = glisse.current;
        if (!g || !props.onDeplacer) return;
        const p = versMetres(e);
        if (!p) return;
        g.bouge = true;
        props.onDeplacer(g.id, { x: Math.round(p.x * 100) / 100, y: Math.round(p.y * 100) / 100 });
      }}
      onPointerUp={() => {
        if (glisse.current?.bouge) props.onLacher?.();
        glisse.current = null;
      }}
      onPointerLeave={() => {
        if (glisse.current?.bouge) props.onLacher?.();
        glisse.current = null;
      }}
      onClick={(e) => {
        if (e.target !== e.currentTarget && (e.target as Element).closest('[data-plante]')) return;
        const p = versMetres(e);
        if (props.onClicVide && p) props.onClicVide(p);
        else props.onSelection?.(null, false);
      }}
    >
      {lignes}
      {props.forme.length >= 3 && (
        <polygon
          points={props.forme.map((p) => `${p.x * CM},${p.y * CM}`).join(' ')}
          fill="#ebe4d0"
          fillOpacity={0.75}
          stroke="#6b5d3f"
          strokeWidth={2}
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      )}
      {tries.map(({ pl, fiche }) => {
        const c = couleurPlante(fiche);
        const rayon = diam(fiche) * 50 * 0.92;
        const choisi = props.selection?.has(pl.id);
        const code = props.codes?.get(pl.planteId);
        // Même une petite plante garde son code, en plus petit.
        const taille = Math.max(corpsTexte * 0.5, Math.min(rayon * 0.9, corpsTexte));
        return (
          <g
            key={pl.id}
            data-plante={pl.id}
            style={{ cursor: interactif ? 'grab' : undefined }}
            onPointerDown={(e) => {
              if (!interactif) return;
              e.stopPropagation();
              (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
              glisse.current = { id: pl.id, bouge: false };
              props.onSelection?.(pl.id, e.shiftKey || e.metaKey || e.ctrlKey);
            }}
          >
            <circle
              cx={pl.x * CM}
              cy={pl.y * CM}
              r={rayon}
              fill={c.bord}
              fillOpacity={0.5}
              stroke={choisi ? '#c2622b' : c.bord}
              strokeWidth={choisi ? 3 : 1.2}
              vectorEffect="non-scaling-stroke"
            />
            {/* Le feuillage en couronne, la couleur de floraison au cœur. */}
            {fiche.couleurFleur && (
              <circle cx={pl.x * CM} cy={pl.y * CM} r={rayon * 0.62} fill={c.fond} fillOpacity={0.85} />
            )}
            <circle cx={pl.x * CM} cy={pl.y * CM} r={Math.min(2.5, rayon / 3)} fill="#1b2925" />
            {props.etiquettes !== false && code && taille >= 5 && (
              <text
                x={pl.x * CM}
                y={pl.y * CM - Math.min(2.5, rayon / 3) - taille * 0.25}
                fontSize={taille}
                textAnchor="middle"
                fontWeight={700}
                fill="#1b2925"
                stroke="#fff"
                strokeWidth={taille * 0.18}
                paintOrder="stroke"
                pointerEvents="none"
              >
                {code}
              </text>
            )}
          </g>
        );
      })}
      {props.echelle !== false && (
        <g pointerEvents="none">
          <rect
            x={barreX - 6}
            y={barreY - corpsTexte * 1.5}
            width={barre * CM + 12}
            height={corpsTexte * 1.5 + 8}
            fill="#fff"
            fillOpacity={0.8}
            rx={4}
          />
          <line
            x1={barreX}
            x2={barreX + barre * CM}
            y1={barreY}
            y2={barreY}
            stroke="#1b2925"
            strokeWidth={3}
            vectorEffect="non-scaling-stroke"
          />
          <text x={barreX} y={barreY - corpsTexte * 0.4} fontSize={corpsTexte} fill="#1b2925">
            {barre} m
          </text>
        </g>
      )}
    </svg>
  );
}
