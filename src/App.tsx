import { Component, ReactNode, Suspense, lazy } from 'react';
import { Link, NavLink, Route, Routes } from 'react-router-dom';
import { useReglages } from './lib/store';
import Accueil from './pages/Accueil';
import PageProjet from './pages/projet/PageProjet';
import Calculette, { CALCULATEURS } from './pages/Calculette';
import Vegetaux from './pages/Vegetaux';
import PageReglages from './pages/Reglages';

/** Nom affiché tant que l'entreprise n'a pas renseigné le sien. */
export const NOM_APP = 'Paysage App';

const Introuvable = lazy(async () => ({
  default: () => (
    <div className="page">
      <h1>Page introuvable</h1>
      <Link className="btn principal" to="/">
        Retour aux projets
      </Link>
    </div>
  ),
}));

/** Si un écran plante, on le dit au lieu de laisser une page blanche. */
class GardeFou extends Component<{ children: ReactNode }, { erreur: Error | null }> {
  state = { erreur: null as Error | null };
  static getDerivedStateFromError(erreur: Error) {
    return { erreur };
  }
  render() {
    if (!this.state.erreur) return this.props.children;
    return (
      <div className="page">
        <h1>Cet écran a rencontré un problème</h1>
        <p className="chapo">
          Vos projets sont intacts. Rechargez la page ; si le problème revient, téléchargez une
          sauvegarde depuis les réglages et signalez le message ci-dessous.
        </p>
        <p className="avis alerte">{this.state.erreur.message}</p>
        <button type="button" className="btn principal" onClick={() => window.location.reload()}>
          Recharger la page
        </button>
      </div>
    );
  }
}

export default function App() {
  const { entreprise } = useReglages();
  return (
    <>
      <header className="entete">
        <div className="entete-contenu">
          <Link className="marque" to="/">
            {entreprise.logo && <img src={entreprise.logo} alt="" />}
            {entreprise.nom || NOM_APP}
          </Link>
          <nav className="nav" aria-label="Navigation principale">
            <NavLink to="/" end>
              Projets
            </NavLink>
            <NavLink to="/calculette">Calculette</NavLink>
            <NavLink to="/vegetaux">Végétaux</NavLink>
            <NavLink to="/reglages">Réglages</NavLink>
          </nav>
        </div>
      </header>
      <main>
        <GardeFou>
        <Suspense fallback={<div className="page discret">Chargement…</div>}>
          <Routes>
            <Route path="/" element={<Accueil />} />
            <Route path="/projets/:id" element={<PageProjet />} />
            <Route path="/projets/:id/:etape" element={<PageProjet />} />
            <Route path="/calculette" element={<Calculette />} />
            {CALCULATEURS.map((c) => (
              <Route key={c.chemin} path={`/calculette/${c.chemin}`} element={<c.Composant />} />
            ))}
            <Route path="/vegetaux" element={<Vegetaux />} />
            <Route path="/reglages" element={<PageReglages />} />
            <Route path="*" element={<Introuvable />} />
          </Routes>
        </Suspense>
        </GardeFou>
      </main>
    </>
  );
}
