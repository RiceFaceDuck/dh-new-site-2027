const MARK_CLASS = 'bg-yellow-300 text-slate-900 rounded-[3px] px-0.5 font-semibold';

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Highlight text-term matches (case-insensitive) inside a string. */
export function HighlightText({ text, terms }) {
  const str = String(text ?? '');
  const list = (terms || []).filter(Boolean);
  if (!str || list.length === 0) return str;
  const re = new RegExp(`(${list.map(escapeRe).join('|')})`, 'gi');
  const parts = str.split(re);
  return parts.map((part, i) =>
    i % 2 === 1 ? <mark key={i} className={MARK_CLASS}>{part}</mark> : part
  );
}

/** Highlight whole phone string when its digits contain any digit term. */
export function HighlightPhone({ phone, digitTerms }) {
  const str = String(phone ?? '');
  const digits = str.replace(/\D/g, '');
  const hit = digits && (digitTerms || []).some((d) => digits.includes(d) || (digits.length >= 9 && d.includes(digits)));
  return hit ? <mark className={MARK_CLASS}>{str}</mark> : str;
}
