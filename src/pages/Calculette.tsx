// La Calculette : les calculs du quotidien, sans créer de projet.
import { ComponentType, LazyExoticComponent, lazy } from 'react';
import { Link } from 'react-router-dom';

interface Calculateur {
  chemin: string;
  titre: string;
  resume: string;
  Composant: LazyExoticComponent<ComponentType>;
}

export const CALCULATEURS: Calculateur[] = [
  {
    chemin: 'plantation',
    titre: 'Plantation en nombre',
    resume: 'Espacement ou densité : le nombre de plants, en lignes ou en quinconce.',
    Composant: lazy(() => import('./calculette/Plantation')),
  },
  {
    chemin: 'paillage',
    titre: 'Paillage',
    resume: 'Surface et épaisseur : volume, sacs et big-bags.',
    Composant: lazy(() => import('./calculette/Paillage')),
  },
  {
    chemin: 'terrassement',
    titre: 'Terrassement',
    resume: 'Déblai, foisonnement, évacuation et remblai couche par couche.',
    Composant: lazy(() => import('./calculette/Terrassement')),
  },
  {
    chemin: 'densite',
    titre: 'Densité & conversions',
    resume: 'm³, litres, tonnes : la conversion selon le matériau.',
    Composant: lazy(() => import('./calculette/Densite')),
  },
  {
    chemin: 'gazon',
    titre: 'Gazon',
    resume: 'Semis ou rouleaux : semences, plaques, terre et engrais.',
    Composant: lazy(() => import('./calculette/Gazon')),
  },
  {
    chemin: 'beton',
    titre: 'Béton & scellement',
    resume: 'Dalle ou poteaux : volume à gâcher et nombre de sacs.',
    Composant: lazy(() => import('./calculette/Beton')),
  },
  {
    chemin: 'paves',
    titre: 'Pavés & dallage',
    resume: 'Nombre de pavés ou de dalles, chutes, lit de pose et fondation.',
    Composant: lazy(() => import('./calculette/Paves')),
  },
  {
    chemin: 'bordures',
    titre: 'Bordures',
    resume: 'Éléments, béton de pose et poids pour un linéaire.',
    Composant: lazy(() => import('./calculette/Bordures')),
  },
  {
    chemin: 'terrasse',
    titre: 'Terrasse bois',
    resume: 'Lames, lambourdes, plots et visserie pour une terrasse.',
    Composant: lazy(() => import('./calculette/Terrasse')),
  },
  {
    chemin: 'cloture',
    titre: 'Clôture',
    resume: 'Panneaux ou grillage, poteaux, scellements et temps de pose.',
    Composant: lazy(() => import('./calculette/Cloture')),
  },
  {
    chemin: 'escalier',
    titre: 'Escalier paysager',
    resume: 'Marches, hauteur et giron pour un escalier confortable.',
    Composant: lazy(() => import('./calculette/Escalier')),
  },
  {
    chemin: 'transport',
    titre: 'Transport',
    resume: 'Rotations, temps, coût et CO₂ pour évacuer ou livrer.',
    Composant: lazy(() => import('./calculette/Transport')),
  },
  {
    chemin: 'tva',
    titre: 'TVA paysagiste',
    resume: 'HT, TVA et TTC selon le taux de la prestation.',
    Composant: lazy(() => import('./calculette/Tva')),
  },
];

export default function Calculette() {
  return (
    <div className="page">
      <h1>Calculette</h1>
      <p className="chapo">
        Treize calculs du quotidien. Le résultat se met à jour pendant la saisie, et chaque outil
        retient vos dernières valeurs sur cet appareil.
      </p>
      <div className="liste-calc">
        {CALCULATEURS.map((c) => (
          <Link key={c.chemin} to={`/calculette/${c.chemin}`}>
            <div className="carte">
              <h2>{c.titre}</h2>
              <p className="discret" style={{ margin: 0 }}>
                {c.resume}
              </p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
