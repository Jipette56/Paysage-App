// Réglages de l'entreprise : identité, prix, rendements, sauvegarde.
import { useRef, useState } from 'react';
import type { Reglages } from '../lib/types';
import {
  REGLAGES_DEFAUT,
  exporterDonnees,
  importerDonnees,
  majReglages,
  useProjets,
  useReglages,
} from '../lib/store';
import { telecharger } from '../lib/chiffrage';
import { Nombre } from '../composants/Calc';

type CleNombre = {
  [K in keyof Reglages]: Reglages[K] extends number ? K : never;
}[keyof Reglages];

export default function PageReglages() {
  const r = useReglages();
  const projets = useProjets();
  const fichier = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState('');
  const e = r.entreprise;
  const majE = (modif: Partial<typeof e>) => majReglages({ entreprise: { ...e, ...modif } });
  const champ = (cle: CleNombre, label: string, unite: string, aide?: string) => (
    <Nombre
      label={label}
      unite={unite}
      aide={aide}
      valeur={r[cle]}
      onChange={(n) => majReglages({ [cle]: n } as Partial<Reglages>)}
    />
  );

  const chargerLogo = (f: File | undefined) => {
    if (!f) return;
    if (f.size > 400_000) {
      setMessage('Logo trop lourd : choisissez une image de moins de 400 Ko.');
      return;
    }
    const lecteur = new FileReader();
    lecteur.onload = () => {
      majE({ logo: String(lecteur.result) });
      setMessage('');
    };
    lecteur.readAsDataURL(f);
  };

  return (
    <div className="page">
      <h1>Réglages</h1>
      <p className="chapo">
        Saisis une fois, repris dans tous vos chiffrages et sur tous vos documents. Tout est
        enregistré sur cet appareil.
      </p>
      {message && <p className="avis alerte">{message}</p>}

      <div className="carte">
        <h2>Votre entreprise</h2>
        <div className="champs">
          <label className="champ">
            <span className="champ-label">Nom</span>
            <input type="text" value={e.nom} onChange={(ev) => majE({ nom: ev.target.value })} />
          </label>
          <label className="champ">
            <span className="champ-label">Adresse</span>
            <input type="text" value={e.adresse} onChange={(ev) => majE({ adresse: ev.target.value })} />
          </label>
          <label className="champ">
            <span className="champ-label">Téléphone</span>
            <input type="tel" value={e.telephone} onChange={(ev) => majE({ telephone: ev.target.value })} />
          </label>
          <label className="champ">
            <span className="champ-label">E-mail</span>
            <input type="email" value={e.email} onChange={(ev) => majE({ email: ev.target.value })} />
          </label>
          <label className="champ">
            <span className="champ-label">SIRET</span>
            <input type="text" value={e.siret} onChange={(ev) => majE({ siret: ev.target.value })} />
          </label>
          <label className="champ">
            <span className="champ-label">Couleur des documents</span>
            <input
              type="color"
              value={e.couleur}
              style={{ width: 64, height: 40, padding: 2 }}
              onChange={(ev) => majE({ couleur: ev.target.value })}
            />
          </label>
          <div className="champ">
            <span className="champ-label">Logo</span>
            <div className="rangee">
              {e.logo && <img src={e.logo} alt="Logo actuel" style={{ maxHeight: 48, maxWidth: 140 }} />}
              <input
                type="file"
                accept="image/png,image/jpeg,image/svg+xml,image/webp"
                aria-label="Choisir un logo"
                onChange={(ev) => chargerLogo(ev.target.files?.[0])}
              />
              {e.logo && (
                <button type="button" className="btn petit danger" onClick={() => majE({ logo: '' })}>
                  Retirer
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="carte">
        <h2>Prix de vente</h2>
        <div className="champs">
          {champ('tauxHoraire', "Coût horaire d'un ouvrier", '€/h', 'Salaire chargé, hors frais généraux.')}
          {champ('fraisGeneraux', 'Frais généraux', '%', 'En pourcentage du déboursé sec.')}
          {champ('marge', 'Marge', '%', 'En pourcentage du prix de vente (taux de marque).')}
          {champ('tva', 'TVA', '%')}
        </div>
      </div>

      <div className="carte">
        <h2>Prix des fournitures</h2>
        <div className="champs">
          {champ('prixAmendementM3', 'Amendement organique', '€/m³')}
          {champ('prixPaillageM3', 'Paillage', '€/m³')}
          {champ('prixToileM2', 'Toile de paillage', '€/m²')}
          {champ('prixBordureMl', 'Bordure', '€/ml')}
        </div>
        <p className="discret" style={{ marginTop: 12, marginBottom: 0 }}>
          Les prix des végétaux se règlent dans l'onglet « Végétaux ».
        </p>
      </div>

      <div className="carte">
        <h2>Rendements de l'équipe</h2>
        <div className="champs">
          {champ('minPreparationM2', 'Préparation du sol', 'min/m²')}
          {champ('minPiquetageM2', 'Piquetage et mise en place', 'min/m²')}
          {champ('minPaillageM2', 'Paillage', 'min/m²')}
          {champ('minToileM2', 'Pose de toile', 'min/m²')}
          {champ('minBordureMl', 'Pose de bordure', 'min/ml')}
          {champ('minFinitionM2', 'Arrosage et finitions', 'min/m²')}
          {champ(
            'coefPlantation',
            'Coefficient de plantation',
            '×',
            '1 = temps de base (1,5 min par godet, 4,5 min pour 3 L, 12 min pour 10 L). 1,2 = 20 % de plus.',
          )}
        </div>
        <button
          type="button"
          className="btn petit"
          style={{ marginTop: 14 }}
          onClick={() => {
            if (window.confirm('Revenir aux prix et rendements de départ ? Votre entreprise et vos prix de végétaux sont conservés.')) {
              majReglages({ ...REGLAGES_DEFAUT, entreprise: r.entreprise, prixPlantes: r.prixPlantes });
            }
          }}
        >
          Revenir aux valeurs de départ
        </button>
      </div>

      <div className="carte">
        <h2>Sauvegarde</h2>
        <p className="discret">
          Vos {projets.length} projet{projets.length > 1 ? 's' : ''} et vos réglages sont enregistrés
          dans ce navigateur uniquement. Téléchargez une sauvegarde pour les conserver ou les
          transférer sur un autre appareil.
        </p>
        <div className="rangee">
          <button
            type="button"
            className="btn principal"
            onClick={() =>
              telecharger(
                `sauvegarde-paysage-${new Date().toISOString().slice(0, 10)}.json`,
                exporterDonnees(),
                'application/json',
              )
            }
          >
            Télécharger une sauvegarde
          </button>
          <button type="button" className="btn" onClick={() => fichier.current?.click()}>
            Restaurer une sauvegarde
          </button>
          <input
            ref={fichier}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={async (ev) => {
              const f = ev.target.files?.[0];
              ev.target.value = '';
              if (!f) return;
              if (!window.confirm('Restaurer cette sauvegarde remplace les projets et réglages actuels. Continuer ?')) return;
              const erreur = importerDonnees(await f.text());
              setMessage(erreur ?? '');
            }}
          />
        </div>
      </div>
    </div>
  );
}
