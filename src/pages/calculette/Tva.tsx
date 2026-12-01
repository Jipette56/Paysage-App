// Calculateur « TVA paysagiste » : passage HT ↔ TTC, avec un devis en une ou deux parties.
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

export type Sens = 'ht' | 'ttc';
export type Taux = '20' | '10' | '5.5' | '0';
export type OuiNon = 'oui' | 'non';

export interface EntreesTva {
  /** Le montant saisi est-il hors taxes ou toutes taxes comprises ? */
  sens: Sens;
  /** Montant de la première partie (€). */
  montant: number;
  taux: Taux;
  /** Devis ventilé en deux parties à des taux différents. */
  deuxParties: OuiNon;
  /** Montant de la seconde partie (€), dans le même sens que la première. */
  montant2: number;
  taux2: Taux;
}

export interface PartTva {
  /** Taux appliqué (%). */
  taux: number;
  ht: number;
  tva: number;
  ttc: number;
}

export interface SortiesTva {
  part1: PartTva;
  /** Seconde partie, ou null si le devis n'est pas ventilé. */
  part2: PartTva | null;
  ht: number;
  tva: number;
  ttc: number;
  /** Taux moyen du devis (%) ; NaN si le total HT est nul. */
  tauxMoyen: number;
}

const pos = (n: number): number => (Number.isFinite(n) && n > 0 ? n : 0);

/** Arrondi au centime. */
const centime = (n: number): number => Math.round((n + Number.EPSILON) * 100) / 100;

const VALEUR_TAUX: Record<Taux, number> = { '20': 20, '10': 10, '5.5': 5.5, '0': 0 };

function calculerPart(montant: number, sens: Sens, taux: Taux): PartTva {
  const t = VALEUR_TAUX[taux] ?? 20;
  const m = centime(pos(montant));
  if (sens === 'ttc') {
    const ht = centime(m / (1 + t / 100));
    return { taux: t, ht, tva: centime(m - ht), ttc: m };
  }
  const tva = centime((m * t) / 100);
  return { taux: t, ht: m, tva, ttc: centime(m + tva) };
}

export function calculerTva(e: EntreesTva): SortiesTva {
  const part1 = calculerPart(e.montant, e.sens, e.taux);
  const part2 = e.deuxParties === 'oui' ? calculerPart(e.montant2, e.sens, e.taux2) : null;
  const ht = centime(part1.ht + (part2 ? part2.ht : 0));
  const tva = centime(part1.tva + (part2 ? part2.tva : 0));
  const ttc = centime(part1.ttc + (part2 ? part2.ttc : 0));
  return { part1, part2, ht, tva, ttc, tauxMoyen: ht > 0 ? (tva / ht) * 100 : NaN };
}

const OPTIONS_SENS: { valeur: Sens; label: string }[] = [
  { valeur: 'ht', label: 'Montant HT' },
  { valeur: 'ttc', label: 'Montant TTC' },
];

const OPTIONS_OUI_NON: { valeur: OuiNon; label: string }[] = [
  { valeur: 'non', label: 'Un seul taux' },
  { valeur: 'oui', label: 'Deux parties' },
];

const OPTIONS_TAUX: { valeur: Taux; label: string }[] = [
  { valeur: '20', label: '20 % — création de jardin, plantations, travaux neufs' },
  { valeur: '10', label: '10 % — certains travaux sur logement de plus de 2 ans' },
  { valeur: '5.5', label: '5,5 % — cas particuliers' },
  { valeur: '0', label: '0 % — autoliquidation ou franchise en base' },
];

const EXPLICATION: Record<Taux, string> = {
  '20': 'Taux normal : création de jardin, plantations, engazonnement, travaux neufs. C\'est le cas général en espaces verts.',
  '10': 'Taux intermédiaire : certains travaux d\'amélioration ou d\'entretien sur un logement achevé depuis plus de 2 ans. Les travaux de jardin en sont pour l\'essentiel exclus : vérifiez l\'éligibilité avant de l\'appliquer.',
  '5.5': 'Taux réduit : réservé à des cas particuliers définis par la loi. À n\'utiliser qu\'après vérification avec votre comptable.',
  '0': 'Pas de TVA facturée : autoliquidation en sous-traitance (le donneur d\'ordre déclare la TVA) ou franchise en base. La facture doit porter la mention correspondante.',
};

const DEFAUT: EntreesTva = {
  sens: 'ht',
  montant: 1000,
  taux: '20',
  deuxParties: 'non',
  montant2: 0,
  taux2: '10',
};

export default function Tva() {
  const [e, setE] = useMemo2<EntreesTva>('calc-tva', DEFAUT);
  const maj =
    <K extends keyof EntreesTva>(cle: K) =>
    (v: EntreesTva[K]) =>
      setE((p) => ({ ...p, [cle]: v }));

  const s = calculerTva(e);
  const suffixe = e.sens === 'ht' ? '€ HT' : '€ TTC';
  const pourcent = (t: number) => `${fmt(t, 1)} %`;

  return (
    <PageCalc
      titre="TVA paysagiste"
      intro="Passez du HT au TTC (ou l'inverse) au bon taux, et ventilez un devis en deux parties soumises à des taux différents."
    >
      <Saisie titre="Montant">
        <Bascule label="Je saisis un" valeur={e.sens} options={OPTIONS_SENS} onChange={maj('sens')} />
        <Bascule
          label="Ventilation du devis"
          valeur={e.deuxParties}
          options={OPTIONS_OUI_NON}
          onChange={maj('deuxParties')}
        />
        <Nombre
          label={e.deuxParties === 'oui' ? 'Montant de la partie 1' : 'Montant'}
          valeur={e.montant}
          onChange={maj('montant')}
          unite={suffixe}
        />
        <Choix
          label={e.deuxParties === 'oui' ? 'Taux de la partie 1' : 'Taux de TVA'}
          valeur={e.taux}
          options={OPTIONS_TAUX}
          onChange={maj('taux')}
          aide={EXPLICATION[e.taux]}
        />
      </Saisie>

      {e.deuxParties === 'oui' && (
        <Saisie titre="Seconde partie du devis">
          <Nombre
            label="Montant de la partie 2"
            valeur={e.montant2}
            onChange={maj('montant2')}
            unite={suffixe}
          />
          <Choix
            label="Taux de la partie 2"
            valeur={e.taux2}
            options={OPTIONS_TAUX}
            onChange={maj('taux2')}
            aide={EXPLICATION[e.taux2]}
          />
        </Saisie>
      )}

      <Resultats>
        <Chiffre
          label={e.sens === 'ht' ? 'Total TTC' : 'Total HT'}
          valeur={euro(e.sens === 'ht' ? s.ttc : s.ht)}
          note={
            s.part2
              ? `Taux moyen du devis : ${Number.isFinite(s.tauxMoyen) ? pourcent(s.tauxMoyen) : '—'}`
              : `TVA à ${pourcent(s.part1.taux)}`
          }
        />
        <Chiffre label="Dont TVA" valeur={euro(s.tva)} />

        {s.part2 && (
          <>
            <Ligne label={`Partie 1 — HT (TVA ${pourcent(s.part1.taux)})`} valeur={euro(s.part1.ht)} />
            <Ligne label="Partie 1 — TVA" valeur={euro(s.part1.tva)} />
            <Ligne label="Partie 1 — TTC" valeur={euro(s.part1.ttc)} />
            <Ligne label={`Partie 2 — HT (TVA ${pourcent(s.part2.taux)})`} valeur={euro(s.part2.ht)} />
            <Ligne label="Partie 2 — TVA" valeur={euro(s.part2.tva)} />
            <Ligne label="Partie 2 — TTC" valeur={euro(s.part2.ttc)} />
          </>
        )}
        <Ligne label="Total HT" valeur={euro(s.ht)} fort={e.sens === 'ttc'} />
        <Ligne label="Total TVA" valeur={euro(s.tva)} />
        <Ligne label="Total TTC" valeur={euro(s.ttc)} fort={e.sens === 'ht'} />

        <Note>
          Les montants sont arrondis au centime, partie par partie. Ce calculateur applique le taux
          que vous choisissez : il ne vérifie pas que le chantier y a droit. En cas de doute, le
          taux de 20 % est le cas général en création et en plantation.
        </Note>
        <Note>
          Le taux de 10 % ne concerne que certains travaux sur des logements achevés depuis plus de
          2 ans, et la plupart des travaux d'espaces verts en sont exclus. Avant de l'appliquer,
          vérifiez l'éligibilité et les justificatifs à conserver auprès de votre expert-comptable
          ou du service des impôts.
        </Note>
        {(e.taux === '0' || (e.deuxParties === 'oui' && e.taux2 === '0')) && (
          <Note>
            Sans TVA facturée (autoliquidation en sous-traitance ou franchise en base), la facture
            doit comporter la mention légale adaptée à votre situation : faites valider sa
            formulation par votre comptable.
          </Note>
        )}
        <Note>
          Crédit d'impôt : les « petits travaux de jardinage » réalisés dans le cadre des services
          à la personne peuvent ouvrir droit, pour le client particulier, à un crédit d'impôt de
          50 % des sommes payées, dans la limite d'un plafond annuel. Seul l'entretien courant est
          visé (pas la création ni l'aménagement), et l'entreprise doit remplir les conditions des
          services à la personne. Ce crédit ne modifie pas la TVA ; les règles et plafonds
          évoluent, vérifiez-les avec votre expert-comptable.
        </Note>
      </Resultats>
    </PageCalc>
  );
}
