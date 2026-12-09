const STRONG_CLASS = 'bg-yellow-300 text-slate-900 rounded-[3px] px-0.5 font-semibold';
const WEAK_CLASS = 'bg-yellow-100 text-slate-800 rounded-[3px] px-0.5';

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Highlight matches inside a name: strong terms (key word / legacy ID) dark yellow, weak terms light yellow.
 * Legacy ID is only highlighted at the very start of the name.
 */
export function HighlightText({ text, strongTerms, weakTerms, legacyId }) {
  const str = String(text ?? '');
  const strong = (strongTerms || []).filter(Boolean);
  const weak = (weakTerms || []).filter(Boolean);
  if (!str) return str;

  let head = null;
  let rest = str;
  if (legacyId) {
    const m = str.match(/^\s*(\d+)/);
    if (m && m[1] === legacyId) {
      head = <mark key="id" className={STRONG_CLASS}>{m[0]}</mark>;
      rest = str.slice(m[0].length);
    }
  }

  const all = [...strong, ...weak].sort((a, b) => b.length - a.length);
  if (all.length === 0) return head ? [head, rest] : str;
  const strongSet = new Set(strong.map((t) => t.toLowerCase()));
  const re = new RegExp(`(${all.map(escapeRe).join('|')})`, 'gi');
  const parts = rest.split(re).map((part, i) => {
    if (i % 2 === 0) return part;
    const cls = strongSet.has(part.toLowerCase()) ? STRONG_CLASS : WEAK_CLASS;
    return <mark key={i} className={cls}>{part}</mark>;
  });
  return head ? [head, ...parts] : parts;
}

/** Highlight whole phone string when its digits contain any digit term. */
export function HighlightPhone({ phone, digitTerms }) {
  const str = String(phone ?? '');
  const digits = str.replace(/\D/g, '');
  const hit = digits && (digitTerms || []).some((d) => digits.includes(d) || (digits.length >= 9 && d.includes(digits)));
  return hit ? <mark className={STRONG_CLASS}>{str}</mark> : str;
}
