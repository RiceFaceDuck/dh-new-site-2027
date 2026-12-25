import {
  AlertTriangle,
  Plus,
  Trash2,
  Save,
  Send,
  EyeOff,
  ExternalLink,
  Youtube,
  Image as ImageIcon,
  Loader2
} from 'lucide-react';
import { GUIDE_CATEGORIES } from '../../../../utils/guideCopyGuard';

export default function GuideEditorForm({
  formData,
  isNew,
  copyWarnings = [],
  youtubeVideoId,
  isSaving,
  isDeleting,
  confirmDeleteSlug,
  onSetConfirmDeleteSlug,
  onUpdateField,
  onUpdateArrayRow,
  onAddArrayRow,
  onRemoveArrayRow,
  onSave,
  onTogglePublish,
  onDelete
}) {
  const isPublished = formData.status === 'published';

  const handleProductIdsChange = (raw) => {
    const list = String(raw || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    onUpdateField('relatedProductIds', list);
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
      {/* Editor Header */}
      <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-base font-black text-slate-800">
              {isNew ? 'สร้างบทความใหม่' : formData.shortTitle || formData.title || 'แก้ไขบทความ'}
            </h3>
            <span
              className={`px-2 py-0.5 rounded-md text-[11px] font-bold border ${
                isPublished
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-amber-50 text-amber-700 border-amber-200'
              }`}
            >
              {isPublished ? 'เผยแพร่บนหน้าเว็บ' : 'ฉบับร่าง (ยังไม่แสดงหน้าเว็บ)'}
            </span>
          </div>
          {formData.slug && (
            <p className="text-xs text-slate-500 font-mono mt-0.5">
              URL: https://dh-servicehub.com/guides/{formData.slug}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isNew && formData.slug && isPublished && (
            <a
              href={`https://dh-servicehub.com/guides/${encodeURIComponent(formData.slug)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-3 py-2 rounded-lg text-xs font-bold text-slate-600 bg-white border border-slate-200 hover:bg-slate-50"
            >
              <ExternalLink size={13} />
              <span>ดูหน้าจริง</span>
            </a>
          )}

          <button
            type="button"
            disabled={isSaving}
            onClick={() => onSave('draft')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 cursor-pointer disabled:opacity-50"
          >
            {isSaving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
            <span>บันทึกฉบับร่าง</span>
          </button>

          <button
            type="button"
            disabled={isSaving}
            onClick={() => onSave('published')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 cursor-pointer disabled:opacity-50 shadow-xs"
          >
            {isSaving ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
            <span>{isPublished ? 'บันทึก & อัปเดตหน้าเว็บ' : 'เผยแพร่บทความ'}</span>
          </button>

          {!isNew && isPublished && (
            <button
              type="button"
              disabled={isSaving}
              onClick={() => onTogglePublish(formData)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold text-amber-700 bg-amber-50 border border-amber-200 hover:bg-amber-100 cursor-pointer disabled:opacity-50"
            >
              <EyeOff size={14} />
              <span>ซ่อน (เป็นร่าง)</span>
            </button>
          )}
        </div>
      </div>

      {/* Copywriting Guard Warning */}
      {copyWarnings.length > 0 && (
        <div className="mx-5 mt-4 p-3.5 rounded-lg bg-amber-50 border border-amber-300 flex items-start gap-2.5 text-amber-900">
          <AlertTriangle size={18} className="text-amber-600 shrink-0 mt-0.5" />
          <div className="text-xs space-y-1">
            <p className="font-bold">
              ตรวจพบคำต้องห้ามตามกฎ Spec-Match Positioning: {copyWarnings.map((w) => `"${w}"`).join(', ')}
            </p>
            <p className="text-amber-800">
              สินค้าอะไหล่ควรหลีกเลี่ยงคำเคลมแบบตายตัว แนะนำให้ใช้คำว่า &ldquo;ตรงสเปกหรือใกล้เคียงที่ใช้งานทดแทนกันได้&rdquo; แทน
            </p>
          </div>
        </div>
      )}

      {/* Form Body */}
      <div className="p-5 space-y-6">
        {/* Section 1: Basic & SEO */}
        <section className="space-y-4">
          <h4 className="text-xs font-black uppercase tracking-wider text-slate-500 border-b border-slate-100 pb-2">
            1. ข้อมูลหลัก &amp; SEO
          </h4>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">
                หัวข้อบทความ (H1 Title) *
              </label>
              <input
                type="text"
                value={formData.title}
                onChange={(e) => onUpdateField('title', e.target.value)}
                placeholder="เช่น วิธีเช็กรหัสหน้าจอโน๊ตบุ๊ค (30 Pin / 40 Pin) โดยไม่ต้องแกะเครื่อง"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm text-slate-800 focus:outline-hidden focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                ชื่อย่อ (Breadcrumb)
              </label>
              <input
                type="text"
                value={formData.shortTitle}
                onChange={(e) => onUpdateField('shortTitle', e.target.value)}
                placeholder="เช่น วิธีเช็กรหัสหน้าจอโน๊ตบุ๊ค"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm text-slate-800 focus:outline-hidden focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                URL Slug (ภาษาอังกฤษตัวเล็ก + ขีดกลาง) *
              </label>
              <input
                type="text"
                value={formData.slug}
                disabled={!isNew}
                onChange={(e) => onUpdateField('slug', e.target.value)}
                placeholder="how-to-check-laptop-screen-model"
                className={`w-full px-3 py-2 rounded-lg border text-sm font-mono ${
                  isNew
                    ? 'border-slate-300 text-slate-800 bg-white focus:outline-hidden focus:border-blue-500'
                    : 'border-slate-200 text-slate-500 bg-slate-100 cursor-not-allowed'
                }`}
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">หมวดหมู่บทความ</label>
              <select
                value={formData.categoryId}
                onChange={(e) => onUpdateField('categoryId', e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm text-slate-800 bg-white focus:outline-hidden focus:border-blue-500"
              >
                {GUIDE_CATEGORIES.filter((c) => c.id !== 'all').map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                เวลาอ่านโดยประมาณ (นาที)
              </label>
              <input
                type="number"
                min={1}
                max={60}
                value={formData.readTimeMinutes}
                onChange={(e) => onUpdateField('readTimeMinutes', Number(e.target.value) || 3)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm text-slate-800 focus:outline-hidden focus:border-blue-500"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">
                คำอธิบาย SEO (Meta Description ~120–160 ตัวอักษร)
              </label>
              <textarea
                rows={2}
                value={formData.description}
                onChange={(e) => onUpdateField('description', e.target.value)}
                placeholder="สรุปเนื้อหาบทความสำหรับแสดงบนผลค้นหา Google..."
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm text-slate-800 focus:outline-hidden focus:border-blue-500"
              />
            </div>

            <div>
              <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-1">
                <ImageIcon size={13} className="text-slate-500" />
                <span>รูปปกบทความ (Cover Image URL - ไม่บังคับ)</span>
              </label>
              <input
                type="url"
                value={formData.coverImage || ''}
                onChange={(e) => onUpdateField('coverImage', e.target.value)}
                placeholder="https://..."
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm text-slate-800 focus:outline-hidden focus:border-blue-500"
              />
              {formData.coverImage && (
                <img
                  src={formData.coverImage}
                  alt="Cover preview"
                  className="mt-2 h-24 w-44 object-cover rounded-lg border border-slate-200"
                />
              )}
            </div>

            <div>
              <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-1">
                <Youtube size={14} className="text-rose-500" />
                <span>ลิงก์วิดีโอ YouTube (ไม่บังคับ)</span>
              </label>
              <input
                type="url"
                value={formData.youtubeUrl || ''}
                onChange={(e) => onUpdateField('youtubeUrl', e.target.value)}
                placeholder="https://www.youtube.com/watch?v=..."
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm text-slate-800 focus:outline-hidden focus:border-blue-500"
              />
              {formData.youtubeUrl && (
                <p
                  className={`mt-1 text-[11px] font-semibold ${
                    youtubeVideoId ? 'text-emerald-600' : 'text-rose-600'
                  }`}
                >
                  {youtubeVideoId
                    ? `ตรวจพบ Video ID: ${youtubeVideoId} (จะฝังแบบ youtube-nocookie.com)`
                    : 'รูปแบบลิงก์ YouTube ไม่ถูกต้อง'}
                </p>
              )}
            </div>
          </div>
        </section>

        {/* Section 2: Direct Answer & Diagnostic Table */}
        <section className="space-y-4">
          <h4 className="text-xs font-black uppercase tracking-wider text-slate-500 border-b border-slate-100 pb-2">
            2. คำตอบสรุปใน 30 วินาที (AI Overview Ready) &amp; ตารางเทียบอาการ
          </h4>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              คำตอบสรุปใน 30 วินาที (Direct Answer) *
            </label>
            <textarea
              rows={3}
              value={formData.directAnswer}
              onChange={(e) => onUpdateField('directAnswer', e.target.value)}
              placeholder="สรุปคำตอบสั้นๆ 50–70 คำ ให้ AI Search และผู้อ่านเข้าใจทันที..."
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm text-slate-800 focus:outline-hidden focus:border-blue-500"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700">ตารางเทียบอาการเบื้องต้น</span>
              <button
                type="button"
                onClick={() =>
                  onAddArrayRow('diagnosticTable', {
                    symptom: '',
                    likelyCause: '',
                    recommendedAction: ''
                  })
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
              >
                <Plus size={13} />
                <span>เพิ่มแถวอาการ</span>
              </button>
            </div>

            {(formData.diagnosticTable || []).map((row, idx) => (
              <div
                key={idx}
                className="grid grid-cols-1 md:grid-cols-[1fr_1fr_1fr_auto] gap-2 p-2.5 rounded-lg bg-slate-50 border border-slate-200 items-start"
              >
                <input
                  type="text"
                  value={row.symptom || ''}
                  onChange={(e) => onUpdateArrayRow('diagnosticTable', idx, 'symptom', e.target.value)}
                  placeholder="อาการที่พบ"
                  className="px-2.5 py-1.5 rounded-md border border-slate-300 bg-white text-xs"
                />
                <input
                  type="text"
                  value={row.likelyCause || ''}
                  onChange={(e) =>
                    onUpdateArrayRow('diagnosticTable', idx, 'likelyCause', e.target.value)
                  }
                  placeholder="สาเหตุที่เป็นไปได้"
                  className="px-2.5 py-1.5 rounded-md border border-slate-300 bg-white text-xs"
                />
                <input
                  type="text"
                  value={row.recommendedAction || ''}
                  onChange={(e) =>
                    onUpdateArrayRow('diagnosticTable', idx, 'recommendedAction', e.target.value)
                  }
                  placeholder="แนวทางแก้ไข"
                  className="px-2.5 py-1.5 rounded-md border border-slate-300 bg-white text-xs"
                />
                <button
                  type="button"
                  onClick={() => onRemoveArrayRow('diagnosticTable', idx)}
                  className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                  title="ลบแถว"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Section 3: Steps & FAQs */}
        <section className="space-y-4">
          <h4 className="text-xs font-black uppercase tracking-wider text-slate-500 border-b border-slate-100 pb-2">
            3. ขั้นตอนตรวจสอบ (HowTo) &amp; คำถามที่พบบ่อย (FAQ)
          </h4>

          {/* Steps */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700">ขั้นตอนตรวจสอบ</span>
              <button
                type="button"
                onClick={() => onAddArrayRow('steps', { title: '', detail: '' })}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
              >
                <Plus size={13} />
                <span>เพิ่มขั้นตอน</span>
              </button>
            </div>

            {(formData.steps || []).map((step, idx) => (
              <div
                key={idx}
                className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-slate-500">ขั้นตอนที่ {idx + 1}</span>
                  <button
                    type="button"
                    onClick={() => onRemoveArrayRow('steps', idx)}
                    className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
                <input
                  type="text"
                  value={step.title || ''}
                  onChange={(e) => onUpdateArrayRow('steps', idx, 'title', e.target.value)}
                  placeholder="ชื่อขั้นตอน"
                  className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 bg-white text-xs font-semibold"
                />
                <textarea
                  rows={2}
                  value={step.detail || ''}
                  onChange={(e) => onUpdateArrayRow('steps', idx, 'detail', e.target.value)}
                  placeholder="รายละเอียดขั้นตอน"
                  className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 bg-white text-xs"
                />
              </div>
            ))}
          </div>

          {/* FAQs */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700">คำถามที่พบบ่อย (FAQ)</span>
              <button
                type="button"
                onClick={() => onAddArrayRow('faqs', { question: '', answer: '' })}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
              >
                <Plus size={13} />
                <span>เพิ่มคำถาม</span>
              </button>
            </div>

            {(formData.faqs || []).map((faq, idx) => (
              <div
                key={idx}
                className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-slate-500">คำถามที่ {idx + 1}</span>
                  <button
                    type="button"
                    onClick={() => onRemoveArrayRow('faqs', idx)}
                    className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
                <input
                  type="text"
                  value={faq.question || ''}
                  onChange={(e) => onUpdateArrayRow('faqs', idx, 'question', e.target.value)}
                  placeholder="คำถาม"
                  className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 bg-white text-xs font-semibold"
                />
                <textarea
                  rows={2}
                  value={faq.answer || ''}
                  onChange={(e) => onUpdateArrayRow('faqs', idx, 'answer', e.target.value)}
                  placeholder="คำตอบ"
                  className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 bg-white text-xs"
                />
              </div>
            ))}
          </div>
        </section>

        {/* Section 4: Related Links & Products */}
        <section className="space-y-4">
          <h4 className="text-xs font-black uppercase tracking-wider text-slate-500 border-b border-slate-100 pb-2">
            4. ลิงก์เชื่อมโยงหมวดสินค้า &amp; อะไหล่แนะนำ
          </h4>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                ลิงก์หมวดหมู่หลัก (Path)
              </label>
              <input
                type="text"
                value={formData.relatedCategoryPath || ''}
                onChange={(e) => onUpdateField('relatedCategoryPath', e.target.value)}
                placeholder="/category/panel"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                ข้อความปุ่มหมวดหมู่หลัก
              </label>
              <input
                type="text"
                value={formData.relatedCategoryLabel || ''}
                onChange={(e) => onUpdateField('relatedCategoryLabel', e.target.value)}
                placeholder="เลือกดูหน้าจอโน๊ตบุ๊คทั้งหมด"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">
                SKU สินค้าที่เกี่ยวข้อง (คั่นด้วยเครื่องหมายจุลภาค , - ไม่บังคับ)
              </label>
              <input
                type="text"
                value={(formData.relatedProductIds || []).join(', ')}
                onChange={(e) => handleProductIdsChange(e.target.value)}
                placeholder="เช่น ADAC001, PN156FHD"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono"
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700">ลิงก์ยี่ห้อย่อย (Brand Links)</span>
              <button
                type="button"
                onClick={() => onAddArrayRow('relatedBrandLinks', { label: '', path: '' })}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
              >
                <Plus size={13} />
                <span>เพิ่มลิงก์ยี่ห้อ</span>
              </button>
            </div>

            {(formData.relatedBrandLinks || []).map((link, idx) => (
              <div
                key={idx}
                className="grid grid-cols-1 md:grid-cols-[1fr_1fr_auto] gap-2 p-2.5 rounded-lg bg-slate-50 border border-slate-200 items-center"
              >
                <input
                  type="text"
                  value={link.label || ''}
                  onChange={(e) => onUpdateArrayRow('relatedBrandLinks', idx, 'label', e.target.value)}
                  placeholder="ชื่อปุ่ม เช่น หน้าจอ ASUS"
                  className="px-2.5 py-1.5 rounded-md border border-slate-300 bg-white text-xs"
                />
                <input
                  type="text"
                  value={link.path || ''}
                  onChange={(e) => onUpdateArrayRow('relatedBrandLinks', idx, 'path', e.target.value)}
                  placeholder="/category/panel/asus"
                  className="px-2.5 py-1.5 rounded-md border border-slate-300 bg-white text-xs font-mono"
                />
                <button
                  type="button"
                  onClick={() => onRemoveArrayRow('relatedBrandLinks', idx)}
                  className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Danger Zone: Delete */}
        {!isNew && formData.slug && (
          <div className="pt-4 border-t border-slate-200 flex items-center justify-between gap-3">
            {confirmDeleteSlug === formData.slug ? (
              <div className="flex items-center gap-2 bg-rose-50 border border-rose-200 px-3 py-2 rounded-lg">
                <span className="text-xs font-bold text-rose-700">
                  ยืนยันลบบทความ &ldquo;{formData.slug}&rdquo;?
                </span>
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => onDelete(formData.slug)}
                  className="px-3 py-1 rounded-md bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {isDeleting ? 'กำลังลบ...' : 'ยืนยันลบ'}
                </button>
                <button
                  type="button"
                  onClick={() => onSetConfirmDeleteSlug(null)}
                  className="px-3 py-1 rounded-md bg-white border border-slate-300 text-slate-700 text-xs font-bold cursor-pointer"
                >
                  ยกเลิก
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => onSetConfirmDeleteSlug(formData.slug)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold text-rose-600 hover:bg-rose-50 border border-rose-200 cursor-pointer"
              >
                <Trash2 size={14} />
                <span>ลบบทความนี้</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
