// Étape « Documents » : ce que l'on imprime, envoie ou exporte.
import { ReactNode, useMemo, useState } from 'react';
import type { Projet, Reglages } from '../../lib/types';
import { useReglages } from '../../lib/store';
import { Chiffrage, chiffrer, fournisseurCsv, lignesCsv, telecharger } from '../../lib/chiffrage';
import { codesPlantes, conditionnement } from '../../lib/composition';
import { departement } from '../../data/departements';
import {
  CONTEXTES,
  EXPOSITIONS,
  MOIS,
  SOLS,
  STYLES,
  TYPES_PLANTE,
  libelle,
  periodeFloraison,
} from '../../lib/libelles';
import { MODES } from '../../lib/placement';
import Plan, { diametreMaxDe, tronconsHaie } from '../../composants/Plan';
import { euro, fmt } from '../../composants/Calc';
import { heuresLisibles } from './EtapeChiffrage';
import { idsDuPlan } from './EtapePlan';
import type { PropsEtape } from './PageProjet';

type Doc = 'plan' | 'fournisseur' | 'recap' | 'annexe';

const DOCS: { cle: Doc; titre: string; pour: string }[] = [
  { cle: 'plan', titre: 'Plan de plantation', pour: "Pour l'équipe, sur le chantier" },
  { cle: 'fournisseur', titre: 'Demande de prix', pour: 'Pour le fournisseur' },
  { cle: 'recap', titre: 'Récapitulatif chiffré', pour: 'Pour préparer le devis' },
  { cle: 'annexe', titre: 'Annexe illustrée', pour: 'Pour le client, sans prix ni quantités' },
];

function nomFichier(projet: Projet, suffixe: string): string {
  const base = (projet.nom || 'projet')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase();
  return `${base || 'projet'}-${suffixe}`;
}

function Entete(props: { titre: string; projet: Projet; reglages: Reglages; children?: ReactNode }) {
  const e = props.reglages.entreprise;
  const d = departement(props.projet.departement);
  return (
    <>
      <header className="doc-entete">
        <div>
          <h1>{props.titre}</h1>
          <div>{props.projet.nom}</div>
        </div>
        <div className="doc-entreprise">
          {e.logo && <img src={e.logo} alt="" />}
          <div>
            <strong>{e.nom || 'Votre entreprise'}</strong>
          </div>
          {e.adresse && <div>{e.adresse}</div>}
          {(e.telephone || e.email) && (
            <div>{[e.telephone, e.email].filter(Boolean).join(' · ')}</div>
          )}
          {e.siret && <div>SIRET {e.siret}</div>}
        </div>
      </header>
      <div className="doc-meta">
        {props.projet.client && (
          <div>
            <span>Client : </span>
            {props.projet.client}
          </div>
        )}
        {props.projet.adresse && (
          <div>
            <span>Chantier : </span>
            {props.projet.adresse}
          </div>
        )}
        {d && (
          <div>
            <span>Département : </span>
            {d.code} · {d.nom}
          </div>
        )}
        <div>
          <span>Date : </span>
          {new Date().toLocaleDateString('fr-FR')}
        </div>
        {props.children}
      </div>
    </>
  );
}

function DocPlan({ projet, reglages, c }: { projet: Projet; reglages: Reglages; c: Chiffrage }) {
  const ids = idsDuPlan(projet);
  const codes = useMemo(() => codesPlantes(ids), [ids.join('|')]); // eslint-disable-line react-hooks/exhaustive-deps
  const mode = MODES.find((m) => m.valeur === projet.plan.mode)?.label;
  return (
    <article className="document doc-plan">
      <Entete titre="Plan de plantation" projet={projet} reglages={reglages}>
        <div>
          <span>Surface : </span>
          {fmt(c.surface, 2)} m²
        </div>
        {projet.type === 'haie' ? (
          <div>
            <span>Haie : </span>
            {fmt(projet.haie.longueur, 2)} m · un plant tous les {fmt(projet.haie.espacement, 2)} m ·{' '}
            {projet.haie.rangs} rang{projet.haie.rangs > 1 ? 's' : ''}
          </div>
        ) : (
          <div>
            <span>Répartition : </span>
            {mode}
          </div>
        )}
      </Entete>
      {projet.type === 'haie' ? (
        tronconsHaie(projet.haie.longueur, projet.haie.largeurBande).map((f, i) => (
          <Plan
            key={i}
            forme={projet.forme}
            plantes={projet.plantes}
            codes={codes}
            fenetre={f}
            diametreMax={diametreMaxDe(projet)}
          />
        ))
      ) : (
        <Plan forme={projet.forme} plantes={projet.plantes} codes={codes} />
      )}
      <p className="discret" style={{ marginTop: 6 }}>
        Quadrillage : maille de 1 m. Chaque cercle est{' '}
        {projet.type === 'haie' ? 'à la largeur de plantation' : 'au diamètre adulte'} ; le point
        marque l'emplacement du pied.
      </p>
      <h2>Légende et quantités</h2>
      <table className="tableau">
        <thead>
          <tr>
            <th>Code</th>
            <th>Végétal</th>
            <th>Nom commun</th>
            <th>Conditionnement</th>
            <th className="num">Hauteur adulte</th>
            <th className="num">Quantité</th>
          </tr>
        </thead>
        <tbody>
          {c.comptage.map((x) => (
            <tr key={x.plante.id}>
              <td>
                <strong>{codes.get(x.plante.id)}</strong>
              </td>
              <td className="nom-latin">{x.plante.nomLatin}</td>
              <td>{x.plante.nomCommun}</td>
              <td>{conditionnement(x.plante)}</td>
              <td className="num">{x.plante.hauteur} cm</td>
              <td className="num">{x.quantite}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={5}>Total</td>
            <td className="num">{c.nombrePlantes}</td>
          </tr>
        </tfoot>
      </table>
      {projet.notes && (
        <>
          <h2>Notes de chantier</h2>
          <p style={{ whiteSpace: 'pre-wrap' }}>{projet.notes}</p>
        </>
      )}
      <footer className="doc-pied">Document de travail interne — ne pas remettre au client.</footer>
    </article>
  );
}

function DocFournisseur({ projet, reglages, c }: { projet: Projet; reglages: Reglages; c: Chiffrage }) {
  return (
    <article className="document">
      <Entete titre="Demande de prix" projet={projet} reglages={reglages} />
      <p>
        Bonjour, merci de nous communiquer vos prix et disponibilités pour les fournitures
        ci-dessous.
      </p>
      <h2>Végétaux</h2>
      <table className="tableau">
        <thead>
          <tr>
            <th>Végétal</th>
            <th>Nom commun</th>
            <th>Conditionnement</th>
            <th className="num">Quantité</th>
            <th className="num">Prix unitaire HT</th>
          </tr>
        </thead>
        <tbody>
          {c.comptage.map((x) => (
            <tr key={x.plante.id}>
              <td className="nom-latin">{x.plante.nomLatin}</td>
              <td>{x.plante.nomCommun}</td>
              <td>{conditionnement(x.plante)}</td>
              <td className="num">{x.quantite}</td>
              <td className="num" />
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={3}>Total végétaux</td>
            <td className="num">{c.nombrePlantes}</td>
            <td />
          </tr>
        </tfoot>
      </table>
      {(c.volumeAmendement > 0 || c.volumePaillage > 0 || c.surfaceToile > 0 || c.longueurBordure > 0) && (
        <>
          <h2>Autres fournitures</h2>
          <table className="tableau">
            <thead>
              <tr>
                <th>Fourniture</th>
                <th className="num">Quantité</th>
                <th>Unité</th>
                <th className="num">Prix unitaire HT</th>
              </tr>
            </thead>
            <tbody>
              {c.volumeAmendement > 0 && (
                <tr>
                  <td>Amendement organique</td>
                  <td className="num">{fmt(c.volumeAmendement, 2)}</td>
                  <td>m³</td>
                  <td />
                </tr>
              )}
              {c.volumePaillage > 0 && (
                <tr>
                  <td>Paillage</td>
                  <td className="num">{fmt(c.volumePaillage, 2)}</td>
                  <td>m³</td>
                  <td />
                </tr>
              )}
              {c.surfaceToile > 0 && (
                <tr>
                  <td>Toile de paillage</td>
                  <td className="num">{fmt(c.surfaceToile, 2)}</td>
                  <td>m²</td>
                  <td />
                </tr>
              )}
              {c.longueurBordure > 0 && (
                <tr>
                  <td>Bordure</td>
                  <td className="num">{fmt(c.longueurBordure, 2)}</td>
                  <td>ml</td>
                  <td />
                </tr>
              )}
            </tbody>
          </table>
        </>
      )}
      <footer className="doc-pied">
        Livraison souhaitée à l'adresse du chantier, sauf indication contraire.
      </footer>
    </article>
  );
}

function DocRecap({ projet, reglages, c }: { projet: Projet; reglages: Reglages; c: Chiffrage }) {
  return (
    <article className="document">
      <Entete titre="Récapitulatif chiffré" projet={projet} reglages={reglages}>
        <div>
          <span>Surface : </span>
          {fmt(c.surface, 2)} m²
        </div>
      </Entete>
      <table className="tableau">
        <thead>
          <tr>
            <th>Désignation</th>
            <th className="num">Quantité</th>
            <th>Unité</th>
            <th className="num">Prix unitaire HT</th>
            <th className="num">Total HT</th>
          </tr>
        </thead>
        <tbody>
          {c.lignes.map((l, i) => (
            <tr key={i}>
              <td>{l.designation}</td>
              <td className="num">{fmt(l.quantite, 2)}</td>
              <td>{l.unite}</td>
              <td className="num">{euro(l.prixUnitaire)}</td>
              <td className="num">{euro(l.total)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={4}>Total HT</td>
            <td className="num">{euro(c.prixVenteHT)}</td>
          </tr>
          <tr>
            <td colSpan={4}>TVA {fmt(reglages.tva)} %</td>
            <td className="num">{euro(c.tva)}</td>
          </tr>
          <tr>
            <td colSpan={4}>Total TTC</td>
            <td className="num">{euro(c.prixVenteTTC)}</td>
          </tr>
        </tfoot>
      </table>
      <h2>Repères internes</h2>
      <table className="tableau">
        <tbody>
          <tr>
            <td>Temps de travail</td>
            <td className="num">{heuresLisibles(c.heures)}</td>
          </tr>
          <tr>
            <td>Fournitures</td>
            <td className="num">{euro(c.coutFournitures)}</td>
          </tr>
          <tr>
            <td>Main-d'œuvre</td>
            <td className="num">{euro(c.coutMainOeuvre)}</td>
          </tr>
          <tr>
            <td>Déboursé sec</td>
            <td className="num">{euro(c.debourseSec)}</td>
          </tr>
          <tr>
            <td>Prix de revient (frais généraux {fmt(reglages.fraisGeneraux)} %)</td>
            <td className="num">{euro(c.prixRevient)}</td>
          </tr>
          <tr>
            <td>Marge ({fmt(c.margePct)} % du prix de vente)</td>
            <td className="num">{euro(c.margeMontant)}</td>
          </tr>
        </tbody>
      </table>
      <footer className="doc-pied">
        Document interne. Les lignes ci-dessus s'exportent en CSV pour votre logiciel de devis.
      </footer>
    </article>
  );
}

function DocAnnexe({ projet, reglages, c }: { projet: Projet; reglages: Reglages; c: Chiffrage }) {
  const plantes = c.comptage.map((x) => x.plante);
  const persistants = plantes.filter((p) => p.persistance !== 'caduc').length;
  const moisFleuris = new Set(plantes.flatMap((p) => p.floraison)).size;
  return (
    <article className="document">
      <Entete
        titre={projet.type === 'haie' ? 'Votre haie' : 'Votre massif'}
        projet={projet}
        reglages={reglages}
      />
      <p>
        {projet.type === 'haie'
          ? `Une haie de ${fmt(projet.haie.longueur, 1)} m composée de ${plantes.length} essence${plantes.length > 1 ? 's' : ''}, choisies pour votre terrain : exposition « ${libelle(EXPOSITIONS, projet.exposition).toLowerCase()} », sol ${libelle(SOLS, projet.sol).toLowerCase()}.`
          : `Un massif de style ${libelle(STYLES, projet.style).toLowerCase()} (${libelle(CONTEXTES, projet.contexte).toLowerCase()}), composé de ${plantes.length} végétaux choisis pour votre terrain : exposition « ${libelle(EXPOSITIONS, projet.exposition).toLowerCase()} », sol ${libelle(SOLS, projet.sol).toLowerCase()}.`}{' '}
        {moisFleuris > 0 && `Les floraisons se relaient sur ${moisFleuris} mois de l'année. `}
        {persistants > 0 &&
          (persistants > 1
            ? `${persistants} végétaux gardent leur feuillage en hiver.`
            : 'Un végétal garde son feuillage en hiver.')}
      </p>

      <h2>Les végétaux</h2>
      <div className="fiches">
        {plantes.map((p) => (
          <div className="fiche" key={p.id}>
            <div className="fiche-couleurs" aria-hidden>
              <i style={{ background: p.couleurFeuillage }} />
              {p.couleurFleur && <i style={{ background: p.couleurFleur }} />}
            </div>
            <div className="fiche-corps">
              <strong>{p.nomCommun}</strong>
              <div className="nom-latin" style={{ fontWeight: 400 }}>
                {p.nomLatin}
              </div>
              <p>
                {TYPES_PLANTE[p.type]} · {p.hauteur} cm de haut ·{' '}
                {p.persistance === 'caduc' ? 'feuillage caduc' : 'feuillage ' + p.persistance}
              </p>
              <p>Floraison : {periodeFloraison(p.floraison)}.</p>
              <p>{p.entretien}</p>
            </div>
          </div>
        ))}
      </div>

      <h2>Calendrier des floraisons</h2>
      <table className="calendrier">
        <thead>
          <tr>
            <th />
            {MOIS.map((m, i) => (
              <th key={i}>{m}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {plantes.map((p) => (
            <tr key={p.id}>
              <td>{p.nomCommun}</td>
              {MOIS.map((_, i) => (
                <td key={i}>
                  {p.floraison.includes(i + 1) && (
                    <span className="fleur" style={{ background: p.couleurFleur || p.couleurFeuillage }} />
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>

      <h2>Les premières années</h2>
      <p>
        Arrosez régulièrement la première année, surtout de mai à septembre, puis espacez : des
        végétaux bien choisis deviennent autonomes. Le paillage limite les arrosages et le
        désherbage ; complétez-le quand il s'amincit.
      </p>
      <footer className="doc-pied">
        Couleurs et dimensions indicatives, à l'âge adulte. Annexe au devis de{' '}
        {reglages.entreprise.nom || 'votre paysagiste'}.
      </footer>
    </article>
  );
}

export default function EtapeDocuments({ projet }: PropsEtape) {
  const reglages = useReglages();
  const [doc, setDoc] = useState<Doc>('plan');
  const c = chiffrer(projet, reglages);
  const style = { '--doc-couleur': reglages.entreprise.couleur } as React.CSSProperties;

  return (
    <>
      <div className="carte sans-impression" style={{ marginBottom: 16 }}>
        <div className="tuiles">
          {DOCS.map((d) => (
            <button
              key={d.cle}
              type="button"
              className={'tuile' + (doc === d.cle ? ' actif' : '')}
              aria-pressed={doc === d.cle}
              onClick={() => setDoc(d.cle)}
            >
              <strong>{d.titre}</strong>
              <span>{d.pour}</span>
            </button>
          ))}
        </div>
        <div className="rangee" style={{ marginTop: 14 }}>
          <button type="button" className="btn principal" onClick={() => window.print()}>
            Imprimer ou enregistrer en PDF
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => telecharger(nomFichier(projet, 'devis.csv'), lignesCsv(c))}
          >
            Lignes de devis (CSV)
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => telecharger(nomFichier(projet, 'fournisseur.csv'), fournisseurCsv(c))}
          >
            Liste fournisseur (CSV)
          </button>
        </div>
        {!reglages.entreprise.nom && (
          <p className="discret" style={{ marginTop: 12, marginBottom: 0 }}>
            Renseignez le nom, le logo et la couleur de l'entreprise dans les réglages pour que les
            documents sortent à votre marque.
          </p>
        )}
      </div>
      <div style={style}>
        {c.nombrePlantes === 0 && (
          <p className="avis alerte sans-impression">
            Aucune plante n'est encore placée : les documents seront vides tant que le plan n'est pas
            généré.
          </p>
        )}
        {doc === 'plan' && <DocPlan projet={projet} reglages={reglages} c={c} />}
        {doc === 'fournisseur' && <DocFournisseur projet={projet} reglages={reglages} c={c} />}
        {doc === 'recap' && <DocRecap projet={projet} reglages={reglages} c={c} />}
        {doc === 'annexe' && <DocAnnexe projet={projet} reglages={reglages} c={c} />}
      </div>
    </>
  );
}
