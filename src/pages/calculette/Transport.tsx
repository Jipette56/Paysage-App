// Calculateur « Transport » : rotations, temps, carburant, coût et CO₂ d'une évacuation ou d'un apport.
import {
  Bascule,
  Chiffre,
  Choix,
  Ligne,
  Nombre,
  Note,
  PageCalc,
  Resultats,
  Saisie,
  euro,
  fmt,
  useMemo2,
} from '../../composants/Calc';

export type ModeQuantite = 'tonnes' | 'volume';
export type Vehicule = 'fourgon' | 'camion75' | 'six4' | 'semi' | 'libre';
export type Limite = 'poids' | 'volume' | 'aucune';

export interface EntreesTransport {
  /** Distance aller, du chantier au dépôt ou à la carrière (km). */
  distance: number;
  /** La quantité est saisie en tonnes ou en m³. */
  mode: ModeQuantite;
  quantite: number;
  /** Masse volumique en vrac du matériau (t/m³), pour passer des tonnes aux m³. */
  densite: number;
  vehicule: Vehicule;
  /** Charge utile (t). */
  chargeUtile: number;
  /** Volume utile de la benne (m³). */
  volumeUtile: number;
  /** Consommation moyenne (L/100 km). */
  conso: number;
  /** Vitesse moyenne (km/h). */
  vitesse: number;
  /** Chargement + déchargement par rotation (min). */
  manutention: number;
  /** Durée d'une journée de travail (h). */
  journee: number;
  /** Prix du gazole (€ HT/L). */
  prixCarburant: number;
  /** Coût horaire du chauffeur (€ HT/h). */
  tauxHoraire: number;
}

export interface SortiesTransport {
  /** Quantité à transporter, convertie dans les deux unités (0 si la conversion est impossible). */
  tonnes: number;
  volume: number;
  /** Rotations imposées par le poids et par le volume. */
  voyagesPoids: number;
  voyagesVolume: number;
  /** Nombre de rotations (NaN si le véhicule n'a aucune capacité renseignée). */
  voyages: number;
  /** Ce qui limite le chargement. */
  limite: Limite;
  /** Kilomètres parcourus, aller et retour. */
  km: number;
  heuresRoute: number;
  heuresManutention: number;
  heures: number;
  /** Durée en journées de travail (décimal). */
  jours: number;
  /** Rotations possibles par journée, pour un véhicule. */
  voyagesParJour: number;
  litres: number;
  coutCarburant: number;
  coutChauffeur: number;
  coutTotal: number;
  /** Coûts unitaires (NaN si la quantité correspondante est nulle). */
  coutParTonne: number;
  coutParM3: number;
  /** Émissions de CO₂ estimées (kg). */
  co2: number;
}

/** CO₂ émis par litre de gazole brûlé (kg), valeur d'usage. */
export const CO2_PAR_LITRE = 2.6;

const pos = (n: number): number => (Number.isFinite(n) && n > 0 ? n : 0);

/** Arrondi à l'entier supérieur, insensible aux erreurs de virgule flottante. */
const plafond = (n: number): number =>
  Number.isFinite(n) ? Math.max(0, Math.ceil(n - 1e-9 * Math.max(1, Math.abs(n)))) : NaN;

export function calculerTransport(e: EntreesTransport): SortiesTransport {
  const quantite = pos(e.quantite);
  const densite = pos(e.densite);
  const tonnes = e.mode === 'volume' ? quantite * densite : quantite;
  const volume = e.mode === 'volume' ? quantite : densite > 0 ? quantite / densite : 0;

  // Le chargement est limité à la fois par la charge utile et par le volume de la benne.
  const chargeUtile = pos(e.chargeUtile);
  const volumeUtile = pos(e.volumeUtile);
  const voyagesPoids = chargeUtile > 0 ? plafond(tonnes / chargeUtile) : 0;
  const voyagesVolume = volumeUtile > 0 ? plafond(volume / volumeUtile) : 0;
  const capaciteConnue = chargeUtile > 0 || volumeUtile > 0;
  const voyages =
    quantite <= 0 ? 0 : capaciteConnue ? Math.max(voyagesPoids, voyagesVolume) : NaN;
  let limite: Limite = 'aucune';
  if (quantite > 0 && capaciteConnue) limite = voyagesVolume > voyagesPoids ? 'volume' : 'poids';
  if (limite === 'poids' && voyagesPoids === 0) limite = 'aucune';

  const km = voyages * 2 * pos(e.distance);
  const vitesse = pos(e.vitesse);
  const heuresRoute = km > 0 ? (vitesse > 0 ? km / vitesse : NaN) : km;
  const heuresManutention = (voyages * pos(e.manutention)) / 60;
  const heures = heuresRoute + heuresManutention;
  const journee = pos(e.journee);
  const jours = journee > 0 ? heures / journee : NaN;
  const dureeRotation = voyages > 0 ? heures / voyages : NaN;
  const voyagesParJour = dureeRotation > 0 ? Math.floor(journee / dureeRotation + 1e-9) : NaN;

  const litres = (km * pos(e.conso)) / 100;
  const coutCarburant = litres * pos(e.prixCarburant);
  const coutChauffeur = heures * pos(e.tauxHoraire);
  const coutTotal = coutCarburant + coutChauffeur;

  return {
    tonnes,
    volume,
    voyagesPoids,
    voyagesVolume,
    voyages,
    limite,
    km,
    heuresRoute,
    heuresManutention,
    heures,
    jours,
    voyagesParJour,
    litres,
    coutCarburant,
    coutChauffeur,
    coutTotal,
    coutParTonne: tonnes > 0 ? coutTotal / tonnes : NaN,
    coutParM3: volume > 0 ? coutTotal / volume : NaN,
    co2: litres * CO2_PAR_LITRE,
  };
}

interface Modele {
  label: string;
  chargeUtile: number;
  volumeUtile: number;
  conso: number;
}

const MODELES: Record<Exclude<Vehicule, 'libre'>, Modele> = {
  fourgon: { label: 'Fourgon benne 3,5 t (≈ 1 t / 2 m³)', chargeUtile: 1, volumeUtile: 2, conso: 11 },
  camion75: { label: 'Camion benne 7,5 t (≈ 3 t / 4 m³)', chargeUtile: 3, volumeUtile: 4, conso: 17 },
  six4: { label: 'Camion 6×4 (≈ 15 t / 10 m³)', chargeUtile: 15, volumeUtile: 10, conso: 38 },
  semi: { label: 'Semi-remorque benne (≈ 25 t / 18 m³)', chargeUtile: 25, volumeUtile: 18, conso: 36 },
};

const OPTIONS_VEHICULE: { valeur: Vehicule; label: string }[] = [
  { valeur: 'fourgon', label: MODELES.fourgon.label },
  { valeur: 'camion75', label: MODELES.camion75.label },
  { valeur: 'six4', label: MODELES.six4.label },
  { valeur: 'semi', label: MODELES.semi.label },
  { valeur: 'libre', label: 'Autre véhicule (saisie libre)' },
];

const OPTIONS_MODE: { valeur: ModeQuantite; label: string }[] = [
  { valeur: 'tonnes', label: 'En tonnes' },
  { valeur: 'volume', label: 'En m³' },
];

const DEFAUT: EntreesTransport = {
  distance: 25,
  mode: 'tonnes',
  quantite: 10,
  densite: 1.5,
  vehicule: 'fourgon',
  chargeUtile: MODELES.fourgon.chargeUtile,
  volumeUtile: MODELES.fourgon.volumeUtile,
  conso: MODELES.fourgon.conso,
  vitesse: 50,
  manutention: 30,
  journee: 7,
  prixCarburant: 1.45,
  tauxHoraire: 40,
};

export default function Transport() {
  const [e, setE] = useMemo2<EntreesTransport>('calc-transport', DEFAUT);
  const maj =
    <K extends keyof EntreesTransport>(cle: K) =>
    (v: EntreesTransport[K]) =>
      setE((p) => ({ ...p, [cle]: v }));

  const choisirVehicule = (vehicule: Vehicule) =>
    setE((p) => {
      if (vehicule === 'libre') return { ...p, vehicule };
      const m = MODELES[vehicule];
      return {
        ...p,
        vehicule,
        chargeUtile: m.chargeUtile,
        volumeUtile: m.volumeUtile,
        conso: m.conso,
      };
    });

  const s = calculerTransport(e);
  const texteLimite: Record<Limite, string> = {
    poids: 'chargement limité par la charge utile',
    volume: 'chargement limité par le volume de la benne',
    aucune: 'aller et retour compris',
  };

  return (
    <PageCalc
      titre="Transport"
      intro="Nombre de rotations, kilomètres, temps, carburant, coût et CO₂ pour évacuer ou approvisionner des matériaux avec le véhicule de votre choix."
    >
      <Saisie titre="Trajet et quantité">
        <Nombre
          label="Distance aller"
          valeur={e.distance}
          onChange={maj('distance')}
          unite="km"
          aide="Chaque rotation compte un aller chargé et un retour à vide."
        />
        <Bascule
          label="Quantité saisie"
          valeur={e.mode}
          options={OPTIONS_MODE}
          onChange={maj('mode')}
        />
        <Nombre
          label="Quantité à transporter"
          valeur={e.quantite}
          onChange={maj('quantite')}
          unite={e.mode === 'volume' ? 'm³' : 't'}
        />
        <Nombre
          label="Masse volumique en vrac"
          valeur={e.densite}
          onChange={maj('densite')}
          unite="t/m³"
          pas={0.05}
          aide="Terre ≈ 1,5 ; grave ≈ 1,7 ; sable ≈ 1,6 ; déchets verts ≈ 0,3 ; paillage ≈ 0,4."
        />
      </Saisie>

      <Saisie titre="Véhicule">
        <Choix
          label="Véhicule"
          valeur={e.vehicule}
          options={OPTIONS_VEHICULE}
          onChange={choisirVehicule}
          aide="Valeurs indicatives : reprenez la charge utile de la carte grise."
        />
        <Nombre
          label="Charge utile"
          valeur={e.chargeUtile}
          onChange={maj('chargeUtile')}
          unite="t"
        />
        <Nombre
          label="Volume utile"
          valeur={e.volumeUtile}
          onChange={maj('volumeUtile')}
          unite="m³"
        />
        <Nombre
          label="Consommation"
          valeur={e.conso}
          onChange={maj('conso')}
          unite="L/100 km"
        />
      </Saisie>

      <Saisie titre="Temps et coûts">
        <Nombre
          label="Vitesse moyenne"
          valeur={e.vitesse}
          onChange={maj('vitesse')}
          unite="km/h"
        />
        <Nombre
          label="Chargement + déchargement"
          valeur={e.manutention}
          onChange={maj('manutention')}
          unite="min"
          aide="Par rotation, attente comprise."
        />
        <Nombre
          label="Journée de travail"
          valeur={e.journee}
          onChange={maj('journee')}
          unite="h"
        />
        <Nombre
          label="Prix du gazole"
          valeur={e.prixCarburant}
          onChange={maj('prixCarburant')}
          unite="€ HT/L"
        />
        <Nombre
          label="Coût horaire du chauffeur"
          valeur={e.tauxHoraire}
          onChange={maj('tauxHoraire')}
          unite="€ HT/h"
        />
      </Saisie>

      <Resultats>
        <Chiffre
          label="Rotations"
          valeur={fmt(s.voyages, 0)}
          unite={s.voyages > 1 ? 'voyages' : 'voyage'}
          note={
            Number.isFinite(s.voyages)
              ? texteLimite[s.limite]
              : 'Indiquez la charge utile ou le volume utile du véhicule.'
          }
        />
        <Chiffre
          label="Coût total HT"
          valeur={euro(s.coutTotal)}
          note={`${euro(s.coutParTonne)} par tonne · ${euro(s.coutParM3)} par m³`}
        />

        <Ligne
          label="Quantité transportée"
          valeur={`${fmt(s.tonnes, 1)} t, soit ${s.volume > 0 ? fmt(s.volume, 1) : '—'} m³`}
        />
        <Ligne
          label="Rotations selon le poids"
          valeur={pos(e.chargeUtile) > 0 ? fmt(s.voyagesPoids, 0) : '—'}
        />
        <Ligne
          label="Rotations selon le volume"
          valeur={pos(e.volumeUtile) > 0 && s.volume > 0 ? fmt(s.voyagesVolume, 0) : '—'}
        />
        <Ligne label="Distance parcourue" valeur={`${fmt(s.km, 0)} km`} />
        <Ligne label="Temps de route" valeur={`${fmt(s.heuresRoute, 1)} h`} />
        <Ligne label="Chargement et déchargement" valeur={`${fmt(s.heuresManutention, 1)} h`} />
        <Ligne label="Temps total" valeur={`${fmt(s.heures, 1)} h`} fort />
        <Ligne
          label="Durée"
          valeur={`${fmt(s.jours, 1)} jours (${fmt(s.voyagesParJour, 0)} rotations par jour)`}
        />
        <Ligne label="Carburant" valeur={`${fmt(s.litres, 0)} L, soit ${euro(s.coutCarburant)}`} />
        <Ligne label="Chauffeur" valeur={euro(s.coutChauffeur)} />
        <Ligne label="CO₂ émis (estimation)" valeur={`${fmt(s.co2, 0)} kg`} />

        <Note>
          Le nombre de rotations est le plus grand des deux résultats, poids et volume : un camion
          plein en volume peut être loin de sa charge utile, et l'inverse. Dépasser la charge utile
          est une surcharge, interdite et dangereuse.
        </Note>
        <Note>
          Chaque rotation compte l'aller et le retour à la distance saisie. Le coût ne comprend que
          le carburant et le chauffeur : ajoutez l'amortissement ou la location du véhicule, les
          péages et les frais de décharge.
        </Note>
        <Note>
          Le CO₂ est une estimation, sur la base d'environ 2,6 kg de CO₂ par litre de gazole brûlé
          (combustion seule).
        </Note>
      </Resultats>
    </PageCalc>
  );
}
