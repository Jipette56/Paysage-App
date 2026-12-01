// Accueil : la liste des projets.
import { Link, useNavigate } from 'react-router-dom';
import type { Projet, TypeProjet } from '../lib/types';
import {
  creerProjet,
  dupliquerProjet,
  supprimerProjet,
  useProjets,
  useReglages,
} from '../lib/store';
import { chiffrer } from '../lib/chiffrage';
import Plan, { diametreMaxDe, fenetreDe } from '../composants/Plan';
import { euro, fmt } from '../composants/Calc';

function Vignette({ projet }: { projet: Projet }) {
  // Pour une haie, on ne montre que le début du linéaire : l'ensemble serait illisible.
  const fenetre =
    projet.type === 'haie'
      ? { x: -0.5, y: -1.5, largeur: Math.min(projet.haie.longueur, 8) + 1, hauteur: projet.haie.largeurBande + 3 }
      : fenetreDe(projet.forme, 0.4);
  return (
    <Plan
      forme={projet.forme}
      plantes={projet.plantes}
      fenetre={fenetre}
      diametreMax={diametreMaxDe(projet)}
      grille={false}
      etiquettes={false}
      echelle={false}
      titre={`Aperçu de ${projet.nom}`}
    />
  );
}

export default function Accueil() {
  const projets = useProjets();
  const reglages = useReglages();
  const naviguer = useNavigate();
  const creer = (type: TypeProjet) => naviguer(`/projets/${creerProjet(type).id}/lieu`);

  return (
    <div className="page">
      <div className="rangee" style={{ alignItems: 'flex-end', marginBottom: 8 }}>
        <div>
          <h1>Vos projets</h1>
          <p className="chapo" style={{ marginBottom: 0 }}>
            Dessinez le massif ou la haie à l'échelle : les plantes se placent, se comptent et le
            prix de vente se calcule avec vos paramètres.
          </p>
        </div>
        <span className="pousse" />
        <button type="button" className="btn principal" onClick={() => creer('massif')}>
          + Nouveau massif
        </button>
        <button type="button" className="btn" onClick={() => creer('haie')}>
          + Nouvelle haie
        </button>
      </div>

      {projets.length === 0 ? (
        <div className="vide" style={{ marginTop: 24 }}>
          <p>
            Aucun projet pour l'instant. Créez votre premier massif : comptez quelques minutes du
            dessin au prix de vente.
          </p>
          <button type="button" className="btn principal" onClick={() => creer('massif')}>
            Créer un massif
          </button>
        </div>
      ) : (
        <div className="projets" style={{ marginTop: 24 }}>
          {projets.map((p) => {
            const c = chiffrer(p, reglages);
            return (
              <article className="carte projet-carte" key={p.id}>
                <Link to={`/projets/${p.id}/lieu`} className="projet-vignette" aria-hidden tabIndex={-1}>
                  <Vignette projet={p} />
                </Link>
                <div className="projet-corps">
                  <div className="rangee">
                    <span className="badge">{p.type === 'massif' ? 'Massif' : 'Haie'}</span>
                    <span className="discret">
                      modifié le {new Date(p.modifieLe).toLocaleDateString('fr-FR')}
                    </span>
                  </div>
                  <h3>
                    <Link className="titre" to={`/projets/${p.id}/lieu`}>
                      {p.nom || 'Projet sans nom'}
                    </Link>
                  </h3>
                  <div className="discret">
                    {p.client && <>{p.client} · </>}
                    {p.type === 'haie' ? `${fmt(p.haie.longueur, 1)} m` : `${fmt(c.surface, 1)} m²`} ·{' '}
                    {c.nombrePlantes} plants
                  </div>
                  <div>
                    <strong>{c.nombrePlantes > 0 ? euro(c.prixVenteHT) + ' HT' : 'Non chiffré'}</strong>
                  </div>
                  <div className="rangee" style={{ marginTop: 'auto', paddingTop: 8 }}>
                    <Link className="btn petit principal" to={`/projets/${p.id}/lieu`}>
                      Ouvrir
                    </Link>
                    <button
                      type="button"
                      className="btn petit"
                      onClick={() => {
                        const copie = dupliquerProjet(p.id);
                        if (copie) naviguer(`/projets/${copie.id}/lieu`);
                      }}
                    >
                      Dupliquer
                    </button>
                    <button
                      type="button"
                      className="btn petit danger"
                      onClick={() => {
                        if (window.confirm(`Supprimer définitivement « ${p.nom} » ?`)) supprimerProjet(p.id);
                      }}
                    >
                      Supprimer
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
