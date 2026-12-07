import { forwardRef, useState } from 'react';

function sanitizeNumericText(raw, { allowDecimal, allowNegative }) {
  let result = '';
  let hasDot = false;
  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw[i];
    if (ch >= '0' && ch <= '9') {
      result += ch;
    } else if (ch === '-' && allowNegative && result.length === 0) {
      result += ch;
    } else if (ch === '.' && allowDecimal && !hasDot) {
      hasDot = true;
      result += ch;
    }
  }
  return result;
}

/**
 * Reusable numeric input for billing-v2 that avoids type="number" quirks:
 * - Auto-selects all text on focus so leading/trailing 0s never stick
 * - Allows empty/intermediate typing state while focused, normalizing on blur
 * - Uses inputMode="decimal" / "numeric" without browser spinner arrows or wheel drift
 */
const NumericInput = forwardRef(function NumericInput(
  {
    value,
    onChange,
    min,
    allowDecimal = true,
    allowNegative = false,
    emptyFallback = 0,
    emitString = false,
    placeholder = '0',
    disabled = false,
    className = '',
    style,
    onFocus,
    onBlur,
    ...rest
  },
  ref
) {
  const [isFocused, setIsFocused] = useState(false);
  const [draftText, setDraftText] = useState('');

  const effectiveMin = min !== undefined ? min : (allowNegative ? undefined : 0);

  const externalText =
    value === '' || value === null || value === undefined ? '' : String(value);
  const displayValue = isFocused ? draftText : externalText;

  const handleFocus = (e) => {
    setIsFocused(true);
    setDraftText(externalText);
    const target = e.currentTarget;
    requestAnimationFrame(() => {
      if (document.activeElement === target) {
        target.select();
      }
    });
    onFocus?.(e);
  };

  const handleChange = (e) => {
    const sanitized = sanitizeNumericText(e.target.value, {
      allowDecimal,
      allowNegative
    });
    setDraftText(sanitized);

    if (emitString) {
      onChange?.(sanitized);
      return;
    }

    if (
      sanitized === '' ||
      sanitized === '-' ||
      sanitized === '.' ||
      sanitized === '-.'
    ) {
      onChange?.(emptyFallback);
      return;
    }

    const parsed = allowDecimal ? Number(sanitized) : parseInt(sanitized, 10);
    if (!Number.isFinite(parsed)) {
      onChange?.(emptyFallback);
      return;
    }

    const clamped = typeof effectiveMin === 'number' ? Math.max(effectiveMin, parsed) : parsed;
    onChange?.(clamped);
  };

  const handleBlur = (e) => {
    setIsFocused(false);
    if (emitString) {
      if (
        draftText === '' ||
        draftText === '-' ||
        draftText === '.' ||
        draftText === '-.'
      ) {
        onChange?.('');
      } else {
        const parsed = allowDecimal ? Number(draftText) : parseInt(draftText, 10);
        if (!Number.isFinite(parsed)) {
          onChange?.('');
        } else {
          const clamped = typeof effectiveMin === 'number' ? Math.max(effectiveMin, parsed) : parsed;
          onChange?.(String(clamped));
        }
      }
    } else if (
      draftText === '' ||
      draftText === '-' ||
      draftText === '.' ||
      draftText === '-.'
    ) {
      const fallback =
        typeof effectiveMin === 'number' ? Math.max(effectiveMin, emptyFallback) : emptyFallback;
      onChange?.(fallback);
    } else {
      const parsed = allowDecimal ? Number(draftText) : parseInt(draftText, 10);
      const valid = Number.isFinite(parsed) ? parsed : emptyFallback;
      const clamped = typeof effectiveMin === 'number' ? Math.max(effectiveMin, valid) : valid;
      onChange?.(clamped);
    }
    onBlur?.(e);
  };

  return (
    <input
      ref={ref}
      type="text"
      inputMode={allowDecimal ? 'decimal' : 'numeric'}
      autoComplete="off"
      disabled={disabled}
      placeholder={placeholder}
      className={className}
      style={style}
      value={displayValue}
      onFocus={handleFocus}
      onChange={handleChange}
      onBlur={handleBlur}
      {...rest}
    />
  );
});

export default NumericInput;
