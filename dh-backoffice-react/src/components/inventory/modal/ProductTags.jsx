import { useState } from 'react';
import { Info, X } from 'lucide-react';

export default function ProductTags({ form, addArrayItem, removeArrayItem }) {
  const [tagInput, setTagInput] = useState('');
  const tagsList = form.tags || [];

  return (
    <div>
      <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
        <Info size={13} /> Tags ค้นหา ({tagsList.length})
      </label>
      <div className="flex flex-wrap items-center gap-1.5 p-2.5 rounded-lg bg-slate-100/90 dark:bg-slate-800 min-h-[44px]">
        {tagsList.map(t => (
          <span
            key={t}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white dark:bg-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 shadow-2xs"
          >
            {t}
            <button
              type="button"
              onClick={() => removeArrayItem('tags', t)}
              className="text-slate-400 hover:text-rose-500 transition-colors cursor-pointer"
              title="ลบแท็ก"
            >
              <X size={12} />
            </button>
          </span>
        ))}
        <input
          type="text"
          placeholder="พิมพ์คำค้นหาแล้วกด Enter..."
          value={tagInput}
          onChange={e => setTagInput(e.target.value)}
          onKeyDown={e => addArrayItem(e, 'tags', tagInput, setTagInput)}
          className="flex-1 min-w-[160px] bg-transparent text-sm outline-none text-slate-800 dark:text-slate-100 placeholder:text-slate-400"
        />
      </div>
    </div>
  );
}
