import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, BookOpen, ExternalLink, Gift, Plus, Search } from 'lucide-react';
import { useFreebies } from './hooks/useFreebies';
import FreebieTable from './components/freebie/FreebieTable';
import FreebieModal from './components/freebie/FreebieModal';
import GuideModal from '../../components/common/GuideModal';

const STATUS_FILTERS = [
  { id: 'all', label: 'ทั้งหมด' },
  { id: 'active', label: 'กำลังเปิดใช้' },
  { id: 'inactive', label: 'ปิดอยู่' },
  { id: 'ended', label: 'หมดอายุ/เต็มโควต้า' }
];

export default function FreebieManagement() {
  const navigate = useNavigate();
  const {
    freebies,
    categories,
    loading,
    isModalOpen,
    setIsModalOpen,
    isProcessing,
    formData,
    setFormData,
    handleOpenModal,
    handleSave,
    handleToggleActive,
    handleDelete
  } = useFreebies();

  const [isGuideOpen, setIsGuideOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const stats = useMemo(() => {
    const now = new Date();
    let activeCount = 0;
    let endedCount = 0;
    (freebies || []).forEach((item) => {
      const isExpired = Boolean(item.endDate && new Date(item.endDate) < now);
      const isQuotaFull = Boolean(item.quotaLimit && (item.quotaUsed || 0) >= item.quotaLimit);
      if (isExpired || isQuotaFull) endedCount += 1;
      else if (item.isActive) activeCount += 1;
    });
    return {
      total: (freebies || []).length,
      active: activeCount,
      ended: endedCount
    };
  }, [freebies]);

  const filteredFreebies = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const now = new Date();
    return (freebies || []).filter((item) => {
      const isExpired = Boolean(item.endDate && new Date(item.endDate) < now);
      const isQuotaFull = Boolean(item.quotaLimit && (item.quotaUsed || 0) >= item.quotaLimit);
      const isEnded = isExpired || isQuotaFull;

      if (statusFilter === 'active' && (!item.isActive || isEnded)) return false;
      if (statusFilter === 'inactive' && (item.isActive || isEnded)) return false;
      if (statusFilter === 'ended' && !isEnded) return false;

      if (!q) return true;
      const hay = [
        item.title,
        item.itemName,
        ...(item.applicableSkus || []),
        ...(item.applicableTypes || [])
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [freebies, searchQuery, statusFilter]);

  return (
    <div className="min-h-screen bg-[#e8eff8] -m-4 md:-m-6 p-4 md:p-6 pb-14">
      <div className="max-w-6xl mx-auto space-y-5 animate-in fade-in slide-in-from-bottom-3 duration-300">
        {/* Dark Obsidian Executive Header */}
        <div className="rounded-2xl bg-gradient-to-r from-[#0f172a] via-[#172544] to-[#1d2b4f] text-white p-6 shadow-[0_14px_34px_-10px_rgba(15,23,42,0.45)]">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <button
                type="button"
                onClick={() => navigate('/managers')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300 hover:text-white mb-3 transition-colors cursor-pointer"
              >
                <ArrowLeft size={14} /> กลับไปหน้าผู้จัดการ (Managers Office)
              </button>
              <div className="flex items-center gap-3 flex-wrap">
                <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-pink-500 to-rose-600 flex items-center justify-center shadow-lg shadow-pink-500/30 shrink-0">
                  <Gift size={22} className="text-white" />
                </div>
                <div>
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h1 className="text-2xl md:text-3xl font-black tracking-tight">
                      ตั้งค่ากฎของแถม
                    </h1>
                    <button
                      type="button"
                      onClick={() => setIsGuideOpen(true)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-pink-200 bg-white/10 hover:bg-white/20 rounded-lg transition-colors cursor-pointer"
                    >
                      <BookOpen size={13} /> คู่มือการใช้งาน
                    </button>
                  </div>
                  <p className="text-xs md:text-sm text-slate-300 mt-1">
                    ซิงก์ตรงกับหน้าเปิดบิล v.2 อัตโนมัติ กำหนดเงื่อนไขยอดซื้อ หมวดหมู่ หรือโควต้าได้ทันที
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => navigate('/billing-v2')}
                className="px-4 py-2.5 bg-white/10 hover:bg-white/20 text-white text-sm font-semibold rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <ExternalLink size={15} /> ไปหน้าเปิดบิล v.2
              </button>
              <button
                type="button"
                onClick={() => handleOpenModal()}
                className="px-5 py-2.5 bg-gradient-to-r from-pink-500 to-rose-600 hover:from-pink-600 hover:to-rose-700 text-white text-sm font-bold rounded-xl shadow-lg shadow-pink-600/30 flex items-center gap-2 transition-all active:scale-95 cursor-pointer"
              >
                <Plus size={18} strokeWidth={2.5} /> สร้างกฎของแถมใหม่
              </button>
            </div>
          </div>

          {/* 3-Slot KPI Strip */}
          <div className="grid grid-cols-3 gap-3 mt-5 pt-4 border-t border-white/10">
            <div className="rounded-xl bg-white/5 px-4 py-2.5">
              <div className="text-[11px] font-medium text-slate-300">กฎของแถมทั้งหมด</div>
              <div className="text-xl font-black text-white mt-0.5 tabular-nums">{stats.total}</div>
            </div>
            <div className="rounded-xl bg-emerald-500/15 px-4 py-2.5">
              <div className="text-[11px] font-medium text-emerald-200">กำลังเปิดใช้งาน</div>
              <div className="text-xl font-black text-emerald-300 mt-0.5 tabular-nums">{stats.active}</div>
            </div>
            <div className="rounded-xl bg-amber-500/15 px-4 py-2.5">
              <div className="text-[11px] font-medium text-amber-200">หมดอายุ / เต็มโควต้า</div>
              <div className="text-xl font-black text-amber-300 mt-0.5 tabular-nums">{stats.ended}</div>
            </div>
          </div>
        </div>

        {/* Recessed Slate-Blue Command Strip */}
        <div className="rounded-xl bg-[#d8e2f0] p-3 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหาชื่อแคมเปญ, รหัส SKU หรือหมวดหมู่..."
              className="w-full pl-9 pr-3.5 py-2 rounded-lg bg-white text-sm font-medium text-slate-800 placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-blue-500/30 shadow-xs"
            />
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {STATUS_FILTERS.map((f) => {
              const active = statusFilter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setStatusFilter(f.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    active
                      ? 'bg-[#0f172a] text-white shadow-xs'
                      : 'bg-white/75 text-slate-700 hover:bg-white'
                  }`}
                >
                  {f.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Rules List */}
        <FreebieTable
          freebies={filteredFreebies}
          loading={loading}
          handleToggleActive={handleToggleActive}
          handleOpenModal={handleOpenModal}
          handleDelete={handleDelete}
        />

        {/* Create / Edit Modal */}
        <FreebieModal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          formData={formData}
          setFormData={setFormData}
          categories={categories}
          handleSave={handleSave}
          isProcessing={isProcessing}
        />

        <GuideModal
          isOpen={isGuideOpen}
          onClose={() => setIsGuideOpen(false)}
          title="คู่มือ: จัดการกฎของแถม"
          icon={Gift}
          config={{
            description:
              'ระบบสำหรับสร้างกฎเพื่อแจกของแถมอัตโนมัติ โดยระบบจะคำนวณและเพิ่มของแถมลงในบิล (หน้าเปิดบิล v.2 และหน้าร้าน) ให้ทันทีเมื่อลูกค้าซื้อสินค้าตรงตามเงื่อนไขที่กำหนดไว้',
            howTo: [
              '<strong>การสร้างกฎ:</strong> คลิก <code>สร้างกฎของแถมใหม่</code> ระบุชื่อของแถม จำนวนชิ้น และเงื่อนไขต่างๆ',
              '<strong>จำกัดเฉพาะสินค้า:</strong> สามารถระบุ SKU หรือหมวดหมู่ (TYPE) ที่ร่วมรายการ หากลูกค้าซื้อสินค้าตามที่ระบุจึงจะได้ของแถม',
              '<strong>ตั้งค่าด่วนจากหน้าเปิดบิล:</strong> กดปุ่ม <code>ของแถม</code> ในหน้า <code>/billing-v2</code> แล้วสลับไปแท็บตั้งค่ากฎเพื่อแก้ไขและซิงก์ข้อมูลได้ทันที',
              '<strong>การเปิด/ปิด:</strong> ใช้สวิตช์ Toggle เพื่อสั่งระงับชั่วคราว หรือคลิกไอคอนถังขยะเพื่อลบ'
            ],
            tips: [
              'หากต้องการแจกของให้ลูกค้าทุกคนโดยไม่สนยอดซื้อ ให้กำหนด <code>ยอดซื้อขั้นต่ำ = 0</code>',
              'ถ้าต้องการแจก 1 ชิ้น ต่อ 1 บิลเท่านั้น ให้ตั้งค่า <code>สูงสุดต่อบิล = 1</code>'
            ],
            expectedResults:
              'เมื่อมีการสร้างหรือแก้ไขกฎ ข้อมูลจะซิงก์กับหน้าเปิดบิล v.2 ทันทีโดยไม่ต้องรอแคชหมดอายุ'
          }}
        />
      </div>
    </div>
  );
}
