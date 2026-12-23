import { useState, useEffect, useRef, useMemo } from 'react';
import { getAuth } from 'firebase/auth';
import {
  Plus,
  CheckCircle2,
  ShieldAlert,
  Layers,
  ChevronDown,
  ChevronUp,
  Search,
  X
} from 'lucide-react';
import { productKnowledgeService } from '../../../firebase/productKnowledgeService';

function ExpandableBadgeList({ items = [], emptyText = 'ยังไม่มีข้อมูล' }) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [hasOverflow, setHasOverflow] = useState(false);
  const containerRef = useRef(null);

  const COLLAPSED_MAX_HEIGHT = 200;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const checkOverflow = () => setHasOverflow(el.scrollHeight > COLLAPSED_MAX_HEIGHT + 10);
    checkOverflow();
    const observer = new ResizeObserver(checkOverflow);
    observer.observe(el);
    return () => observer.disconnect();
  }, [items]);

  if (!items || items.length === 0) {
    return <p className="text-sm text-stone-400 italic">{emptyText}</p>;
  }

  return (
    <div className="space-y-2.5">
      <div
        ref={containerRef}
        style={{
          maxHeight: isExpanded ? 'none' : hasOverflow ? `${COLLAPSED_MAX_HEIGHT}px` : 'none'
        }}
        className="relative overflow-hidden transition-all duration-200"
      >
        <div className="flex flex-wrap gap-2">
          {items.map((item, idx) => (
            <span
              key={idx}
              className="bg-white border border-[#E5DFD5] shadow-2xs text-[#1C1917] font-normal px-2.5 py-1 rounded-[3px] text-xs sm:text-sm"
            >
              {item}
            </span>
          ))}
        </div>
      </div>

      {hasOverflow && (
        <div className="flex justify-center pt-1">
          <button
            type="button"
            onClick={() => setIsExpanded((prev) => !prev)}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-full text-xs font-heading font-semibold text-[#9A3412] bg-[#FFF4ED] hover:bg-[#FFE8D6] border border-[#FDBA74]/70 transition-colors cursor-pointer"
          >
            {isExpanded ? (
              <>
                <span>ย่อข้อมูล</span>
                <ChevronUp size={14} />
              </>
            ) : (
              <>
                <span>แสดงทั้งหมด ({items.length})</span>
                <ChevronDown size={14} />
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
}

const parseArray = (data) => {
  if (!data) return [];
  if (Array.isArray(data)) return data;
  if (typeof data === 'string') return data.split(',').map((s) => s.trim()).filter(Boolean);
  return [];
};

export default function ProductPreviewKnowledge({
  product,
  compatibleModels = [],
  compatiblePartNumbers = []
}) {
  const [creditReward, setCreditReward] = useState(2);
  const [showForm, setShowForm] = useState(null);
  const [inputValue, setInputValue] = useState('');
  const [filterText, setFilterText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [alertMessage, setAlertMessage] = useState(null);

  useEffect(() => {
    setFilterText('');
    setShowForm(null);
  }, [product?.id]);

  useEffect(() => {
    if (!showForm) return;
    productKnowledgeService.getKnowledgeCreditConfig().then((r) => setCreditReward(r));
  }, [showForm]);

  const modelsList = useMemo(() => parseArray(compatibleModels), [compatibleModels]);
  const partsList = useMemo(() => parseArray(compatiblePartNumbers), [compatiblePartNumbers]);

  const totalCount = modelsList.length + partsList.length;
  const filteredModels = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    return q ? modelsList.filter((m) => String(m).toLowerCase().includes(q)) : modelsList;
  }, [modelsList, filterText]);

  const filteredParts = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    return q ? partsList.filter((p) => String(p).toLowerCase().includes(q)) : partsList;
  }, [partsList, filterText]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!inputValue.trim()) return;

    const user = getAuth().currentUser;
    if (!user) {
      setAlertMessage({ type: 'error', text: 'กรุณาเข้าสู่ระบบก่อนเพิ่มความรู้' });
      setTimeout(() => setAlertMessage(null), 3000);
      return;
    }

    setIsSubmitting(true);
    try {
      await productKnowledgeService.submitKnowledgeApproval({
        productId: product.id,
        productName: product.name || product.id,
        userId: user.uid,
        userName: user.displayName || user.email || 'ไม่ระบุชื่อ',
        fieldType: showForm === 'models' ? 'compatibleModels' : 'compatiblePartNumbers',
        suggestedValue: inputValue.trim(),
        creditReward
      });
      setAlertMessage({ type: 'success', text: 'ส่งข้อมูลเรียบร้อยแล้ว รอผู้จัดการตรวจสอบ!' });
      setInputValue('');
      setShowForm(null);
    } catch {
      setAlertMessage({ type: 'error', text: 'เกิดข้อผิดพลาดในการส่งข้อมูล' });
    } finally {
      setIsSubmitting(false);
      setTimeout(() => setAlertMessage(null), 3000);
    }
  };

  return (
    <div className="rounded-[10px] bg-[#F4F1EB] p-4 sm:p-5 shadow-[inset_0_1px_2px_rgba(28,25,23,0.06)] space-y-5">
      {alertMessage && (
        <div
          className={`px-4 py-3 rounded-md flex items-center gap-2 text-sm font-medium ${
            alertMessage.type === 'success'
              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
              : 'bg-red-50 text-red-700 border border-red-200'
          }`}
        >
          {alertMessage.type === 'success' ? <CheckCircle2 size={18} /> : <ShieldAlert size={18} />}
          <span>{alertMessage.text}</span>
        </div>
      )}

      {/* Client-side quick search filter when list is rich (> 12 items, 0 Extra Reads) */}
      {totalCount > 12 && (
        <div className="relative">
          <Search
            size={15}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400 pointer-events-none"
          />
          <input
            type="text"
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder="พิมพ์รุ่นเครื่องหรือรหัสพาร์ทเพื่อตรวจเช็กไว..."
            className="w-full min-h-[40px] pl-9 pr-9 bg-white border border-[#D8D2C8] focus:border-[#EA580C] rounded-md text-sm text-[#1C1917] placeholder-stone-400 focus:outline-hidden"
          />
          {filterText && (
            <button
              type="button"
              onClick={() => setFilterText('')}
              aria-label="ล้างคำค้นหา"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 w-7 h-7 flex items-center justify-center text-stone-400 hover:text-[#1C1917] cursor-pointer"
            >
              <X size={14} />
            </button>
          )}
        </div>
      )}

      {/* Compatible Models (Original Pill Heading Aesthetic in Warm Stone) */}
      <div>
        <div className="flex items-center justify-between gap-2 mb-3.5">
          <h3 className="text-base sm:text-lg font-medium text-[#1C1917] inline-flex items-center gap-2 px-3.5 py-1.5 rounded-[4px] bg-[#E8E3DB] shadow-2xs">
            <Layers size={18} className="text-[#57534E]" />
            <span>Compatible Models</span>
          </h3>
          <button
            type="button"
            onClick={() => setShowForm(showForm === 'models' ? null : 'models')}
            title="แนะนำรุ่นที่รองรับ"
            aria-label="แนะนำรุ่นที่รองรับ"
            className="w-9 h-9 rounded-full flex items-center justify-center text-[#9A3412] bg-[#FFF4ED] hover:bg-[#FFE8D6] border border-[#FDBA74]/70 transition-colors cursor-pointer shrink-0"
          >
            <Plus size={16} strokeWidth={2.5} />
          </button>
        </div>

        <ExpandableBadgeList
          items={filteredModels}
          emptyText={
            filterText ? `ไม่พบรุ่นที่ตรงกับ "${filterText}"` : 'ยังไม่มีข้อมูลรุ่นที่รองรับ'
          }
        />

        {showForm === 'models' && (
          <form onSubmit={handleSubmit} className="mt-3.5 flex gap-2">
            <input
              autoFocus
              type="text"
              placeholder="ระบุรุ่นเครื่องที่รองรับ (เช่น Acer Swift 3)"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              className="flex-1 min-h-[40px] bg-white border border-[#D8D2C8] rounded-md px-3 text-sm focus:outline-hidden focus:border-[#EA580C]"
              disabled={isSubmitting}
              required
            />
            <button
              type="submit"
              disabled={isSubmitting}
              className="min-h-[40px] bg-[#23272E] hover:bg-[#EA580C] text-white px-4 rounded-md text-sm font-heading font-semibold disabled:opacity-50 transition-colors cursor-pointer"
            >
              {isSubmitting ? 'กำลังส่ง...' : 'ส่งข้อมูล'}
            </button>
          </form>
        )}
      </div>

      {/* Compatible Part Number */}
      <div>
        <div className="flex items-center justify-between gap-2 mb-3.5">
          <h3 className="text-base sm:text-lg font-medium text-[#1C1917] inline-flex items-center gap-2 px-3.5 py-1.5 rounded-[4px] bg-[#E8E3DB] shadow-2xs">
            <Layers size={18} className="text-[#57534E]" />
            <span>Compatible Part Number</span>
          </h3>
          <button
            type="button"
            onClick={() => setShowForm(showForm === 'parts' ? null : 'parts')}
            title="แนะนำรหัสพาร์ทที่รองรับ"
            aria-label="แนะนำรหัสพาร์ทที่รองรับ"
            className="w-9 h-9 rounded-full flex items-center justify-center text-[#9A3412] bg-[#FFF4ED] hover:bg-[#FFE8D6] border border-[#FDBA74]/70 transition-colors cursor-pointer shrink-0"
          >
            <Plus size={16} strokeWidth={2.5} />
          </button>
        </div>

        <ExpandableBadgeList
          items={filteredParts}
          emptyText={
            filterText ? `ไม่พบรหัสพาร์ทที่ตรงกับ "${filterText}"` : 'ยังไม่มีข้อมูลรหัสพาร์ทที่รองรับ'
          }
        />

        {showForm === 'parts' && (
          <form onSubmit={handleSubmit} className="mt-3.5 flex gap-2">
            <input
              autoFocus
              type="text"
              placeholder="ระบุรหัสพาร์ทที่ใช้งานร่วมได้ (เช่น AP12345)"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              className="flex-1 min-h-[40px] bg-white border border-[#D8D2C8] rounded-md px-3 text-sm focus:outline-hidden focus:border-[#EA580C]"
              disabled={isSubmitting}
              required
            />
            <button
              type="submit"
              disabled={isSubmitting}
              className="min-h-[40px] bg-[#23272E] hover:bg-[#EA580C] text-white px-4 rounded-md text-sm font-heading font-semibold disabled:opacity-50 transition-colors cursor-pointer"
            >
              {isSubmitting ? 'กำลังส่ง...' : 'ส่งข้อมูล'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
