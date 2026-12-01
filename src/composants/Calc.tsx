// Briques d'interface partagées par les calculateurs.
import { ReactNode, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

/** Formate un nombre à la française. */
export function fmt(n: number, decimales = 2): string {
  if (!Number.isFinite(n)) return '—';
  return n.toLocaleString('fr-FR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimales,
  });
}

/** Formate un montant en euros. */
export function euro(n: number): string {
  if (!Number.isFinite(n)) return '—';
  return n.toLocaleString('fr-FR', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/** État mémorisé dans le navigateur (une clé par calculateur). */
export function useMemo2<T>(cle: string, initial: T): [T, (v: T | ((p: T) => T)) => void] {
  const [val, setVal] = useState<T>(() => {
    try {
      const brut = localStorage.getItem(cle);
      return brut ? { ...initial, ...JSON.parse(brut) } : initial;
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(cle, JSON.stringify(val));
    } catch {
      /* stockage indisponible : on continue sans mémoire */
    }
  }, [cle, val]);
  return [val, setVal];
}

export function PageCalc(props: {
  titre: string;
  intro: string;
  children: ReactNode;
}) {
  return (
    <div className="page">
      <p className="fil">
        <Link to="/calculette">Calculette</Link> <span aria-hidden>›</span> {props.titre}
      </p>
      <h1>{props.titre}</h1>
      <p className="chapo">{props.intro}</p>
      <div className="calc">{props.children}</div>
    </div>
  );
}

export function Saisie(props: { titre?: string; children: ReactNode }) {
  return (
    <section className="carte calc-saisie">
      {props.titre && <h2>{props.titre}</h2>}
      <div className="champs">{props.children}</div>
    </section>
  );
}

export function Resultats(props: { titre?: string; children: ReactNode }) {
  return (
    <section className="carte calc-resultats" aria-live="polite">
      <h2>{props.titre ?? 'Résultat'}</h2>
      {props.children}
    </section>
  );
}

export function Nombre(props: {
  label: string;
  valeur: number;
  onChange: (n: number) => void;
  unite?: string;
  min?: number;
  max?: number;
  pas?: number;
  aide?: string;
}) {
  const [texte, setTexte] = useState(String(props.valeur));
  useEffect(() => {
    if (Number(texte.replace(',', '.')) !== props.valeur) setTexte(String(props.valeur));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.valeur]);
  return (
    <label className="champ">
      <span className="champ-label">{props.label}</span>
      <span className="champ-ligne">
        <input
          type="number"
          inputMode="decimal"
          value={texte}
          min={props.min ?? 0}
          max={props.max}
          step={props.pas ?? 'any'}
          onChange={(e) => {
            setTexte(e.target.value);
            const n = Number(e.target.value.replace(',', '.'));
            if (Number.isFinite(n)) props.onChange(n);
          }}
        />
        {props.unite && <span className="unite">{props.unite}</span>}
      </span>
      {props.aide && <span className="champ-aide">{props.aide}</span>}
    </label>
  );
}

export function Choix<T extends string>(props: {
  label: string;
  valeur: T;
  options: { valeur: T; label: string }[];
  onChange: (v: T) => void;
  aide?: string;
}) {
  return (
    <label className="champ">
      <span className="champ-label">{props.label}</span>
      <select value={props.valeur} onChange={(e) => props.onChange(e.target.value as T)}>
        {props.options.map((o) => (
          <option key={o.valeur} value={o.valeur}>
            {o.label}
          </option>
        ))}
      </select>
      {props.aide && <span className="champ-aide">{props.aide}</span>}
    </label>
  );
}

/** Boutons bascule, pour un choix court (2 à 4 options). */
export function Bascule<T extends string>(props: {
  label: string;
  valeur: T;
  options: { valeur: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="champ">
      <span className="champ-label">{props.label}</span>
      <div className="bascule" role="group" aria-label={props.label}>
        {props.options.map((o) => (
          <button
            key={o.valeur}
            type="button"
            className={o.valeur === props.valeur ? 'actif' : ''}
            aria-pressed={o.valeur === props.valeur}
            onClick={() => props.onChange(o.valeur)}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Le chiffre principal d'un calculateur. */
export function Chiffre(props: { label: string; valeur: string; unite?: string; note?: string }) {
  return (
    <div className="chiffre">
      <span className="chiffre-label">{props.label}</span>
      <span className="chiffre-valeur">
        {props.valeur}
        {props.unite && <small> {props.unite}</small>}
      </span>
      {props.note && <span className="chiffre-note">{props.note}</span>}
    </div>
  );
}

/** Une ligne de détail : libellé à gauche, valeur à droite. */
export function Ligne(props: { label: string; valeur: string; fort?: boolean }) {
  return (
    <div className={'ligne' + (props.fort ? ' fort' : '')}>
      <span>{props.label}</span>
      <span>{props.valeur}</span>
    </div>
  );
}

export function Note(props: { children: ReactNode }) {
  return <p className="note">{props.children}</p>;
}
