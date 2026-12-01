// La base de végétaux, avec vos prix d'achat.
import { useMemo, useState } from 'react';
import type { Exposition, TypePlante } from '../lib/types';
import { PLANTES } from '../data/plantes';
import { majReglages, useReglages } from '../lib/store';
import { conditionnement } from '../lib/composition';
import { EXPOSITIONS, TYPES_PLANTE, periodeFloraison } from '../lib/libelles';
import { BandeMois, Pastille } from './projet/EtapeComposition';

const sansAccent = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');

export default function Vegetaux() {
  const reglages = useReglages();
  const [recherche, setRecherche] = useState('');
  const [type, setType] = useState<TypePlante | ''>('');
  const [exposition, setExposition] = useState<Exposition | ''>('');
  const [haie, setHaie] = useState(false);

  const liste = useMemo(() => {
    const q = sansAccent(recherche.trim());
    return PLANTES.filter(
      (p) =>
        (!type || p.type === type) &&
        (!exposition || p.expositions.includes(exposition)) &&
        (!haie || p.haie) &&
        (!q || sansAccent(p.nomLatin + ' ' + p.nomCommun).includes(q)),
    );
  }, [recherche, type, exposition, haie]);

  const majPrix = (id: string, texte: string) => {
    const prix = { ...reglages.prixPlantes };
    const n = Number(texte.replace(',', '.'));
    if (texte.trim() === '' || !Number.isFinite(n) || n < 0) delete prix[id];
    else prix[id] = n;
    majReglages({ prixPlantes: prix });
  };
  const personnalises = Object.keys(reglages.prixPlantes).length;

  return (
    <div className="page">
      <h1>Végétaux</h1>
      <p className="chapo">
        {PLANTES.length} végétaux référencés. Saisissez votre prix d'achat dans la dernière colonne :
        il remplace le prix indicatif dans tous vos chiffrages.
      </p>
      <div className="carte">
        <div className="champs">
          <input
            type="search"
            placeholder="Rechercher par nom latin ou commun…"
            aria-label="Rechercher un végétal"
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
          />
          <select value={type} aria-label="Type" onChange={(e) => setType(e.target.value as TypePlante | '')}>
            <option value="">Tous les types</option>
            {Object.entries(TYPES_PLANTE).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
          <select
            value={exposition}
            aria-label="Exposition"
            onChange={(e) => setExposition(e.target.value as Exposition | '')}
          >
            <option value="">Toutes expositions</option>
            {EXPOSITIONS.map((o) => (
              <option key={o.valeur} value={o.valeur}>
                {o.label}
              </option>
            ))}
          </select>
          <label className="case">
            <input type="checkbox" checked={haie} onChange={(e) => setHaie(e.target.checked)} />
            <span>Pour haie</span>
          </label>
        </div>
        <div className="rangee" style={{ marginTop: 12 }}>
          <span className="discret">
            {liste.length} végétaux affichés · {personnalises} prix personnalisé
            {personnalises > 1 ? 's' : ''}
          </span>
          <span className="pousse" />
          {personnalises > 0 && (
            <button
              type="button"
              className="btn petit"
              onClick={() => {
                if (window.confirm('Revenir aux prix indicatifs pour tous les végétaux ?')) {
                  majReglages({ prixPlantes: {} });
                }
              }}
            >
              Revenir aux prix indicatifs
            </button>
          )}
        </div>
        <div className="defile" style={{ marginTop: 12 }}>
          <table className="tableau">
            <thead>
              <tr>
                <th />
                <th>Végétal</th>
                <th>Type</th>
                <th className="num">H × L (cm)</th>
                <th className="num">Rusticité</th>
                <th>Floraison</th>
                <th>Conditionnement</th>
                <th className="num">Prix indicatif</th>
                <th className="num">Mon prix HT</th>
              </tr>
            </thead>
            <tbody>
              {liste.map((p) => (
                <tr key={p.id}>
                  <td>
                    <span style={{ display: 'inline-block', transform: 'scale(0.7)', margin: -5 }}>
                      <Pastille p={p} />
                    </span>
                  </td>
                  <td>
                    <div className="nom-latin">{p.nomLatin}</div>
                    <div className="discret">{p.nomCommun}</div>
                  </td>
                  <td>{TYPES_PLANTE[p.type]}</td>
                  <td className="num">
                    {p.hauteur} × {p.largeur}
                  </td>
                  <td className="num">{p.rusticite} °C</td>
                  <td>
                    <span className="discret">{periodeFloraison(p.floraison)}</span>
                    <BandeMois mois={p.floraison} couleur={p.couleurFleur} />
                  </td>
                  <td>{conditionnement(p)}</td>
                  <td className="num">
                    {p.prixAchat.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })}
                  </td>
                  <td className="num">
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      style={{ width: 96, textAlign: 'right' }}
                      aria-label={`Mon prix pour ${p.nomLatin}`}
                      placeholder={String(p.prixAchat)}
                      value={reglages.prixPlantes[p.id] ?? ''}
                      onChange={(e) => majPrix(p.id, e.target.value)}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
