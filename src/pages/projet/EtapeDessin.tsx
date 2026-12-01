// Étape « Dessin » : la forme du massif à l'échelle, ou les dimensions de la haie.
import { useRef, useState } from 'react';
import type { Point } from '../../lib/types';
import { majProjet } from '../../lib/store';
import {
  aire,
  arrondi,
  boite,
  distance,
  ellipse,
  haricot,
  perimetre,
  rectangle,
} from '../../lib/geometrie';
import { Nombre, fmt } from '../../composants/Calc';
import type { PropsEtape } from './PageProjet';

const CM = 100;
const PAS = 0.1;
const accroche = (n: number) => Math.round(n / PAS) * PAS;

type Gabarit = 'rectangle' | 'ellipse' | 'haricot';

function EditeurForme(props: { forme: Point[]; onChange: (f: Point[]) => void }) {
  const svg = useRef<SVGSVGElement>(null);
  const [trace, setTrace] = useState<Point[] | null>(null);
  const [choisi, setChoisi] = useState<number | null>(null);
  const glisse = useRef<number | null>(null);
  const b0 = boite(props.forme);
  const [dims, setDims] = useState({
    longueur: arrondi(b0.largeur || 6, 2),
    largeur: arrondi(b0.hauteur || 3, 2),
  });

  const points = trace ?? props.forme;
  const b = boite(points.length > 0 ? points : [{ x: 0, y: 0 }]);
  // En tracé libre, la zone de travail reste large pour laisser de la place.
  const zone = trace
    ? {
        x: Math.min(-1, b.minX - 2),
        y: Math.min(-1, b.minY - 2),
        largeur: Math.max(14, b.largeur + 4),
        hauteur: Math.max(9, b.hauteur + 4),
      }
    : { x: b.minX - 1, y: b.minY - 1, largeur: b.largeur + 2, hauteur: b.hauteur + 2 };
  if (trace) {
    zone.largeur = Math.max(zone.largeur, b.maxX + 2 - zone.x);
    zone.hauteur = Math.max(zone.hauteur, b.maxY + 2 - zone.y);
  }

  const versMetres = (e: { clientX: number; clientY: number }): Point | null => {
    const el = svg.current;
    const m = el?.getScreenCTM();
    if (!el || !m) return null;
    const pt = el.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const r = pt.matrixTransform(m.inverse());
    return { x: arrondi(accroche(r.x / CM), 2), y: arrondi(accroche(r.y / CM), 2) };
  };

  const appliquerGabarit = (g: Gabarit, longueur: number, largeur: number) => {
    if (!(longueur > 0) || !(largeur > 0)) return;
    setTrace(null);
    setChoisi(null);
    props.onChange(
      g === 'rectangle'
        ? rectangle(longueur, largeur)
        : g === 'ellipse'
          ? ellipse(longueur, largeur)
          : haricot(longueur, largeur),
    );
  };

  const terminer = () => {
    if (trace && trace.length >= 3) {
      props.onChange(trace);
      const bb = boite(trace);
      setDims({ longueur: arrondi(bb.largeur, 2), largeur: arrondi(bb.hauteur, 2) });
    }
    setTrace(null);
  };

  const editable = !trace && props.forme.length <= 16;
  const rayonPoignee = Math.max(7, zone.largeur * 0.9);
  const corps = Math.max(11, zone.largeur * 1.5);
  const lignes: JSX.Element[] = [];
  for (let x = Math.ceil(zone.x); x <= zone.x + zone.largeur; x++) {
    lignes.push(
      <line
        key={'v' + x}
        x1={x * CM}
        x2={x * CM}
        y1={zone.y * CM}
        y2={(zone.y + zone.hauteur) * CM}
        stroke="#e4ddcd"
        strokeWidth={x % 5 === 0 ? 1.6 : 0.7}
        vectorEffect="non-scaling-stroke"
      />,
    );
  }
  for (let y = Math.ceil(zone.y); y <= zone.y + zone.hauteur; y++) {
    lignes.push(
      <line
        key={'h' + y}
        y1={y * CM}
        y2={y * CM}
        x1={zone.x * CM}
        x2={(zone.x + zone.largeur) * CM}
        stroke="#e4ddcd"
        strokeWidth={y % 5 === 0 ? 1.6 : 0.7}
        vectorEffect="non-scaling-stroke"
      />,
    );
  }

  return (
    <div className="atelier">
      <div className="carte">
        <div className="rangee sans-impression" style={{ marginBottom: 12 }}>
          <h2 style={{ margin: 0 }}>{trace ? 'Tracé libre' : 'Forme du massif'}</h2>
          <span className="pousse" />
          {trace ? (
            <>
              <button
                type="button"
                className="btn petit"
                disabled={trace.length === 0}
                onClick={() => setTrace(trace.slice(0, -1))}
              >
                Annuler le dernier point
              </button>
              <button
                type="button"
                className="btn petit principal"
                disabled={trace.length < 3}
                onClick={terminer}
              >
                Terminer le tracé
              </button>
              <button type="button" className="btn petit" onClick={() => setTrace(null)}>
                Abandonner
              </button>
            </>
          ) : (
            <button type="button" className="btn petit" onClick={() => setTrace([])}>
              Dessiner à main levée
            </button>
          )}
        </div>
        {trace && (
          <p className="avis">
            Cliquez pour poser chaque angle du massif (accroche tous les 10 cm). Recliquez sur le
            premier point, ou sur « Terminer le tracé », pour fermer la forme.
          </p>
        )}
        <div className="plan-cadre">
          <svg
            ref={svg}
            viewBox={`${zone.x * CM} ${zone.y * CM} ${zone.largeur * CM} ${zone.hauteur * CM}`}
            style={{ cursor: trace ? 'crosshair' : undefined }}
            role="img"
            aria-label="Dessin du massif à l'échelle"
            onClick={(e) => {
              if (!trace) return;
              const p = versMetres(e);
              if (!p) return;
              if (trace.length >= 3 && distance(p, trace[0]) <= 0.25) {
                terminer();
                return;
              }
              setTrace([...trace, p]);
            }}
            onPointerMove={(e) => {
              if (glisse.current === null || trace) return;
              const p = versMetres(e);
              if (!p) return;
              const i = glisse.current;
              props.onChange(props.forme.map((q, k) => (k === i ? p : q)));
            }}
            onPointerUp={() => (glisse.current = null)}
            onPointerLeave={() => (glisse.current = null)}
          >
            {lignes}
            {points.length >= 2 && (
              <polygon
                points={points.map((p) => `${p.x * CM},${p.y * CM}`).join(' ')}
                fill={trace ? 'none' : '#dfeae2'}
                fillOpacity={0.8}
                stroke="#1d4d43"
                strokeWidth={2.5}
                strokeDasharray={trace ? '6 5' : undefined}
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
            )}
            {/* Cotes de chaque côté, quand la forme est un polygone simple. */}
            {points.length >= 2 &&
              points.length <= 16 &&
              points.map((p, i) => {
                const q = points[(i + 1) % points.length];
                if (trace && i === points.length - 1) return null;
                const l = distance(p, q);
                if (l < 0.3) return null;
                return (
                  <text
                    key={'c' + i}
                    x={((p.x + q.x) / 2) * CM}
                    y={((p.y + q.y) / 2) * CM - corps * 0.4}
                    fontSize={corps}
                    textAnchor="middle"
                    fill="#1b2925"
                    stroke="#fff"
                    strokeWidth={corps * 0.25}
                    paintOrder="stroke"
                    pointerEvents="none"
                  >
                    {fmt(l, 2)} m
                  </text>
                );
              })}
            {editable &&
              props.forme.map((p, i) => {
                const q = props.forme[(i + 1) % props.forme.length];
                return (
                  <g
                    key={'m' + i}
                    style={{ cursor: 'copy' }}
                    onClick={(e) => {
                      e.stopPropagation();
                      const milieu = { x: arrondi((p.x + q.x) / 2, 2), y: arrondi((p.y + q.y) / 2, 2) };
                      const suivante = [...props.forme];
                      suivante.splice(i + 1, 0, milieu);
                      props.onChange(suivante);
                      setChoisi(i + 1);
                    }}
                  >
                    <title>Ajouter un point sur ce côté</title>
                    <circle
                      cx={((p.x + q.x) / 2) * CM}
                      cy={((p.y + q.y) / 2) * CM}
                      r={rayonPoignee * 0.7}
                      fill="#fff"
                      stroke="#8a988f"
                      strokeWidth={1.2}
                      strokeDasharray="3 3"
                      vectorEffect="non-scaling-stroke"
                    />
                  </g>
                );
              })}
            {(trace ?? (editable ? props.forme : [])).map((p, i) => (
              <circle
                key={'p' + i}
                cx={p.x * CM}
                cy={p.y * CM}
                r={rayonPoignee}
                fill={choisi === i && !trace ? '#c2622b' : '#1d4d43'}
                stroke="#fff"
                strokeWidth={2}
                vectorEffect="non-scaling-stroke"
                style={{ cursor: trace ? 'crosshair' : 'move' }}
                onPointerDown={(e) => {
                  if (trace) return;
                  e.stopPropagation();
                  (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
                  glisse.current = i;
                  setChoisi(i);
                }}
              />
            ))}
          </svg>
        </div>
        <div className="mesures">
          <div className="mesure">
            <span>Surface</span>
            <strong>{fmt(aire(props.forme), 2)} m²</strong>
          </div>
          <div className="mesure">
            <span>Périmètre</span>
            <strong>{fmt(perimetre(props.forme), 2)} m</strong>
          </div>
          <div className="mesure">
            <span>Emprise</span>
            <strong>
              {fmt(b0.largeur, 2)} × {fmt(b0.hauteur, 2)} m
            </strong>
          </div>
        </div>
      </div>

      <div>
        <div className="carte">
          <h2>Forme rapide</h2>
          <div className="champs">
            <Nombre
              label="Longueur"
              unite="m"
              valeur={dims.longueur}
              onChange={(longueur) => setDims({ ...dims, longueur })}
            />
            <Nombre
              label="Largeur"
              unite="m"
              valeur={dims.largeur}
              onChange={(largeur) => setDims({ ...dims, largeur })}
            />
          </div>
          <div className="rangee" style={{ marginTop: 12 }}>
            {(
              [
                ['rectangle', 'Rectangle'],
                ['ellipse', 'Ovale'],
                ['haricot', 'Haricot'],
              ] as [Gabarit, string][]
            ).map(([g, nom]) => (
              <button
                key={g}
                type="button"
                className="btn petit"
                onClick={() => appliquerGabarit(g, dims.longueur, dims.largeur)}
              >
                {nom}
              </button>
            ))}
          </div>
          <p className="discret" style={{ marginTop: 12, marginBottom: 0 }}>
            Saisissez les dimensions puis choisissez une forme. Vous pouvez ensuite déplacer les
            angles à la souris, en ajouter sur un côté, ou tout redessiner à main levée.
          </p>
        </div>
        {editable && choisi !== null && props.forme[choisi] && (
          <div className="carte">
            <h2>Point sélectionné</h2>
            <div className="champs">
              <Nombre
                label="X"
                unite="m"
                min={-1000}
                valeur={props.forme[choisi].x}
                onChange={(x) =>
                  props.onChange(props.forme.map((q, k) => (k === choisi ? { ...q, x } : q)))
                }
              />
              <Nombre
                label="Y"
                unite="m"
                min={-1000}
                valeur={props.forme[choisi].y}
                onChange={(y) =>
                  props.onChange(props.forme.map((q, k) => (k === choisi ? { ...q, y } : q)))
                }
              />
            </div>
            <button
              type="button"
              className="btn petit danger"
              style={{ marginTop: 12 }}
              disabled={props.forme.length <= 3}
              onClick={() => {
                props.onChange(props.forme.filter((_, k) => k !== choisi));
                setChoisi(null);
              }}
            >
              Supprimer ce point
            </button>
          </div>
        )}
        {!trace && props.forme.length > 16 && (
          <p className="avis" style={{ marginTop: 16 }}>
            Forme courbe : modifiez ses dimensions ci-dessus, ou redessinez-la à main levée pour
            déplacer chaque angle.
          </p>
        )}
      </div>
    </div>
  );
}

export default function EtapeDessin({ projet }: PropsEtape) {
  if (projet.type === 'massif') {
    return (
      <EditeurForme
        forme={projet.forme}
        // La forme change : les plantes déjà posées ne sont plus à leur place.
        onChange={(forme) => majProjet(projet.id, { forme, plantes: [] })}
      />
    );
  }

  const h = projet.haie;
  const maj = (modif: Partial<typeof h>) => {
    const haie = { ...h, ...modif };
    majProjet(projet.id, {
      haie,
      forme: rectangle(Math.max(0.5, haie.longueur), Math.max(0.3, haie.largeurBande)),
      plantes: [],
    });
  };
  const parRang = Math.max(0, Math.floor(h.longueur / Math.max(0.2, h.espacement)));
  return (
    <div className="carte">
      <h2>Dimensions de la haie</h2>
      <div className="champs">
        <Nombre label="Longueur" unite="m" valeur={h.longueur} onChange={(longueur) => maj({ longueur })} />
        <Nombre
          label="Largeur de la bande plantée"
          unite="m"
          valeur={h.largeurBande}
          onChange={(largeurBande) => maj({ largeurBande })}
          aide="Sert au calcul de la préparation du sol et du paillage."
        />
        <Nombre
          label="Distance entre deux plants"
          unite="m"
          valeur={h.espacement}
          onChange={(espacement) => maj({ espacement })}
          aide="De 0,6 à 0,8 m pour une haie taillée, 1 m et plus pour une haie libre."
        />
        <div className="champ">
          <span className="champ-label">Nombre de rangs</span>
          <div className="bascule" role="group" aria-label="Nombre de rangs">
            {([1, 2] as const).map((r) => (
              <button
                key={r}
                type="button"
                className={h.rangs === r ? 'actif' : ''}
                aria-pressed={h.rangs === r}
                onClick={() => maj({ rangs: r })}
              >
                {r === 1 ? 'Un rang' : 'Deux rangs en quinconce'}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="mesures">
        <div className="mesure">
          <span>Plants</span>
          <strong>{fmt(parRang * h.rangs, 0)}</strong>
        </div>
        <div className="mesure">
          <span>Surface préparée</span>
          <strong>{fmt(h.longueur * h.largeurBande, 2)} m²</strong>
        </div>
      </div>
    </div>
  );
}
