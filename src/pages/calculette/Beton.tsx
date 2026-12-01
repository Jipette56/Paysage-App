// Béton & scellement : volume d'une dalle ou de plots de poteaux, sacs, dosage, toupie.
import {
  Bascule,
  Chiffre,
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

export type ModeBeton = 'dalle' | 'scellement';
export type Forme = 'rond' | 'carre';
export type Fourniture = 'sacs' | 'chantier' | 'toupie';

export interface EntreesBeton {
  mode: ModeBeton;
  /** Dalle : longueur et largeur en m, épaisseur en cm. */
  longueur: number;
  largeur: number;
  epaisseur: number;
  /** Scellement : nombre de poteaux. */
  nbPoteaux: number;
  /** Trou : forme, diamètre ou côté en cm, profondeur en cm. */
  formeTrou: Forme;
  dimTrou: number;
  profondeur: number;
  /** Poteau : forme, diamètre ou côté en cm (section déduite du trou). */
  formePoteau: Forme;
  dimPoteau: number;
  /** Marge pour pertes et irrégularités, en %. */
  marge: number;
  fourniture: Fourniture;
  /** Poids du sac de béton prêt à l'emploi retenu pour le coût : 25, 30 ou 35 kg. */
  sacKg: number;
  /** Rendement d'un sac de 25 kg, en litres de béton gâché. */
  rendement25: number;
  /** Prix du sac de béton prêt à l'emploi, en € HT. */
  prixSac: number;
  /** Dosage sur chantier : prix du sac de ciment de 35 kg, du sable et du gravier à la tonne, en € HT. */
  prixSacCiment: number;
  prixSableT: number;
  prixGravierT: number;
  /** Prix du béton livré par toupie, en € HT par m³. */
  prixToupieM3: number;
}

export interface SortiesBeton {
  /** Volume théorique, sans marge, en m³. */
  volumeNet: number;
  /** Volume à couler, marge comprise, en m³. */
  volume: number;
  litres: number;
  /** Scellement : volume net de béton par trou, en litres. */
  litresParTrou: number;
  /** Vrai si la section du poteau est au moins égale à celle du trou. */
  poteauTropLarge: boolean;
  /** Béton en sac : nombre de sacs selon le poids (NaN si le rendement est nul). */
  sacs25: number;
  sacs30: number;
  sacs35: number;
  /** Nombre de sacs du poids choisi et rendement d'un de ces sacs, en litres. */
  sacs: number;
  rendementSac: number;
  /** Dosage sur chantier à 350 kg/m³. */
  cimentKg: number;
  sacsCiment: number;
  sableKg: number;
  sableL: number;
  gravierKg: number;
  gravierL: number;
  eauL: number;
  /** Toupie : volume à commander, arrondi au demi-mètre cube supérieur. */
  volumeToupie: number;
  coutSacs: number;
  coutChantier: number;
  coutToupie: number;
  /** Coût selon la fourniture choisie, en € HT. */
  cout: number;
}

/** Composition d'un mètre cube de béton dosé à 350 kg de ciment. */
export const DOSAGE_350 = {
  cimentKg: 350,
  sableKg: 680,
  gravierKg: 1175,
  eauL: 175,
} as const;
export const SAC_CIMENT_KG = 35;
/** Masses volumiques en vrac retenues pour convertir le dosage en litres, en kg/L. */
export const DENSITE_SABLE = 1.6;
export const DENSITE_GRAVIER = 1.5;

export const POIDS_SACS = [25, 30, 35] as const;
const PRIX_SACS: Record<number, number> = { 25: 4.5, 30: 5.2, 35: 5.9 };

export const DEFAUTS_BETON: EntreesBeton = {
  mode: 'dalle',
  longueur: 4,
  largeur: 3,
  epaisseur: 12,
  nbPoteaux: 10,
  formeTrou: 'rond',
  dimTrou: 30,
  profondeur: 50,
  formePoteau: 'carre',
  dimPoteau: 9,
  marge: 5,
  fourniture: 'sacs',
  sacKg: 35,
  rendement25: 12,
  prixSac: 5.9,
  prixSacCiment: 7.9,
  prixSableT: 40,
  prixGravierT: 40,
  prixToupieM3: 140,
};

const pos = (n: number): number => (Number.isFinite(n) && n > 0 ? n : 0);

const plafond = (n: number): number => (Number.isFinite(n) && n > 0 ? Math.ceil(n - 1e-9) : 0);

const avecUnite = (n: number, unite: string, decimales = 2): string =>
  Number.isFinite(n) ? `${fmt(n, decimales)} ${unite}` : '—';

/** Section d'un trou ou d'un poteau, en m², à partir de son diamètre ou de son côté en cm. */
const section = (forme: Forme, dimCm: number): number => {
  const d = pos(dimCm) / 100;
  return forme === 'rond' ? (Math.PI * d * d) / 4 : d * d;
};

/**
 * Dalle : L × l × épaisseur. Scellement : nombre × (section du trou − section du poteau) × profondeur.
 * Le volume est ensuite majoré de la marge, puis converti en sacs, en dosage ou en commande de toupie.
 */
export function calculerBeton(e: EntreesBeton): SortiesBeton {
  let volumeNet: number;
  let litresParTrou = 0;
  let poteauTropLarge = false;
  if (e.mode === 'scellement') {
    const trou = section(e.formeTrou, e.dimTrou);
    const poteau = section(e.formePoteau, e.dimPoteau);
    poteauTropLarge = trou > 0 && poteau >= trou;
    const parTrou = (Math.max(0, trou - poteau) * pos(e.profondeur)) / 100;
    litresParTrou = parTrou * 1000;
    volumeNet = pos(e.nbPoteaux) * parTrou;
  } else {
    volumeNet = (pos(e.longueur) * pos(e.largeur) * pos(e.epaisseur)) / 100;
  }
  const volume = volumeNet * (1 + pos(e.marge) / 100);
  const litres = volume * 1000;

  const rendement25 = pos(e.rendement25);
  const sacsDe = (kg: number): number =>
    rendement25 > 0 && kg > 0 ? plafond(litres / ((rendement25 * kg) / 25)) : NaN;
  const sacKg = pos(e.sacKg);
  const sacs = sacsDe(sacKg);

  const cimentKg = volume * DOSAGE_350.cimentKg;
  const sacsCiment = plafond(cimentKg / SAC_CIMENT_KG);
  const sableKg = volume * DOSAGE_350.sableKg;
  const gravierKg = volume * DOSAGE_350.gravierKg;

  const volumeToupie = plafond(volume * 2) / 2;

  const coutSacs = sacs * pos(e.prixSac);
  const coutChantier =
    sacsCiment * pos(e.prixSacCiment) +
    (sableKg / 1000) * pos(e.prixSableT) +
    (gravierKg / 1000) * pos(e.prixGravierT);
  const coutToupie = volumeToupie * pos(e.prixToupieM3);

  return {
    volumeNet,
    volume,
    litres,
    litresParTrou,
    poteauTropLarge,
    sacs25: sacsDe(25),
    sacs30: sacsDe(30),
    sacs35: sacsDe(35),
    sacs,
    rendementSac: (rendement25 * sacKg) / 25,
    cimentKg,
    sacsCiment,
    sableKg,
    sableL: sableKg / DENSITE_SABLE,
    gravierKg,
    gravierL: gravierKg / DENSITE_GRAVIER,
    eauL: volume * DOSAGE_350.eauL,
    volumeToupie,
    coutSacs,
    coutChantier,
    coutToupie,
    cout: e.fourniture === 'toupie' ? coutToupie : e.fourniture === 'chantier' ? coutChantier : coutSacs,
  };
}

type PoidsSac = '25' | '30' | '35';

const FORMES: { valeur: Forme; label: string }[] = [
  { valeur: 'rond', label: 'Rond' },
  { valeur: 'carre', label: 'Carré' },
];

/** Quantités de sable, de gravier et d'eau pour un sac de ciment de 35 kg. */
const PAR_SAC = {
  sableL: ((DOSAGE_350.sableKg / DENSITE_SABLE) * SAC_CIMENT_KG) / DOSAGE_350.cimentKg,
  gravierL: ((DOSAGE_350.gravierKg / DENSITE_GRAVIER) * SAC_CIMENT_KG) / DOSAGE_350.cimentKg,
  eauL: (DOSAGE_350.eauL * SAC_CIMENT_KG) / DOSAGE_350.cimentKg,
};

export default function Beton() {
  const [e, setE] = useMemo2<EntreesBeton>('calc-beton', DEFAUTS_BETON);
  const maj =
    <K extends keyof EntreesBeton>(cle: K) =>
    (v: EntreesBeton[K]) =>
      setE((p) => ({ ...p, [cle]: v }));

  const s = calculerBeton(e);
  const scellement = e.mode === 'scellement';
  const sacKg = e.sacKg === 25 || e.sacKg === 30 ? e.sacKg : 35;
  const marge = pos(e.marge);

  const changerSac = (v: PoidsSac) => {
    const kg = Number(v);
    setE((p) => ({ ...p, sacKg: kg, prixSac: PRIX_SACS[kg] ?? p.prixSac }));
  };

  return (
    <PageCalc
      titre="Béton & scellement"
      intro="Volume de béton pour une dalle ou le scellement de poteaux, traduit en sacs prêts à l'emploi, en dosage à la bétonnière ou en commande de toupie."
    >
      <Saisie titre="Ouvrage">
        <Bascule<ModeBeton>
          label="Type d'ouvrage"
          valeur={scellement ? 'scellement' : 'dalle'}
          options={[
            { valeur: 'dalle', label: 'Dalle' },
            { valeur: 'scellement', label: 'Scellement de poteaux' },
          ]}
          onChange={maj('mode')}
        />
        {scellement ? (
          <>
            <Nombre
              label="Nombre de poteaux"
              valeur={e.nbPoteaux}
              onChange={maj('nbPoteaux')}
              pas={1}
            />
            <Bascule<Forme>
              label="Forme du trou"
              valeur={e.formeTrou === 'carre' ? 'carre' : 'rond'}
              options={FORMES}
              onChange={maj('formeTrou')}
            />
            <Nombre
              label={e.formeTrou === 'carre' ? 'Côté du trou' : 'Diamètre du trou'}
              valeur={e.dimTrou}
              onChange={maj('dimTrou')}
              unite="cm"
              aide="Environ trois fois la largeur du poteau."
            />
            <Nombre
              label="Profondeur du trou"
              valeur={e.profondeur}
              onChange={maj('profondeur')}
              unite="cm"
              aide="Environ un tiers de la hauteur hors sol, 50 cm au minimum pour une clôture."
            />
            <Bascule<Forme>
              label="Section du poteau"
              valeur={e.formePoteau === 'rond' ? 'rond' : 'carre'}
              options={FORMES}
              onChange={maj('formePoteau')}
            />
            <Nombre
              label={e.formePoteau === 'rond' ? 'Diamètre du poteau' : 'Côté du poteau'}
              valeur={e.dimPoteau}
              onChange={maj('dimPoteau')}
              unite="cm"
              aide="Section déduite du volume du trou ; 0 pour un plot plein."
            />
          </>
        ) : (
          <>
            <Nombre label="Longueur" valeur={e.longueur} onChange={maj('longueur')} unite="m" />
            <Nombre label="Largeur" valeur={e.largeur} onChange={maj('largeur')} unite="m" />
            <Nombre
              label="Épaisseur"
              valeur={e.epaisseur}
              onChange={maj('epaisseur')}
              unite="cm"
              aide="Allée piétonne : 8 à 10 cm. Terrasse : 10 à 12 cm. Accès véhicules : 12 à 15 cm."
            />
          </>
        )}
        <Nombre
          label="Marge"
          valeur={e.marge}
          onChange={maj('marge')}
          unite="%"
          aide="Pertes, fond de forme irrégulier : 5 à 10 %."
        />
      </Saisie>

      <Saisie titre="Fourniture">
        <Bascule<Fourniture>
          label="Mode de fourniture"
          valeur={e.fourniture}
          options={[
            { valeur: 'sacs', label: 'Béton en sacs' },
            { valeur: 'chantier', label: 'Bétonnière' },
            { valeur: 'toupie', label: 'Toupie' },
          ]}
          onChange={maj('fourniture')}
        />
        {e.fourniture === 'sacs' && (
          <>
            <Bascule<PoidsSac>
              label="Poids du sac"
              valeur={String(sacKg) as PoidsSac}
              options={POIDS_SACS.map((kg) => ({
                valeur: String(kg) as PoidsSac,
                label: `${kg} kg`,
              }))}
              onChange={changerSac}
            />
            <Nombre
              label="Rendement d'un sac de 25 kg"
              valeur={e.rendement25}
              onChange={maj('rendement25')}
              unite="L"
              aide="Litres de béton gâché, d'après la fiche du fabricant ; proportionnel pour 30 et 35 kg."
            />
            <Nombre
              label={`Prix du sac de ${sacKg} kg`}
              valeur={e.prixSac}
              onChange={maj('prixSac')}
              unite="€ HT"
            />
          </>
        )}
        {e.fourniture === 'chantier' && (
          <>
            <Nombre
              label="Prix du sac de ciment de 35 kg"
              valeur={e.prixSacCiment}
              onChange={maj('prixSacCiment')}
              unite="€ HT"
            />
            <Nombre
              label="Prix du sable 0/4"
              valeur={e.prixSableT}
              onChange={maj('prixSableT')}
              unite="€ HT/t"
            />
            <Nombre
              label="Prix du gravier"
              valeur={e.prixGravierT}
              onChange={maj('prixGravierT')}
              unite="€ HT/t"
            />
          </>
        )}
        {e.fourniture === 'toupie' && (
          <Nombre
            label="Prix du béton livré"
            valeur={e.prixToupieM3}
            onChange={maj('prixToupieM3')}
            unite="€ HT/m³"
            aide="Béton prêt à l'emploi livré par camion toupie."
          />
        )}
      </Saisie>

      <Resultats>
        <Chiffre
          label="Volume de béton"
          valeur={fmt(s.volume, 3)}
          unite="m³"
          note={`soit ${fmt(s.litres, 0)} litres${marge > 0 ? `, marge de ${fmt(marge, 1)} % comprise` : ''}`}
        />
        {e.fourniture === 'sacs' && (
          <Chiffre
            label={`Sacs de ${sacKg} kg`}
            valeur={fmt(s.sacs, 0)}
            unite="sacs"
            note={`${euro(s.cout)} HT`}
          />
        )}
        {e.fourniture === 'chantier' && (
          <Chiffre
            label="Ciment, sacs de 35 kg"
            valeur={fmt(s.sacsCiment, 0)}
            unite="sacs"
            note={`${euro(s.cout)} HT avec sable et gravier`}
          />
        )}
        {e.fourniture === 'toupie' && (
          <Chiffre
            label="À commander"
            valeur={fmt(s.volumeToupie, 1)}
            unite="m³"
            note={`${euro(s.cout)} HT`}
          />
        )}

        <Ligne label="Volume théorique, sans marge" valeur={avecUnite(s.volumeNet, 'm³', 3)} />
        {scellement && (
          <Ligne label="Béton par poteau" valeur={avecUnite(s.litresParTrou, 'L', 1)} />
        )}

        {e.fourniture === 'sacs' && (
          <>
            <Ligne label="Sacs de 25 kg" valeur={avecUnite(s.sacs25, 'sacs', 0)} fort={sacKg === 25} />
            <Ligne label="Sacs de 30 kg" valeur={avecUnite(s.sacs30, 'sacs', 0)} fort={sacKg === 30} />
            <Ligne label="Sacs de 35 kg" valeur={avecUnite(s.sacs35, 'sacs', 0)} fort={sacKg === 35} />
            <Ligne
              label={`Rendement d'un sac de ${sacKg} kg`}
              valeur={avecUnite(s.rendementSac, 'L', 1)}
            />
          </>
        )}
        {e.fourniture === 'chantier' && (
          <>
            <Ligne
              label="Ciment"
              valeur={`${avecUnite(s.cimentKg, 'kg', 0)} · ${fmt(s.sacsCiment, 0)} sacs de 35 kg`}
              fort
            />
            <Ligne
              label="Sable 0/4"
              valeur={`${avecUnite(s.sableKg, 'kg', 0)} · ${avecUnite(s.sableL, 'L', 0)}`}
            />
            <Ligne
              label="Gravier"
              valeur={`${avecUnite(s.gravierKg, 'kg', 0)} · ${avecUnite(s.gravierL, 'L', 0)}`}
            />
            <Ligne label="Eau" valeur={avecUnite(s.eauL, 'L', 0)} />
          </>
        )}
        {e.fourniture === 'toupie' && (
          <Ligne
            label="Volume à commander, au demi-m³ supérieur"
            valeur={avecUnite(s.volumeToupie, 'm³', 1)}
            fort
          />
        )}
        <Ligne label="Coût de fourniture" valeur={`${euro(s.cout)} HT`} fort />

        {s.poteauTropLarge && (
          <Note>
            Le poteau est aussi large que le trou : il ne reste pas de place pour le béton.
            Vérifiez les dimensions saisies.
          </Note>
        )}
        {e.fourniture === 'sacs' && (
          <Note>
            Béton prêt à l'emploi en sac : {fmt(pos(e.rendement25), 1)} L de béton gâché pour un sac
            de 25 kg, en proportion du poids pour les sacs de 30 et 35 kg. Le rendement réel dépend
            du fabricant et de la quantité d'eau.
          </Note>
        )}
        {e.fourniture === 'chantier' && (
          <Note>
            Béton dosé à 350 kg de ciment par m³ : 680 kg de sable, 1 175 kg de gravier et 175 L
            d'eau par m³, soit pour un sac de ciment de 35 kg environ {fmt(PAR_SAC.sableL, 0)} L de
            sable, {fmt(PAR_SAC.gravierL, 0)} L de gravier et {fmt(PAR_SAC.eauL, 1)} L d'eau.
            Réduisez l'eau si les granulats sont humides.
          </Note>
        )}
        {e.fourniture === 'toupie' && (
          <Note>
            Commande arrondie au demi-mètre cube supérieur. Le prix ne comprend ni le forfait de
            transport appliqué aux petites quantités, ni la pompe éventuelle.
          </Note>
        )}
        {scellement && (
          <Note>
            Le béton remplit le trou sur toute sa profondeur, section du poteau déduite ; un fond
            drainant en gravier réduit d'autant le volume.
          </Note>
        )}
      </Resultats>
    </PageCalc>
  );
}
