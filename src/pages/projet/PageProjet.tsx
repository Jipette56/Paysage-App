// Le parcours d'un projet, étape par étape.
import { Link, useNavigate, useParams } from 'react-router-dom';
import type { Projet } from '../../lib/types';
import { majProjet, useProjet } from '../../lib/store';
import { DEPARTEMENTS, departement } from '../../data/departements';
import { CONTEXTES, EXPOSITIONS, SOLS, STYLES } from '../../lib/libelles';
import { TYPES_HAIE } from '../../lib/composition';
import EtapeDessin from './EtapeDessin';
import EtapeComposition from './EtapeComposition';
import EtapePlan from './EtapePlan';
import EtapeChiffrage from './EtapeChiffrage';
import EtapeDocuments from './EtapeDocuments';

export interface PropsEtape {
  projet: Projet;
}

const ETAPES = [
  { cle: 'lieu', titre: 'Lieu' },
  { cle: 'dessin', titre: 'Dessin' },
  { cle: 'contexte', titre: 'Contexte' },
  { cle: 'composition', titre: 'Composition' },
  { cle: 'plan', titre: 'Plan' },
  { cle: 'chiffrage', titre: 'Chiffrage' },
  { cle: 'documents', titre: 'Documents' },
] as const;

function Tuiles<T extends string>(props: {
  options: { valeur: T; label: string; description: string }[];
  valeur: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="tuiles">
      {props.options.map((o) => (
        <button
          key={o.valeur}
          type="button"
          className={'tuile' + (o.valeur === props.valeur ? ' actif' : '')}
          aria-pressed={o.valeur === props.valeur}
          onClick={() => props.onChange(o.valeur)}
        >
          <strong>{o.label}</strong>
          <span>{o.description}</span>
        </button>
      ))}
    </div>
  );
}

function EtapeLieu({ projet }: PropsEtape) {
  const d = departement(projet.departement);
  return (
    <div className="carte">
      <h2>Le projet et son lieu</h2>
      <div className="champs">
        <label className="champ">
          <span className="champ-label">Nom du projet</span>
          <input
            type="text"
            value={projet.nom}
            onChange={(e) => majProjet(projet.id, { nom: e.target.value })}
          />
        </label>
        <label className="champ">
          <span className="champ-label">Client</span>
          <input
            type="text"
            value={projet.client}
            onChange={(e) => majProjet(projet.id, { client: e.target.value })}
          />
        </label>
        <label className="champ">
          <span className="champ-label">Adresse du chantier</span>
          <input
            type="text"
            value={projet.adresse}
            onChange={(e) => majProjet(projet.id, { adresse: e.target.value })}
          />
        </label>
        <label className="champ">
          <span className="champ-label">Département</span>
          <select
            value={projet.departement}
            onChange={(e) => majProjet(projet.id, { departement: e.target.value })}
          >
            <option value="">— Choisir —</option>
            {DEPARTEMENTS.map((x) => (
              <option key={x.code} value={x.code}>
                {x.code} · {x.nom}
              </option>
            ))}
          </select>
          <span className="champ-aide">
            {d
              ? `Froid de référence : ${d.froid} °C. Les végétaux plus frileux sont écartés.`
              : 'Sans département, le froid de référence est de -15 °C.'}
          </span>
        </label>
        <label className="champ large">
          <span className="champ-label">Notes</span>
          <textarea
            value={projet.notes}
            placeholder="Accès, arrosage, souhaits du client…"
            onChange={(e) => majProjet(projet.id, { notes: e.target.value })}
          />
        </label>
      </div>
    </div>
  );
}

function EtapeContexte({ projet }: PropsEtape) {
  return (
    <>
      {projet.type === 'massif' && (
        <div className="carte">
          <h2>Où se trouve le massif ?</h2>
          <Tuiles
            options={CONTEXTES}
            valeur={projet.contexte}
            onChange={(contexte) => majProjet(projet.id, { contexte })}
          />
        </div>
      )}
      <div className="carte">
        <h2>Exposition</h2>
        <Tuiles
          options={EXPOSITIONS}
          valeur={projet.exposition}
          onChange={(exposition) => majProjet(projet.id, { exposition })}
        />
      </div>
      <div className="carte">
        <h2>Sol</h2>
        <Tuiles options={SOLS} valeur={projet.sol} onChange={(sol) => majProjet(projet.id, { sol })} />
      </div>
      {projet.type === 'massif' ? (
        <div className="carte">
          <h2>Style recherché</h2>
          <Tuiles
            options={STYLES}
            valeur={projet.style}
            onChange={(style) => majProjet(projet.id, { style })}
          />
        </div>
      ) : (
        <div className="carte">
          <h2>Type de haie</h2>
          <Tuiles
            options={TYPES_HAIE}
            valeur={projet.haie.type}
            onChange={(type) => majProjet(projet.id, (p) => ({ haie: { ...p.haie, type } }))}
          />
        </div>
      )}
    </>
  );
}

export default function PageProjet() {
  const { id, etape } = useParams();
  const naviguer = useNavigate();
  const projet = useProjet(id);

  if (!projet) {
    return (
      <div className="page">
        <h1>Projet introuvable</h1>
        <p className="chapo">
          Ce projet n'existe pas dans ce navigateur. Les projets sont enregistrés sur l'appareil qui
          les a créés.
        </p>
        <Link className="btn principal" to="/">
          Retour aux projets
        </Link>
      </div>
    );
  }

  const index = Math.max(
    0,
    ETAPES.findIndex((e) => e.cle === etape),
  );
  const courante = ETAPES[index].cle;
  const aller = (i: number) => {
    naviguer(`/projets/${projet.id}/${ETAPES[i].cle}`);
    window.scrollTo({ top: 0 });
  };

  return (
    <div className="page">
      <p className="fil">
        <Link to="/">Projets</Link> <span aria-hidden>›</span>{' '}
        {projet.type === 'massif' ? 'Massif' : 'Haie'}
      </p>
      <h1>{projet.nom || 'Projet sans nom'}</h1>

      <nav className="etapes" aria-label="Étapes du projet">
        {ETAPES.map((e, i) => (
          <button
            key={e.cle}
            type="button"
            className={i === index ? 'actif' : ''}
            aria-current={i === index ? 'step' : undefined}
            onClick={() => aller(i)}
          >
            <span className="numero">{i + 1}</span>
            {e.cle === 'dessin' && projet.type === 'haie' ? 'Dimensions' : e.titre}
          </button>
        ))}
      </nav>

      {courante === 'lieu' && <EtapeLieu projet={projet} />}
      {courante === 'dessin' && <EtapeDessin projet={projet} />}
      {courante === 'contexte' && <EtapeContexte projet={projet} />}
      {courante === 'composition' && <EtapeComposition projet={projet} />}
      {courante === 'plan' && <EtapePlan projet={projet} />}
      {courante === 'chiffrage' && <EtapeChiffrage projet={projet} />}
      {courante === 'documents' && <EtapeDocuments projet={projet} />}

      <div className="pied-etape">
        <button type="button" className="btn" disabled={index === 0} onClick={() => aller(index - 1)}>
          ← Étape précédente
        </button>
        {index < ETAPES.length - 1 && (
          <button type="button" className="btn principal" onClick={() => aller(index + 1)}>
            {ETAPES[index + 1].titre} →
          </button>
        )}
      </div>
    </div>
  );
}
