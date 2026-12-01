// Étape « Composition » : la palette de végétaux du projet.
import { useMemo, useState } from 'react';
import type { LignePalette, Plante, TypePlante } from '../../lib/types';
import { PLANTES } from '../../data/plantes';
import { majProjet } from '../../lib/store';
import {
  compatibilite,
  conditionnement,
  froidProjet,
  plante as chercherPlante,
  proposerHaie,
  proposerPalette,
} from '../../lib/composition';
import { effectifs, especesDePalette } from '../../lib/placement';
import { aire } from '../../lib/geometrie';
import { MOIS, ROLES, TYPES_PLANTE, periodeFloraison } from '../../lib/libelles';
import { fmt } from '../../composants/Calc';
import type { PropsEtape } from './PageProjet';

export function Pastille({ p, taille }: { p: Plante; taille?: number }) {
  return (
    <span
      className="pastille"
      style={{
        background: p.couleurFleur || p.couleurFeuillage,
        borderColor: p.couleurFeuillage,
        ...(taille ? { width: taille, height: taille, borderWidth: Math.max(2, taille / 8) } : {}),
      }}
      aria-hidden
    />
  );
}

export function BandeMois({ mois, couleur }: { mois: number[]; couleur: string }) {
  return (
    <span className="mois" aria-hidden>
      {MOIS.map((_, i) => (
        <i key={i} style={mois.includes(i + 1) ? { background: couleur || '#7aa06f' } : undefined} />
      ))}
    </span>
  );
}

export default function EtapeComposition({ projet }: PropsEtape) {
  const [recherche, setRecherche] = useState('');
  const [type, setType] = useState<TypePlante | ''>('');
  const [adaptees, setAdaptees] = useState(true);
  const [variante, setVariante] = useState(1);
  const estHaie = projet.type === 'haie';

  const especes = especesDePalette(projet.palette, chercherPlante);
  const surface = aire(projet.forme);
  const nombres = useMemo(() => {
    if (estHaie) {
      const total =
        Math.floor(projet.haie.longueur / Math.max(0.2, projet.haie.espacement)) * projet.haie.rangs;
      const parts = especes.reduce((s, e) => s + Math.max(0, e.part), 0) || 1;
      return especes.map((e) => Math.round((total * Math.max(0, e.part)) / parts));
    }
    return effectifs(especes, surface, projet.plan.densite);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projet.palette, surface, projet.plan.densite, projet.haie, estHaie]);

  const majPalette = (palette: LignePalette[]) => majProjet(projet.id, { palette });

  const proposer = (graine: number) => {
    const palette = estHaie ? proposerHaie(projet, graine) : proposerPalette(projet, graine);
    // Une nouvelle palette appelle un nouveau plan.
    majProjet(projet.id, { palette, plantes: [] });
    setVariante(graine);
  };

  const dansPalette = new Set(projet.palette.map((l) => l.planteId));
  const catalogue = useMemo(() => {
    const q = recherche
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '');
    return PLANTES.filter((p) => {
      if (estHaie && adaptees && !p.haie) return false;
      if (type && p.type !== type) return false;
      if (adaptees && !compatibilite(p, projet).ok) return false;
      if (!q) return true;
      const texte = (p.nomLatin + ' ' + p.nomCommun)
        .toLowerCase()
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '');
      return texte.includes(q);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recherche, type, adaptees, estHaie, projet.departement, projet.exposition, projet.sol]);

  const moisFleuris = new Set(especes.flatMap((e) => e.plante.floraison));
  const persistants = especes.filter((e) => e.plante.persistance !== 'caduc').length;

  return (
    <div className="atelier">
      <div className="carte">
        <div className="rangee" style={{ marginBottom: 6 }}>
          <h2 style={{ margin: 0 }}>Palette du projet</h2>
          <span className="pousse" />
          <button type="button" className="btn petit principal" onClick={() => proposer(variante + 1)}>
            {projet.palette.length === 0 ? 'Proposer une palette' : 'Autre proposition'}
          </button>
          {projet.palette.length > 0 && (
            <button
              type="button"
              className="btn petit"
              onClick={() => majProjet(projet.id, { palette: [], plantes: [] })}
            >
              Vider
            </button>
          )}
        </div>
        <p className="discret">
          Froid de référence {froidProjet(projet)} °C · exposition {projet.exposition} · sol{' '}
          {projet.sol}
          {estHaie ? '' : ` · ${fmt(surface, 1)} m²`}
        </p>

        {projet.palette.length === 0 ? (
          <div className="vide">
            <p>
              Aucun végétal pour l'instant. Laissez l'application proposer une palette adaptée au
              lieu, ou ajoutez vos végétaux depuis le catalogue.
            </p>
            <button type="button" className="btn principal" onClick={() => proposer(1)}>
              Proposer une palette
            </button>
          </div>
        ) : (
          <>
            <div className="palette">
              {especes.map((e, i) => {
                const p = e.plante;
                const c = compatibilite(p, projet);
                return (
                  <div className="palette-ligne" key={p.id}>
                    <Pastille p={p} />
                    <div>
                      <div>
                        <span className="nom-latin">{p.nomLatin}</span>{' '}
                        <span className="badge sable">{ROLES[p.role]}</span>
                      </div>
                      <div className="discret">
                        {p.nomCommun} · {p.hauteur} × {p.largeur} cm · {conditionnement(p)} ·{' '}
                        {periodeFloraison(p.floraison)}
                      </div>
                      <BandeMois mois={p.floraison} couleur={p.couleurFleur} />
                      {!c.ok && (
                        <div className="badge alerte" style={{ marginTop: 6, textTransform: 'none' }}>
                          Attention : {c.reserves.join(' ; ')}
                        </div>
                      )}
                    </div>
                    <div className="palette-actions">
                      <label className="discret" style={{ textAlign: 'right' }}>
                        {estHaie ? 'Proportion' : 'Part'}
                        <input
                          type="number"
                          min={0}
                          value={e.part}
                          aria-label={`Part de ${p.nomLatin}`}
                          onChange={(ev) =>
                            majPalette(
                              projet.palette.map((l) =>
                                l.planteId === p.id
                                  ? { ...l, part: Math.max(0, Number(ev.target.value) || 0) }
                                  : l,
                              ),
                            )
                          }
                        />
                      </label>
                      <span className="num" style={{ minWidth: 54 }}>
                        <strong>{nombres[i] ?? 0}</strong>
                        <br />
                        <span className="discret">plants</span>
                      </span>
                      <button
                        type="button"
                        className="btn petit danger"
                        aria-label={`Retirer ${p.nomLatin}`}
                        onClick={() =>
                          majProjet(projet.id, {
                            palette: projet.palette.filter((l) => l.planteId !== p.id),
                            plantes: projet.plantes.filter((x) => x.planteId !== p.id),
                          })
                        }
                      >
                        Retirer
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="mesures">
              <div className="mesure">
                <span>Espèces</span>
                <strong>{especes.length}</strong>
              </div>
              <div className="mesure">
                <span>Plants estimés</span>
                <strong>{fmt(nombres.reduce((s, n) => s + n, 0), 0)}</strong>
              </div>
              <div className="mesure">
                <span>Mois fleuris</span>
                <strong>{moisFleuris.size} / 12</strong>
              </div>
              <div className="mesure">
                <span>Persistants</span>
                <strong>
                  {persistants} / {especes.length}
                </strong>
              </div>
            </div>
            <p className="discret" style={{ marginTop: 12, marginBottom: 0 }}>
              {estHaie
                ? 'La proportion règle la fréquence de chaque essence dans le motif répété le long de la haie.'
                : "La part règle la surface donnée à chaque végétal ; le nombre de plants en découle d'après son encombrement adulte. Le compte définitif vient du plan."}
            </p>
          </>
        )}
      </div>

      <div className="carte">
        <h2>Catalogue</h2>
        <div className="champs" style={{ gridTemplateColumns: '1fr' }}>
          <input
            type="search"
            placeholder="Rechercher un végétal…"
            value={recherche}
            aria-label="Rechercher un végétal"
            onChange={(e) => setRecherche(e.target.value)}
          />
          <select
            value={type}
            aria-label="Type de végétal"
            onChange={(e) => setType(e.target.value as TypePlante | '')}
          >
            <option value="">Tous les types</option>
            {Object.entries(TYPES_PLANTE).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
          <label className="case">
            <input type="checkbox" checked={adaptees} onChange={(e) => setAdaptees(e.target.checked)} />
            <span>
              Seulement les végétaux adaptés au lieu{estHaie ? ' et à la haie' : ''}
            </span>
          </label>
        </div>
        <div className="catalogue">
          {catalogue.length === 0 && <p className="discret">Aucun végétal ne correspond.</p>}
          {catalogue.map((p) => (
            <div className="catalogue-ligne" key={p.id}>
              <Pastille p={p} />
              <div>
                <div className="nom-latin">{p.nomLatin}</div>
                <div className="discret">
                  {p.nomCommun} · {TYPES_PLANTE[p.type]} · {p.hauteur} × {p.largeur} cm
                </div>
              </div>
              <button
                type="button"
                className="btn petit"
                disabled={dansPalette.has(p.id)}
                onClick={() => majPalette([...projet.palette, { planteId: p.id, part: estHaie ? 1 : 10 }])}
              >
                {dansPalette.has(p.id) ? 'Ajouté' : 'Ajouter'}
              </button>
            </div>
          ))}
        </div>
        <p className="discret" style={{ marginTop: 10, marginBottom: 0 }}>
          {catalogue.length} végétaux sur {PLANTES.length}
        </p>
      </div>
    </div>
  );
}
