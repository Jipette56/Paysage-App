// Étape « Chiffrage » : quantités tirées du plan, temps de travail et prix de vente.
import { Link } from 'react-router-dom';
import { majProjet, useReglages } from '../../lib/store';
import { chiffrer } from '../../lib/chiffrage';
import type { OptionsChiffrage } from '../../lib/types';
import { Ligne, Nombre, euro, fmt } from '../../composants/Calc';
import type { PropsEtape } from './PageProjet';

export function heuresLisibles(h: number): string {
  const minutes = Math.round(h * 60);
  return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')}`;
}

export default function EtapeChiffrage({ projet }: PropsEtape) {
  const reglages = useReglages();
  const c = chiffrer(projet, reglages);
  const o = projet.chiffrage;
  const maj = (modif: Partial<OptionsChiffrage>) =>
    majProjet(projet.id, { chiffrage: { ...o, ...modif } });

  return (
    <div className="atelier">
      <div>
        {c.nombrePlantes === 0 && (
          <p className="avis alerte">
            Aucune plante n'est encore placée : passez par l'étape « Plan » pour que les végétaux
            entrent dans le chiffrage.
          </p>
        )}
        <div className="carte">
          <h2>Lignes du devis</h2>
          <div className="defile">
            <table className="tableau">
              <thead>
                <tr>
                  <th>Désignation</th>
                  <th className="num">Qté</th>
                  <th>U</th>
                  <th className="num">Temps</th>
                  <th className="num">Déboursé</th>
                  <th className="num">PU vente HT</th>
                  <th className="num">Total HT</th>
                </tr>
              </thead>
              <tbody>
                {c.lignes.map((l, i) => (
                  <tr key={i}>
                    <td>{l.designation}</td>
                    <td className="num">{fmt(l.quantite, 2)}</td>
                    <td>{l.unite}</td>
                    <td className="num">{heuresLisibles(l.heures)}</td>
                    <td className="num">{euro(l.debourse)}</td>
                    <td className="num">{euro(l.prixUnitaire)}</td>
                    <td className="num">{euro(l.total)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={3}>Total</td>
                  <td className="num">{heuresLisibles(c.heures)}</td>
                  <td className="num">{euro(c.debourseSec)}</td>
                  <td />
                  <td className="num">{euro(c.prixVenteHT)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        <div className="carte">
          <h2>Options du projet</h2>
          <div className="champs">
            <Nombre
              label="Amendement"
              unite="cm"
              valeur={o.epaisseurAmendement}
              onChange={(epaisseurAmendement) => maj({ epaisseurAmendement })}
              aide="Épaisseur incorporée au sol. 0 pour ne pas en prévoir."
            />
            <Nombre
              label="Paillage"
              unite="cm"
              valeur={o.epaisseurPaillage}
              onChange={(epaisseurPaillage) => maj({ epaisseurPaillage })}
              aide="7 à 10 cm pour un paillis organique."
            />
            <label className="case">
              <input type="checkbox" checked={o.toile} onChange={(e) => maj({ toile: e.target.checked })} />
              <span>Toile de paillage</span>
            </label>
            <label className="case">
              <input
                type="checkbox"
                checked={o.bordure}
                onChange={(e) => maj({ bordure: e.target.checked })}
              />
              <span>Bordure en périphérie</span>
            </label>
          </div>
        </div>
      </div>

      <div>
        <div className="carte bilan">
          <h2>Prix de vente</h2>
          <div className="chiffre">
            <span className="chiffre-label">Prix de vente HT</span>
            <span className="chiffre-valeur">{euro(c.prixVenteHT)}</span>
            <span className="chiffre-note">
              {c.surface > 0 ? `${euro(c.prixVenteHT / c.surface)} par m²` : ''} · {c.nombrePlantes}{' '}
              plants
            </span>
          </div>
          <Ligne label="Fournitures" valeur={euro(c.coutFournitures)} />
          <Ligne
            label={`Main-d'œuvre (${heuresLisibles(c.heures)} à ${fmt(reglages.tauxHoraire)} €/h)`}
            valeur={euro(c.coutMainOeuvre)}
          />
          <Ligne label="Déboursé sec" valeur={euro(c.debourseSec)} fort />
          <Ligne label={`Frais généraux (${fmt(reglages.fraisGeneraux)} %)`} valeur={euro(c.fraisGeneraux)} />
          <Ligne label="Prix de revient" valeur={euro(c.prixRevient)} fort />
          <Ligne label={`Marge (${fmt(c.margePct)} % du prix de vente)`} valeur={euro(c.margeMontant)} />
          <Ligne label="Coefficient de vente" valeur={fmt(c.coefficient, 3)} />
          <Ligne label={`TVA (${fmt(reglages.tva)} %)`} valeur={euro(c.tva)} />
          <Ligne label="Prix de vente TTC" valeur={euro(c.prixVenteTTC)} fort />
        </div>

        <div className="carte">
          <h2>Marge de ce projet</h2>
          <label className="champ">
            <span className="champ-label">Marge : {fmt(c.margePct)} % du prix de vente</span>
            <input
              type="range"
              min={0}
              max={70}
              step={1}
              value={c.margePct}
              onChange={(e) => maj({ marge: Number(e.target.value) })}
            />
          </label>
          <div className="rangee" style={{ marginTop: 10 }}>
            {o.marge !== null && (
              <button type="button" className="btn petit" onClick={() => maj({ marge: null })}>
                Revenir à ma marge habituelle ({fmt(reglages.marge)} %)
              </button>
            )}
            <Link className="btn petit" to="/reglages">
              Mes prix et rendements
            </Link>
          </div>
          <p className="discret" style={{ marginTop: 12, marginBottom: 0 }}>
            Le prix se recalcule à chaque changement du plan, des options ou des réglages de
            l'entreprise.
          </p>
        </div>
      </div>
    </div>
  );
}
