import React, { useState } from 'react';
import {
  Plus,
  Trash2,
  RotateCcw,
  AlertTriangle,
  Sparkles,
  FileText,
  MessageSquareMore,
  ArrowUp,
  ArrowDown,
  ExternalLink
} from 'lucide-react';

const ACCENT_OPTIONS = [
  { id: 'emerald', label: 'เขียว', dot: 'bg-emerald-500' },
  { id: 'sky', label: 'ฟ้า', dot: 'bg-sky-500' },
  { id: 'indigo', label: 'น้ำเงิน', dot: 'bg-indigo-500' },
  { id: 'amber', label: 'เหลืองอำพัน', dot: 'bg-amber-500' },
  { id: 'violet', label: 'ม่วง', dot: 'bg-violet-500' },
  { id: 'slate', label: 'เทาเข้ม', dot: 'bg-slate-600' }
];

const NOTICE_TONE_OPTIONS = [
  { id: 'amber', label: 'เตือนสำคัญ (เหลือง)' },
  { id: 'sky', label: 'ข้อมูลแนะนำ (ฟ้า)' },
  { id: 'emerald', label: 'สิทธิประโยชน์ (เขียว)' },
  { id: 'slate', label: 'หมายเหตุทั่วไป (เทา)' }
];

const EDITOR_TABS = [
  { id: 'basic', label: '1. ข้อมูลหลัก & กล่องแจ้งเตือน', icon: FileText },
  { id: 'content', label: '2. จุดเด่น & เนื้อหาหลัก', icon: Sparkles },
  { id: 'faq_cta', label: '3. คำถามพบบ่อย & ปุ่มติดต่อ', icon: MessageSquareMore }
];

const inputClass =
  'w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all';
const labelClass = 'block text-xs font-bold text-slate-700 mb-1.5';

export default function InfoHelpPageEditor({
  page,
  forbiddenTerms = [],
  onUpdatePage,
  onResetDefault
}) {
  const [activeTab, setActiveTab] = useState('basic');

  if (!page) return null;

  const updateField = (field, value) => {
    onUpdatePage((prev) => ({ ...prev, [field]: value }));
  };

  const updateNotice = (field, value) => {
    onUpdatePage((prev) => ({
      ...prev,
      noticeBox: { ...prev.noticeBox, [field]: value }
    }));
  };

  const updateCta = (field, value) => {
    onUpdatePage((prev) => ({
      ...prev,
      cta: { ...prev.cta, [field]: value }
    }));
  };

  // Highlights helpers
  const addHighlight = () => {
    onUpdatePage((prev) => ({
      ...prev,
      highlights: [
        ...(prev.highlights || []),
        { id: `hl-${Date.now()}`, title: 'หัวข้อจุดเด่นใหม่', description: 'คำอธิบายสั้นๆ ที่ช่วยให้ลูกค้าเข้าใจง่าย' }
      ]
    }));
  };

  const updateHighlight = (index, field, value) => {
    onUpdatePage((prev) => {
      const next = [...(prev.highlights || [])];
      next[index] = { ...next[index], [field]: value };
      return { ...prev, highlights: next };
    });
  };

  const removeHighlight = (index) => {
    onUpdatePage((prev) => ({
      ...prev,
      highlights: (prev.highlights || []).filter((_, i) => i !== index)
    }));
  };

  // Sections helpers
  const addSection = () => {
    onUpdatePage((prev) => ({
      ...prev,
      sections: [
        ...(prev.sections || []),
        { id: `sec-${Date.now()}`, heading: 'หัวข้อเนื้อหาใหม่', body: '', bullets: [''] }
      ]
    }));
  };

  const updateSection = (index, field, value) => {
    onUpdatePage((prev) => {
      const next = [...(prev.sections || [])];
      next[index] = { ...next[index], [field]: value };
      return { ...prev, sections: next };
    });
  };

  const moveSection = (index, dir) => {
    onUpdatePage((prev) => {
      const list = [...(prev.sections || [])];
      const target = index + dir;
      if (target < 0 || target >= list.length) return prev;
      [list[index], list[target]] = [list[target], list[index]];
      return { ...prev, sections: list };
    });
  };

  const removeSection = (index) => {
    onUpdatePage((prev) => ({
      ...prev,
      sections: (prev.sections || []).filter((_, i) => i !== index)
    }));
  };

  const updateBullet = (secIdx, bIdx, value) => {
    onUpdatePage((prev) => {
      const next = [...(prev.sections || [])];
      const bullets = [...(next[secIdx].bullets || [])];
      bullets[bIdx] = value;
      next[secIdx] = { ...next[secIdx], bullets };
      return { ...prev, sections: next };
    });
  };

  const addBullet = (secIdx) => {
    onUpdatePage((prev) => {
      const next = [...(prev.sections || [])];
      next[secIdx] = { ...next[secIdx], bullets: [...(next[secIdx].bullets || []), ''] };
      return { ...prev, sections: next };
    });
  };

  const removeBullet = (secIdx, bIdx) => {
    onUpdatePage((prev) => {
      const next = [...(prev.sections || [])];
      next[secIdx] = {
        ...next[secIdx],
        bullets: (next[secIdx].bullets || []).filter((_, i) => i !== bIdx)
      };
      return { ...prev, sections: next };
    });
  };

  // FAQ helpers
  const addFaq = () => {
    onUpdatePage((prev) => ({
      ...prev,
      faqs: [
        ...(prev.faqs || []),
        { id: `faq-${Date.now()}`, question: 'คำถามที่ลูกค้ามักสงสัย?', answer: 'คำตอบที่ชัดเจนและเข้าใจง่าย' }
      ]
    }));
  };

  const updateFaq = (index, field, value) => {
    onUpdatePage((prev) => {
      const next = [...(prev.faqs || [])];
      next[index] = { ...next[index], [field]: value };
      return { ...prev, faqs: next };
    });
  };

  const removeFaq = (index) => {
    onUpdatePage((prev) => ({
      ...prev,
      faqs: (prev.faqs || []).filter((_, i) => i !== index)
    }));
  };

  return (
    <div className="bg-white border border-slate-200/90 rounded-2xl shadow-xs overflow-hidden">
      {/* Top Page Bar */}
      <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 bg-slate-50/60">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-base font-black text-slate-900">{page.footerLabel}</h3>
            <span
              className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold ${
                page.enabled !== false
                  ? 'bg-emerald-100 text-emerald-700'
                  : 'bg-slate-200 text-slate-600'
              }`}
            >
              {page.enabled !== false ? 'กำลังแสดงผล' : 'ซ่อนอยู่'}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5">
            <span>URL หน้าบ้าน:</span>
            <code className="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-blue-700 font-mono text-[11px]">
              /info/{page.slug}
            </code>
          </p>
        </div>

        <button
          type="button"
          onClick={onResetDefault}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-slate-600 bg-white hover:bg-slate-100 border border-slate-200 transition-colors cursor-pointer"
        >
          <RotateCcw size={13} />
          คืนค่าเนื้อหาเริ่มต้น
        </button>
      </div>

      {/* Forbidden copywriting guard */}
      {forbiddenTerms.length > 0 && (
        <div className="mx-5 mt-4 p-3.5 rounded-xl bg-amber-50 border border-amber-300 flex items-start gap-2.5 text-amber-900">
          <AlertTriangle size={18} className="text-amber-600 shrink-0 mt-0.5" />
          <div className="text-xs leading-relaxed">
            <p className="font-extrabold">ตรวจพบคำที่ควรหลีกเลี่ยงสำหรับสินค้าอะไหล่: {forbiddenTerms.join(', ')}</p>
            <p className="mt-0.5 text-amber-800">
              กรุณาปรับถ้อยคำให้เป็นการเทียบรุ่น/พาร์ทและสเป็กอย่างละเอียดก่อนบันทึก เพื่อป้องกันความเข้าใจคลาดเคลื่อนของลูกค้าค่ะ
            </p>
          </div>
        </div>
      )}

      {/* Sub-tabs */}
      <div className="px-5 pt-4 border-b border-slate-100 flex flex-wrap gap-2">
        {EDITOR_TABS.map((tab) => {
          const TabIcon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
                active
                  ? 'border-blue-600 text-blue-700'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <TabIcon size={14} />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab Body */}
      <div className="p-5 sm:p-6 space-y-6">
        {activeTab === 'basic' && (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>ชื่อเมนูที่แสดงในฟุตเตอร์</label>
                <input
                  type="text"
                  value={page.footerLabel || ''}
                  onChange={(e) => updateField('footerLabel', e.target.value)}
                  className={inputClass}
                  placeholder="เช่น บริการหลังการขาย"
                />
              </div>
              <div>
                <label className={labelClass}>ป้ายหมวดย่อยด้านบนหัวข้อ (Badge)</label>
                <input
                  type="text"
                  value={page.badge || ''}
                  onChange={(e) => updateField('badge', e.target.value)}
                  className={inputClass}
                  placeholder="เช่น ดูแลหลังการขาย & การเคลมอะไหล่"
                />
              </div>
            </div>

            <div>
              <label className={labelClass}>หัวข้อหลักของหน้า (Page Title)</label>
              <input
                type="text"
                value={page.title || ''}
                onChange={(e) => updateField('title', e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label className={labelClass}>คำโปรยใต้หัวข้อ (Subtitle)</label>
              <textarea
                rows={3}
                value={page.subtitle || ''}
                onChange={(e) => updateField('subtitle', e.target.value)}
                className={inputClass}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>ข้อความวันที่อัปเดตล่าสุด</label>
                <input
                  type="text"
                  value={page.updatedAtLabel || ''}
                  onChange={(e) => updateField('updatedAtLabel', e.target.value)}
                  className={inputClass}
                  placeholder="อัปเดตล่าสุด: ธันวาคม 2569"
                />
              </div>
              <div>
                <label className={labelClass}>โทนสีประจำหน้า</label>
                <div className="flex flex-wrap gap-2 pt-1">
                  {ACCENT_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updateField('accentColor', opt.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                        page.accentColor === opt.id
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <span className={`w-2.5 h-2.5 rounded-full ${opt.dot}`} />
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Notice Box Config */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h4 className="text-sm font-extrabold text-slate-800">กล่องแจ้งเตือน / ข้อควรรู้สำคัญ</h4>
                  <p className="text-xs text-slate-500">เหมาะสำหรับเน้นคำแนะนำเรื่องการเทียบรุ่นอะไหล่ หรือสิทธิพิเศษ</p>
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(page.noticeBox?.enabled)}
                    onChange={(e) => updateNotice('enabled', e.target.checked)}
                    className="w-4 h-4 rounded accent-blue-600"
                  />
                  เปิดแสดงกล่องนี้
                </label>
              </div>

              {page.noticeBox?.enabled && (
                <div className="space-y-3 pt-2 border-t border-slate-200/70">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className={labelClass}>หัวข้อในกล่อง</label>
                      <input
                        type="text"
                        value={page.noticeBox?.title || ''}
                        onChange={(e) => updateNotice('title', e.target.value)}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className={labelClass}>โทนสีกล่อง</label>
                      <select
                        value={page.noticeBox?.tone || 'amber'}
                        onChange={(e) => updateNotice('tone', e.target.value)}
                        className={inputClass}
                      >
                        {NOTICE_TONE_OPTIONS.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className={labelClass}>ข้อความในกล่อง</label>
                    <textarea
                      rows={3}
                      value={page.noticeBox?.content || ''}
                      onChange={(e) => updateNotice('content', e.target.value)}
                      className={inputClass}
                    />
                  </div>
                </div>
              )}
            </div>
          </>
        )}

        {activeTab === 'content' && (
          <>
            {/* Highlights */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-extrabold text-slate-800">การ์ดจุดเด่น (Highlights)</h4>
                  <p className="text-xs text-slate-500">แนะนำ 3 การ์ดเพื่อให้เรียงสวยพอดี 1 แถวบนหน้าจอคอมพิวเตอร์</p>
                </div>
                <button
                  type="button"
                  onClick={addHighlight}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold transition-colors cursor-pointer"
                >
                  <Plus size={14} /> เพิ่มจุดเด่น
                </button>
              </div>

              <div className="space-y-3">
                {(page.highlights || []).map((hl, idx) => (
                  <div key={hl.id || idx} className="p-4 rounded-xl bg-slate-50/80 border border-slate-200/80 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold text-slate-500">จุดเด่นที่ {idx + 1}</span>
                      <button
                        type="button"
                        onClick={() => removeHighlight(idx)}
                        className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 transition-colors cursor-pointer"
                        title="ลบจุดเด่นนี้"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                    <input
                      type="text"
                      value={hl.title || ''}
                      onChange={(e) => updateHighlight(idx, 'title', e.target.value)}
                      className={inputClass}
                      placeholder="หัวข้อจุดเด่น"
                    />
                    <textarea
                      rows={2}
                      value={hl.description || ''}
                      onChange={(e) => updateHighlight(idx, 'description', e.target.value)}
                      className={inputClass}
                      placeholder="รายละเอียดสั้นๆ"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Sections */}
            <div className="pt-5 border-t border-slate-200/80 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-extrabold text-slate-800">หัวข้อและรายละเอียดเนื้อหา (Sections)</h4>
                  <p className="text-xs text-slate-500">เพิ่มหัวข้อ ย่อหน้า และรายการข้อย่อยได้ไม่จำกัด พร้อมเลื่อนลำดับขึ้น-ลงได้</p>
                </div>
                <button
                  type="button"
                  onClick={addSection}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  <Plus size={14} /> เพิ่มหัวข้อเนื้อหา
                </button>
              </div>

              <div className="space-y-4">
                {(page.sections || []).map((sec, sIdx) => (
                  <div key={sec.id || sIdx} className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-black text-blue-700">หัวข้อที่ {sIdx + 1}</span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => moveSection(sIdx, -1)}
                          disabled={sIdx === 0}
                          className="p-1.5 rounded-lg text-slate-500 hover:bg-white disabled:opacity-30 cursor-pointer"
                          title="เลื่อนขึ้น"
                        >
                          <ArrowUp size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveSection(sIdx, 1)}
                          disabled={sIdx === (page.sections?.length || 1) - 1}
                          className="p-1.5 rounded-lg text-slate-500 hover:bg-white disabled:opacity-30 cursor-pointer"
                          title="เลื่อนลง"
                        >
                          <ArrowDown size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeSection(sIdx)}
                          className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 cursor-pointer"
                          title="ลบหัวข้อนี้"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className={labelClass}>ชื่อหัวข้อ</label>
                      <input
                        type="text"
                        value={sec.heading || ''}
                        onChange={(e) => updateSection(sIdx, 'heading', e.target.value)}
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label className={labelClass}>ข้อความเกริ่นนำ / เนื้อหาหลัก</label>
                      <textarea
                        rows={2}
                        value={sec.body || ''}
                        onChange={(e) => updateSection(sIdx, 'body', e.target.value)}
                        className={inputClass}
                      />
                    </div>

                    <div className="space-y-2 pt-1">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-bold text-slate-600">รายการข้อย่อย (Bullet Points)</label>
                        <button
                          type="button"
                          onClick={() => addBullet(sIdx)}
                          className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:text-blue-800 cursor-pointer"
                        >
                          <Plus size={13} /> เพิ่มข้อย่อย
                        </button>
                      </div>
                      {(sec.bullets || []).map((b, bIdx) => (
                        <div key={bIdx} className="flex items-center gap-2">
                          <input
                            type="text"
                            value={b}
                            onChange={(e) => updateBullet(sIdx, bIdx, e.target.value)}
                            className={inputClass}
                            placeholder={`ข้อย่อยที่ ${bIdx + 1}`}
                          />
                          <button
                            type="button"
                            onClick={() => removeBullet(sIdx, bIdx)}
                            className="p-2 rounded-xl text-rose-500 hover:bg-rose-50 shrink-0 cursor-pointer"
                            title="ลบข้อย่อย"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {activeTab === 'faq_cta' && (
          <>
            {/* FAQs */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-extrabold text-slate-800">คำถามที่พบบ่อย (FAQ)</h4>
                  <p className="text-xs text-slate-500">แสดงเป็นกล่องคลิกเปิด-ปิด (Accordion) บนหน้าเว็บ</p>
                </div>
                <button
                  type="button"
                  onClick={addFaq}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold transition-colors cursor-pointer"
                >
                  <Plus size={14} /> เพิ่มคำถาม
                </button>
              </div>

              <div className="space-y-3">
                {(page.faqs || []).map((faq, idx) => (
                  <div key={faq.id || idx} className="p-4 rounded-xl bg-slate-50/80 border border-slate-200/80 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold text-slate-500">คำถามที่ {idx + 1}</span>
                      <button
                        type="button"
                        onClick={() => removeFaq(idx)}
                        className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 cursor-pointer"
                        title="ลบคำถาม"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                    <input
                      type="text"
                      value={faq.question || ''}
                      onChange={(e) => updateFaq(idx, 'question', e.target.value)}
                      className={inputClass}
                      placeholder="คำถาม"
                    />
                    <textarea
                      rows={2}
                      value={faq.answer || ''}
                      onChange={(e) => updateFaq(idx, 'answer', e.target.value)}
                      className={inputClass}
                      placeholder="คำตอบ"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* CTA Banner */}
            <div className="pt-5 border-t border-slate-200/80">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h4 className="text-sm font-extrabold text-slate-800">แถบปุ่มติดต่อท้ายหน้า (CTA Banner)</h4>
                    <p className="text-xs text-slate-500">ใส่ได้ทั้งลิงก์ภายใน (เช่น /profile) หรือลิงก์ภายนอก (เช่น LINE OA, tel:)</p>
                  </div>
                  <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(page.cta?.enabled)}
                      onChange={(e) => updateCta('enabled', e.target.checked)}
                      className="w-4 h-4 rounded accent-blue-600"
                    />
                    เปิดแสดงแถบ CTA
                  </label>
                </div>

                {page.cta?.enabled && (
                  <div className="space-y-3 pt-2 border-t border-slate-200/70">
                    <div>
                      <label className={labelClass}>หัวข้อเชิญชวน</label>
                      <input
                        type="text"
                        value={page.cta?.title || ''}
                        onChange={(e) => updateCta('title', e.target.value)}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className={labelClass}>คำอธิบายสั้นๆ</label>
                      <input
                        type="text"
                        value={page.cta?.description || ''}
                        onChange={(e) => updateCta('description', e.target.value)}
                        className={inputClass}
                      />
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <label className={labelClass}>ข้อความปุ่มหลัก</label>
                        <input
                          type="text"
                          value={page.cta?.primaryLabel || ''}
                          onChange={(e) => updateCta('primaryLabel', e.target.value)}
                          className={inputClass}
                        />
                      </div>
                      <div>
                        <label className={labelClass}>ลิงก์ปุ่มหลัก</label>
                        <div className="relative">
                          <input
                            type="text"
                            value={page.cta?.primaryUrl || ''}
                            onChange={(e) => updateCta('primaryUrl', e.target.value)}
                            className={inputClass}
                            placeholder="/profile หรือ https://line.me/..."
                          />
                          <ExternalLink size={14} className="absolute right-3 top-3 text-slate-400 pointer-events-none" />
                        </div>
                      </div>
                      <div>
                        <label className={labelClass}>ข้อความปุ่มรอง (ถ้ามี)</label>
                        <input
                          type="text"
                          value={page.cta?.secondaryLabel || ''}
                          onChange={(e) => updateCta('secondaryLabel', e.target.value)}
                          className={inputClass}
                        />
                      </div>
                      <div>
                        <label className={labelClass}>ลิงก์ปุ่มรอง (ถ้ามี)</label>
                        <input
                          type="text"
                          value={page.cta?.secondaryUrl || ''}
                          onChange={(e) => updateCta('secondaryUrl', e.target.value)}
                          className={inputClass}
                          placeholder="tel:0875153122 หรือ /providers"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
