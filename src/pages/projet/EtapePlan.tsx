// Étape « Plan » : chaque plante à sa place, déplaçable à la main.
import { useEffect, useMemo, useState } from 'react';
import type { OptionsPlan, PlantePlacee, Point, Projet } from '../../lib/types';
import { majProjet } from '../../lib/store';
import { codesPlantes, plante as chercherPlante } from '../../lib/composition';
import { MAX_PLANTES, MODES, especesDePalette, genererPlan } from '../../lib/placement';
import { dansPolygone, identifiant } from '../../lib/geometrie';
import Plan, { diametreMaxDe, tronconsHaie } from '../../composants/Plan';
import { Pastille } from './EtapeComposition';
import type { PropsEtape } from './PageProjet';

const ORIENTATIONS = [
  { valeur: 0, label: 'En haut du plan' },
  { valeur: 90, label: 'À droite' },
  { valeur: 180, label: 'En bas' },
  { valeur: 270, label: 'À gauche' },
];
const ORIENTATIONS_RUBANS = [
  { valeur: 0, label: 'Horizontaux' },
  { valeur: 30, label: 'En biais léger' },
  { valeur: 45, label: 'En diagonale' },
  { valeur: 90, label: 'Verticaux' },
  { valeur: 135, label: 'Diagonale inverse' },
];

export function plantesGenerees(projet: Projet, options: OptionsPlan): PlantePlacee[] {
  return genererPlan({
    forme: projet.forme,
    especes: especesDePalette(projet.palette, chercherPlante),
    mode: projet.type === 'haie' ? 'lineaire' : options.mode,
    densite: options.densite,
    orientation: options.orientation,
    graine: options.graine,
    haie: projet.type === 'haie' ? projet.haie : undefined,
  });
}

/** Ordre de la légende : la palette d'abord, puis les plantes ajoutées à la main. */
export function idsDuPlan(projet: Projet): string[] {
  const ids = projet.palette.map((l) => l.planteId);
  for (const p of projet.plantes) if (!ids.includes(p.planteId)) ids.push(p.planteId);
  return ids;
}

export default function EtapePlan({ projet }: PropsEtape) {
  const estHaie = projet.type === 'haie';
  const [selection, setSelection] = useState<Set<string>>(new Set());
  const [brouillon, setBrouillon] = useState<PlantePlacee[] | null>(null);
  const [ajout, setAjout] = useState<string>('');
  const plantes = brouillon ?? projet.plantes;

  const generer = (modif: Partial<OptionsPlan> = {}) => {
    const plan = { ...projet.plan, ...modif };
    setSelection(new Set());
    setBrouillon(null);
    majProjet(projet.id, { plan, plantes: plantesGenerees(projet, plan) });
  };

  // À l'arrivée sur l'étape, le plan se génère tout seul s'il n'existe pas encore.
  useEffect(() => {
    if (projet.plantes.length === 0 && projet.palette.length > 0) generer();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projet.id]);

  const supprimerSelection = () => {
    if (selection.size === 0) return;
    majProjet(projet.id, { plantes: projet.plantes.filter((p) => !selection.has(p.id)) });
    setSelection(new Set());
  };

  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      const cible = e.target as HTMLElement | null;
      if (cible && ['INPUT', 'SELECT', 'TEXTAREA'].includes(cible.tagName)) return;
      if (e.key === 'Delete' || e.key === 'Backspace') supprimerSelection();
      if (e.key === 'Escape') {
        setSelection(new Set());
        setAjout('');
      }
    };
    window.addEventListener('keydown', touche);
    return () => window.removeEventListener('keydown', touche);
  });

  const ids = idsDuPlan(projet);
  const codes = useMemo(() => codesPlantes(ids), [ids.join('|')]); // eslint-disable-line react-hooks/exhaustive-deps
  const parEspece = new Map<string, number>();
  for (const p of plantes) parEspece.set(p.planteId, (parEspece.get(p.planteId) ?? 0) + 1);
  const absentes = projet.palette.filter((l) => l.part > 0 && !parEspece.has(l.planteId));

  const commun = {
    forme: projet.forme,
    plantes,
    codes,
    selection,
    diametreMax: diametreMaxDe(projet),
    onSelection: (id: string | null, cumul: boolean) => {
      if (id === null) return setSelection(new Set());
      setSelection((s) => {
        if (!cumul) return s.has(id) && s.size > 1 ? s : new Set([id]);
        const suivante = new Set(s);
        if (suivante.has(id)) suivante.delete(id);
        else suivante.add(id);
        return suivante;
      });
    },
    onDeplacer: (id: string, p: Point) => {
      // Une plante ne sort pas du massif.
      if (!estHaie && !dansPolygone(p, projet.forme)) return;
      setBrouillon((b) => (b ?? projet.plantes).map((x) => (x.id === id ? { ...x, ...p } : x)));
    },
    onLacher: () => {
      if (brouillon) majProjet(projet.id, { plantes: brouillon });
      setBrouillon(null);
    },
    onClicVide: ajout
      ? (p: Point) => {
          if (!estHaie && !dansPolygone(p, projet.forme)) return;
          majProjet(projet.id, {
            plantes: [
              ...projet.plantes,
              {
                id: 'm' + identifiant(),
                planteId: ajout,
                x: Math.round(p.x * 100) / 100,
                y: Math.round(p.y * 100) / 100,
              },
            ],
          });
        }
      : undefined,
  };

  if (projet.palette.length === 0) {
    return (
      <div className="vide">
        <p>Le plan se construit à partir de la palette : choisissez d'abord vos végétaux à l'étape « Composition ».</p>
      </div>
    );
  }

  return (
    <div className="atelier">
      <div className="carte">
        <div className="rangee" style={{ marginBottom: 12 }}>
          <h2 style={{ margin: 0 }}>Plan de plantation</h2>
          <span className="badge">{plantes.length} plants</span>
          <span className="pousse" />
          {selection.size > 0 && (
            <button type="button" className="btn petit danger" onClick={supprimerSelection}>
              Supprimer {selection.size > 1 ? `les ${selection.size} plantes` : 'la plante'}
            </button>
          )}
          <button
            type="button"
            className="btn petit principal"
            onClick={() => generer({ graine: projet.plan.graine + 1 })}
          >
            {estHaie ? 'Changer le motif' : 'Régénérer'}
          </button>
        </div>
        {absentes.length > 0 && (
          <p className="avis">
            La palette a changé depuis ce plan :{' '}
            {absentes.length > 1
              ? `${absentes.length} végétaux ne sont pas encore placés.`
              : "un végétal n'est pas encore placé."}{' '}
            <button type="button" className="btn petit" onClick={() => generer()}>
              Refaire le plan
            </button>
          </p>
        )}
        {plantes.length >= MAX_PLANTES && (
          <p className="avis alerte">
            Le plan est limité à {MAX_PLANTES} plantes. Pour une très grande surface, découpez le
            projet en plusieurs massifs.
          </p>
        )}
        {estHaie ? (
          tronconsHaie(projet.haie.longueur, projet.haie.largeurBande).map((f, i) => (
            <div className="plan-cadre" key={i}>
              <Plan {...commun} fenetre={f} titre={`Plan de la haie, tronçon ${i + 1}`} />
            </div>
          ))
        ) : (
          <div className="plan-cadre">
            <Plan {...commun} />
          </div>
        )}
        <p className="discret" style={{ marginTop: 10, marginBottom: 0 }}>
          Glissez une plante pour la déplacer. Cliquez pour la sélectionner (Maj + clic pour en
          sélectionner plusieurs), puis « Suppr » pour la retirer.{' '}
          {estHaie
            ? 'Chaque cercle est à la largeur de plantation.'
            : 'Chaque cercle est au diamètre adulte.'}{' '}
          Les quantités et le prix suivent le plan.
        </p>
      </div>

      <div>
        {!estHaie && (
          <div className="carte">
            <h2>Répartition</h2>
            <div className="tuiles" style={{ gridTemplateColumns: '1fr' }}>
              {MODES.map((m) => (
                <button
                  key={m.valeur}
                  type="button"
                  className={'tuile' + (projet.plan.mode === m.valeur ? ' actif' : '')}
                  aria-pressed={projet.plan.mode === m.valeur}
                  onClick={() => generer({ mode: m.valeur })}
                >
                  <strong>{m.label}</strong>
                  <span>{m.description}</span>
                </button>
              ))}
            </div>
            <div className="champs" style={{ marginTop: 14, gridTemplateColumns: '1fr' }}>
              <label className="champ">
                <span className="champ-label">
                  Densité : {Math.round(projet.plan.densite * 100)} %
                </span>
                <input
                  type="range"
                  min={0.6}
                  max={1.6}
                  step={0.1}
                  value={projet.plan.densite}
                  onChange={(e) => generer({ densite: Number(e.target.value) })}
                />
                <span className="champ-aide">
                  100 % : les plantes se rejoignent à l'âge adulte. Plus serré, l'effet est plus
                  rapide.
                </span>
              </label>
              {(projet.plan.mode === 'etage' || projet.plan.mode === 'rubans') && (
                <label className="champ">
                  <span className="champ-label">
                    {projet.plan.mode === 'etage' ? 'Le fond du massif est…' : 'Sens des rubans'}
                  </span>
                  <select
                    value={projet.plan.orientation}
                    onChange={(e) => generer({ orientation: Number(e.target.value) })}
                  >
                    {(projet.plan.mode === 'etage' ? ORIENTATIONS : ORIENTATIONS_RUBANS).map((o) => (
                      <option key={o.valeur} value={o.valeur}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
          </div>
        )}

        <div className="carte">
          <h2>Légende et quantités</h2>
          <table className="tableau">
            <tbody>
              {ids.map((id) => {
                const p = chercherPlante(id);
                if (!p) return null;
                return (
                  <tr key={id}>
                    <td style={{ width: 30 }}>
                      <strong>{codes.get(id)}</strong>
                    </td>
                    <td>
                      <span className="rangee" style={{ gap: 8, flexWrap: 'nowrap' }}>
                        <Pastille p={p} taille={18} />
                        <span className="nom-latin" style={{ fontSize: '0.88rem' }}>
                          {p.nomLatin}
                        </span>
                      </span>
                    </td>
                    <td className="num">{parEspece.get(id) ?? 0}</td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={2}>Total</td>
                <td className="num">{plantes.length}</td>
              </tr>
            </tfoot>
          </table>
        </div>

        <div className="carte">
          <h2>Ajouter une plante à la main</h2>
          <select value={ajout} onChange={(e) => setAjout(e.target.value)} aria-label="Plante à ajouter">
            <option value="">— Choisir un végétal —</option>
            {ids.map((id) => (
              <option key={id} value={id}>
                {codes.get(id)} · {chercherPlante(id)?.nomLatin}
              </option>
            ))}
          </select>
          <p className="discret" style={{ marginTop: 8, marginBottom: 0 }}>
            {ajout
              ? 'Cliquez sur le plan à chaque endroit où poser cette plante. Échap pour arrêter.'
              : 'Choisissez un végétal de la palette, puis cliquez sur le plan.'}
          </p>
        </div>
      </div>
    </div>
  );
}
