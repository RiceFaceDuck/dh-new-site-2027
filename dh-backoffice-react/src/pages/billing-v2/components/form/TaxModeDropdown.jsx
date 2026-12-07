import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, ChevronUp, Search, ShoppingBag } from 'lucide-react';

const TAX_MODE_OPTIONS = [
  { value: 'excluded', label: 'ไม่รวมภาษี' },
  { value: 'included', label: 'รวมภาษี' }
];

export default function TaxModeDropdown({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef(null);
  const searchInputRef = useRef(null);

  const normalizedValue = value === 'included' ? 'included' : 'excluded';
  const currentOption =
    TAX_MODE_OPTIONS.find((opt) => opt.value === normalizedValue) || TAX_MODE_OPTIONS[0];

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return TAX_MODE_OPTIONS;
    return TAX_MODE_OPTIONS.filter((opt) => opt.label.toLowerCase().includes(q));
  }, [query]);

  useEffect(() => {
    if (!open) {
      setQuery('');
      return;
    }

    const handleMouseDown = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('keydown', handleKeyDown);
    const focusTimer = setTimeout(() => {
      searchInputRef.current?.focus();
    }, 10);

    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('keydown', handleKeyDown);
      clearTimeout(focusTimer);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="รูปแบบภาษี"
        className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-md bg-white hover:bg-slate-50 border border-transparent hover:border-slate-200 text-[13px] font-medium text-slate-700 transition-colors cursor-pointer select-none"
      >
        <ShoppingBag size={15} className="text-slate-500 shrink-0" />
        <span className="whitespace-nowrap">{currentOption.label}</span>
        {open ? (
          <ChevronUp size={15} className="text-blue-500 ml-1 shrink-0" />
        ) : (
          <ChevronDown size={15} className="text-blue-500 ml-1 shrink-0" />
        )}
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="ค่ากำหนดภาษีรายการสินค้า"
          className="absolute left-0 top-full mt-1.5 z-50 w-[230px] bg-white rounded-lg border border-slate-200 shadow-lg p-2"
        >
          <div className="relative">
            <Search
              size={14}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
            />
            <input
              ref={searchInputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ค้นหา"
              className="w-full h-[32px] pl-8 pr-2.5 text-[13px] text-slate-700 placeholder:text-slate-400 bg-white border border-blue-400 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div className="text-[11.5px] font-semibold text-slate-600 px-2 pt-2 pb-1">
            ค่ากำหนดภาษีรายการสินค้า
          </div>

          <div className="flex flex-col gap-0.5">
            {filteredOptions.length === 0 ? (
              <div className="px-2.5 py-2 text-[12px] text-slate-400 text-center">
                ไม่พบรายการ
              </div>
            ) : (
              filteredOptions.map((opt) => {
                const isSelected = opt.value === normalizedValue;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onChange?.(opt.value);
                      setOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-2.5 py-1.5 text-[13px] rounded-md text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#3b82f6] text-white font-medium'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span>{opt.label}</span>
                    {isSelected && <Check size={14} className="shrink-0" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
