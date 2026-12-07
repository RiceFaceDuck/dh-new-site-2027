import { useState } from 'react';
import { Plus, Trash2, RefreshCw, X } from 'lucide-react';
import toast from 'react-hot-toast';

/**
 * 🛡️ Top-Level OptionInput Component
 * แยกออกมานอก ProductVariants เพื่อป้องกัน React unmount/remount จนคีย์บอร์ดหลุดโฟกัสขณะพิมพ์
 */
function VariantOptionInput({ opt, index, onAddValue, onRemoveValue }) {
  const [tempVal, setTempVal] = useState('');

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && tempVal.trim()) {
      e.preventDefault();
      onAddValue(index, tempVal.trim());
      setTempVal('');
    }
  };

  return (
    <div className="flex-1 min-w-0">
      <div className="flex gap-2">
        <input
          type="text"
          value={tempVal}
          onChange={e => setTempVal(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={`พิมพ์ค่า "${opt.name}" (เช่น แดง) แล้วกด Enter`}
          className="flex-1 h-9 px-3 bg-slate-100/90 dark:bg-slate-800 rounded-lg text-sm text-slate-900 dark:text-slate-100 outline-none focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-slate-900/15 dark:focus:ring-orange-500/40 transition-all font-medium"
        />
        <button
          type="button"
          onClick={() => {
            if (tempVal.trim()) {
              onAddValue(index, tempVal.trim());
              setTempVal('');
            }
          }}
          className="h-9 px-3 rounded-lg bg-slate-200/80 hover:bg-slate-300 dark:bg-slate-700 dark:hover:bg-slate-600 text-xs font-bold text-slate-800 dark:text-slate-100 transition-colors cursor-pointer shrink-0"
        >
          เพิ่มค่า
        </button>
      </div>
      {(opt.values || []).length > 0 && (
        <div className="flex flex-wrap gap-1.5 mt-2">
          {(opt.values || []).map((v, vIndex) => (
            <span
              key={v}
              className="px-2.5 py-1 bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 rounded-md text-xs font-semibold inline-flex items-center gap-1.5"
            >
              {v}
              <button
                type="button"
                onClick={() => onRemoveValue(index, vIndex)}
                className="p-0.5 rounded hover:bg-rose-500/15 hover:text-rose-600 text-slate-400 transition-colors cursor-pointer"
                title="ลบค่านี้"
              >
                <X size={12} />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ProductVariants({ form, setForm }) {
  const [newOptionName, setNewOptionName] = useState('');

  const handleAddOption = () => {
    const cleanName = newOptionName.trim();
    if (!cleanName) return;
    if ((form.variantOptions || []).some(opt => opt.name === cleanName)) {
      toast.error('ชื่อตัวเลือกนี้มีอยู่แล้ว');
      return;
    }
    setForm(prev => ({
      ...prev,
      variantOptions: [...(prev.variantOptions || []), { name: cleanName, values: [] }]
    }));
    setNewOptionName('');
  };

  const handleRemoveOption = (index) => {
    setForm(prev => ({
      ...prev,
      variantOptions: (prev.variantOptions || []).filter((_, i) => i !== index)
    }));
  };

  const handleAddOptionValue = (optionIndex, val) => {
    setForm(prev => {
      const updatedOptions = [...(prev.variantOptions || [])];
      const target = updatedOptions[optionIndex];
      if (!target || target.values.includes(val)) return prev;
      updatedOptions[optionIndex] = { ...target, values: [...target.values, val] };
      return { ...prev, variantOptions: updatedOptions };
    });
  };

  const handleRemoveOptionValue = (optionIndex, valueIndex) => {
    setForm(prev => {
      const updatedOptions = [...(prev.variantOptions || [])];
      const target = updatedOptions[optionIndex];
      if (!target) return prev;
      updatedOptions[optionIndex] = {
        ...target,
        values: target.values.filter((_, i) => i !== valueIndex)
      };
      return { ...prev, variantOptions: updatedOptions };
    });
  };

  const generateId = () =>
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `var-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  const generateVariants = () => {
    const currentOpts = form.variantOptions || [];
    if (currentOpts.length === 0) {
      toast(t => (
        <div className="flex flex-col gap-2 p-1 text-slate-800">
          <div className="text-sm font-bold">ไม่มีตัวเลือกย่อย</div>
          <div className="text-xs text-slate-500">คุณไม่มีตัวเลือกย่อย ระบบจะล้างรายการรุ่นย่อยทั้งหมด ยืนยันหรือไม่?</div>
          <div className="flex gap-2 justify-end mt-1">
            <button
              type="button"
              onClick={() => toast.dismiss(t.id)}
              className="px-2.5 py-1 text-xs font-semibold rounded bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
            >
              ยกเลิก
            </button>
            <button
              type="button"
              onClick={() => {
                toast.dismiss(t.id);
                setForm(prev => ({ ...prev, variants: [] }));
                toast.success('ล้างรายการรุ่นย่อยแล้ว');
              }}
              className="px-2.5 py-1 text-xs font-semibold rounded bg-amber-600 hover:bg-amber-700 text-white shadow-xs transition-colors cursor-pointer"
            >
              ยืนยันล้างข้อมูล
            </button>
          </div>
        </div>
      ), { duration: 5000 });
      return;
    }

    for (const opt of currentOpts) {
      if (!opt.values || opt.values.length === 0) {
        toast.error(`ตัวเลือก "${opt.name}" ยังไม่มีค่า (เช่น แดง, ดำ) กรุณาใส่ให้ครบก่อนสร้างตาราง`);
        return;
      }
    }

    const cartesian = (options, currentAttr = {}, index = 0, results = []) => {
      if (index === options.length) {
        results.push({ attributes: currentAttr });
        return results;
      }
      const opt = options[index];
      for (const val of opt.values) {
        cartesian(options, { ...currentAttr, [opt.name]: val }, index + 1, results);
      }
      return results;
    };

    const newCombinations = cartesian(currentOpts);

    setForm(prev => {
      const existingVariants = prev.variants || [];
      const newVariants = newCombinations.map(combo => {
        const existing = existingVariants.find(
          v => JSON.stringify(v.attributes || {}) === JSON.stringify(combo.attributes)
        );
        if (existing) return existing;

        const attrValues = Object.values(combo.attributes).join('-').replace(/\//g, '-');
        return {
          id: generateId(),
          sku: `${prev.sku ? `${prev.sku}-` : 'SKU-'}${attrValues.toUpperCase()}`,
          attributes: combo.attributes,
          price: prev.Price || 0,
          retailPrice: prev.retailPrice || 0,
          stockQuantity: 0,
          isActive: true
        };
      });
      return { ...prev, variants: newVariants };
    });
  };

  const handleVariantChange = (index, field, value) => {
    setForm(prev => {
      const updatedVariants = [...(prev.variants || [])];
      let nextVal = value;
      if (['price', 'retailPrice', 'stockQuantity'].includes(field)) {
        nextVal = value === '' ? 0 : Number(value);
      } else if (field === 'sku') {
        nextVal = String(value || '').replace(/\//g, '-').toUpperCase();
      }
      updatedVariants[index] = { ...updatedVariants[index], [field]: nextVal };
      return { ...prev, variants: updatedVariants };
    });
  };

  const handleRemoveVariant = (index) => {
    setForm(prev => ({
      ...prev,
      variants: (prev.variants || []).filter((_, i) => i !== index)
    }));
  };

  return (
    <div className="space-y-4">
      {/* Step 1: Add Option Name */}
      <div className="flex gap-2">
        <input
          type="text"
          value={newOptionName}
          onChange={e => setNewOptionName(e.target.value)}
          placeholder="เพิ่มตัวเลือก เช่น สี, ขนาด, ผิวหน้าจอ, ความจุ..."
          className="flex-1 h-10 px-3 bg-slate-100/90 dark:bg-slate-800 rounded-lg text-sm text-slate-900 dark:text-slate-100 outline-none focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-slate-900/15 dark:focus:ring-orange-500/40 transition-all font-medium placeholder:text-slate-400"
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); handleAddOption(); } }}
        />
        <button
          type="button"
          onClick={handleAddOption}
          className="h-10 px-4 bg-slate-900 hover:bg-slate-800 dark:bg-orange-600 dark:hover:bg-orange-500 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer active:scale-95 shrink-0"
        >
          <Plus size={15} strokeWidth={2.5} /> เพิ่มตัวเลือก
        </button>
      </div>

      {/* Options List */}
      {form.variantOptions && form.variantOptions.length > 0 && (
        <div className="space-y-3 p-3.5 rounded-xl bg-slate-100/80 dark:bg-slate-800/50">
          {form.variantOptions.map((opt, index) => (
            <div key={opt.name || index} className="flex flex-col sm:flex-row gap-3 p-3 rounded-lg bg-white dark:bg-slate-900 shadow-2xs">
              <div className="w-full sm:w-1/4 flex justify-between items-center sm:items-start">
                <span className="font-bold text-slate-800 dark:text-slate-100 mt-1 text-sm">{opt.name}</span>
                <button
                  type="button"
                  onClick={() => handleRemoveOption(index)}
                  className="text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 p-1 rounded cursor-pointer"
                  title="ลบตัวเลือก"
                >
                  <Trash2 size={15} />
                </button>
              </div>
              <VariantOptionInput
                opt={opt}
                index={index}
                onAddValue={handleAddOptionValue}
                onRemoveValue={handleRemoveOptionValue}
              />
            </div>
          ))}

          <div className="flex justify-end pt-1">
            <button
              type="button"
              onClick={generateVariants}
              className="px-4 py-2 bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 rounded-lg text-xs font-bold flex items-center gap-2 transition-all cursor-pointer active:scale-95"
            >
              <RefreshCw size={14} /> สร้างตารางรุ่นย่อย (Generate)
            </button>
          </div>
        </div>
      )}

      {/* Step 2: Variants Table */}
      {form.variants && form.variants.length > 0 && (
        <div className="rounded-lg overflow-x-auto bg-slate-100/60 dark:bg-slate-800/50">
          <table className="w-full text-sm text-left text-slate-600 dark:text-slate-300">
            <thead className="text-[11px] text-slate-500 dark:text-slate-400 uppercase tracking-wider bg-slate-100 dark:bg-slate-800">
              <tr>
                <th className="px-4 py-2.5">ตัวเลือก</th>
                <th className="px-4 py-2.5">SKU</th>
                <th className="px-4 py-2.5 text-right">ราคาปลีก</th>
                <th className="px-4 py-2.5 text-right">สต็อก</th>
                <th className="px-4 py-2.5 text-center">เปิดขาย</th>
                <th className="px-4 py-2.5"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70 dark:divide-slate-700/70 bg-white dark:bg-slate-900">
              {form.variants.map((v, index) => (
                <tr key={v.id || index} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-2.5 font-semibold text-slate-900 dark:text-slate-100">
                    {Object.values(v.attributes || {}).join(' / ')}
                  </td>
                  <td className="px-4 py-2">
                    <input
                      type="text"
                      value={v.sku || ''}
                      onChange={e => handleVariantChange(index, 'sku', e.target.value)}
                      className="w-full h-8 px-2.5 bg-slate-100 dark:bg-slate-800 rounded-md outline-none font-mono text-xs text-slate-900 dark:text-slate-100"
                    />
                  </td>
                  <td className="px-4 py-2">
                    <input
                      type="number"
                      min="0"
                      value={v.retailPrice}
                      onChange={e => handleVariantChange(index, 'retailPrice', e.target.value)}
                      className="w-24 ml-auto block h-8 px-2.5 bg-slate-100 dark:bg-slate-800 rounded-md outline-none text-right font-bold tabular-nums text-xs text-slate-900 dark:text-slate-100"
                    />
                  </td>
                  <td className="px-4 py-2">
                    <input
                      type="number"
                      min="0"
                      value={v.stockQuantity}
                      onChange={e => handleVariantChange(index, 'stockQuantity', e.target.value)}
                      className="w-20 ml-auto block h-8 px-2.5 bg-slate-100 dark:bg-slate-800 rounded-md outline-none text-right font-bold tabular-nums text-xs text-slate-900 dark:text-slate-100"
                    />
                  </td>
                  <td className="px-4 py-2 text-center">
                    <input
                      type="checkbox"
                      checked={Boolean(v.isActive)}
                      onChange={e => handleVariantChange(index, 'isActive', e.target.checked)}
                      className="cursor-pointer w-4 h-4 rounded text-slate-900"
                    />
                  </td>
                  <td className="px-4 py-2 text-center">
                    <button
                      type="button"
                      onClick={() => handleRemoveVariant(index)}
                      className="text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 p-1 rounded cursor-pointer"
                      title="ลบแถวนี้"
                    >
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
