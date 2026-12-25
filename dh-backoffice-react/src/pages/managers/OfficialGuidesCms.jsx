import { useState } from 'react';
import { BookOpen, HelpCircle, Loader2, Rss } from 'lucide-react';
import GlobalSettingsHeader from '../../components/managers/GlobalSettingsHeader';
import GuideModal from '../../components/common/GuideModal';
import { useOfficialGuidesCms } from './hooks/useOfficialGuidesCms';
import GuidesListSidebar from './components/guides-cms/GuidesListSidebar';
import GuideEditorForm from './components/guides-cms/GuideEditorForm';

export default function OfficialGuidesCms() {
  const {
    guides,
    filteredGuides,
    counts,
    isLoading,
    isSaving,
    isSeeding,
    isDeleting,
    searchQuery,
    setSearchQuery,
    statusFilter,
    setStatusFilter,
    categoryFilter,
    setCategoryFilter,
    selectedSlug,
    isNew,
    formData,
    copyWarnings,
    youtubeVideoId,
    confirmDeleteSlug,
    setConfirmDeleteSlug,
    selectGuide,
    startNewGuide,
    updateField,
    updateArrayRow,
    addArrayRow,
    removeArrayRow,
    handleSave,
    handleTogglePublish,
    handleDelete,
    handleSeedDefaults
  } = useOfficialGuidesCms();

  const [isGuideOpen, setIsGuideOpen] = useState(false);

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center h-64 text-slate-400">
        <Loader2 size={32} className="animate-spin mb-3 text-blue-600" />
        <span className="font-bold text-sm text-slate-600">กำลังโหลดข้อมูลบทความคู่มือ...</span>
      </div>
    );
  }

  return (
    <div className="w-full p-4 sm:p-6 lg:p-8 space-y-6">
      <div className="bg-slate-100/70 border border-slate-200/80 rounded-2xl shadow-xs overflow-hidden flex flex-col min-h-[70vh]">
        <GlobalSettingsHeader
          title="จัดการบทความ (Guides CMS)"
          subtitle="เขียน แก้ไข และเผยแพร่คู่มือเช็กอาการเสียหน้า /guides พร้อมซิงก์ Sitemap และ /rss.xml อัตโนมัติ"
          icon={BookOpen}
          showSaveButton={false}
          titleExtra={
            <div className="flex items-center gap-2">
              <a
                href="https://dh-servicehub.com/rss.xml"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-orange-50 text-orange-700 border border-orange-200 text-[11px] font-bold hover:bg-orange-100"
              >
                <Rss size={12} />
                <span>/rss.xml</span>
              </a>
              <button
                type="button"
                onClick={() => setIsGuideOpen(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-slate-600 hover:text-slate-800 bg-white hover:bg-slate-50 rounded-lg transition-colors border border-slate-200 shadow-xs shrink-0 cursor-pointer"
              >
                <HelpCircle size={14} className="text-blue-500" />
                คู่มือการใช้งาน
              </button>
            </div>
          }
        />

        <div className="flex-1 p-5 sm:p-6 bg-slate-50/60">
          <div className="flex flex-col lg:flex-row items-start gap-6">
            <GuidesListSidebar
              guides={filteredGuides}
              totalCount={guides.length}
              counts={counts}
              selectedSlug={selectedSlug}
              isNew={isNew}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              statusFilter={statusFilter}
              onStatusFilterChange={setStatusFilter}
              categoryFilter={categoryFilter}
              onCategoryFilterChange={setCategoryFilter}
              onSelectGuide={selectGuide}
              onCreateNew={startNewGuide}
              onSeedDefaults={handleSeedDefaults}
              isSeeding={isSeeding}
            />

            <div className="flex-1 min-w-0 w-full">
              {guides.length === 0 && !isNew ? (
                <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
                  <BookOpen size={36} className="mx-auto text-slate-300" />
                  <h3 className="text-base font-bold text-slate-800">
                    ยังไม่มีบทความใน Firestore
                  </h3>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    กดปุ่ม &ldquo;Seed บทความเริ่มต้น (6 เรื่อง)&rdquo; ด้านซ้ายเพื่อย้ายคู่มือเดิมเข้าระบบ CMS หรือกด &ldquo;สร้างบทความใหม่&rdquo; เพื่อเริ่มเขียนบทความแรก
                  </p>
                </div>
              ) : (
                <GuideEditorForm
                  formData={formData}
                  isNew={isNew}
                  copyWarnings={copyWarnings}
                  youtubeVideoId={youtubeVideoId}
                  isSaving={isSaving}
                  isDeleting={isDeleting}
                  confirmDeleteSlug={confirmDeleteSlug}
                  onSetConfirmDeleteSlug={setConfirmDeleteSlug}
                  onUpdateField={updateField}
                  onUpdateArrayRow={updateArrayRow}
                  onAddArrayRow={addArrayRow}
                  onRemoveArrayRow={removeArrayRow}
                  onSave={handleSave}
                  onTogglePublish={handleTogglePublish}
                  onDelete={handleDelete}
                />
              )}
            </div>
          </div>
        </div>
      </div>

      <GuideModal
        isOpen={isGuideOpen}
        onClose={() => setIsGuideOpen(false)}
        title="คู่มือ: จัดการบทความ (Guides CMS)"
        icon={BookOpen}
        config={{
          description:
            'ระบบจัดการบทความคู่มืออย่างเป็นทางการสำหรับหน้า /guides และ /guides/:slug เชื่อมต่อตรงกับหน้าบ้าน, SEO/SSR, Sitemap และ /rss.xml ด้วยการอ่านเพียง 1 ครั้งต่อการโหลด',
          howTo: [
            '<strong>นำเข้าบทความเดิม:</strong> หากเพิ่งใช้งานครั้งแรก กด “Seed บทความเริ่มต้น (6 เรื่อง)” เพื่อดึงคู่มือเดิมเข้าสู่ Firestore อย่างปลอดภัย',
            '<strong>เขียนหรือแก้ไขบทความ:</strong> ใส่หัวข้อ, คำตอบสรุปใน 30 วินาที, ตารางอาการ, ขั้นตอน และ FAQ สามารถแนบลิงก์ YouTube และรูปปกได้',
            '<strong>เผยแพร่หรือบันทึกฉบับร่าง:</strong> กด “บันทึกฉบับร่าง” เพื่อเก็บไว้ตรวจก่อน หรือกด “เผยแพร่บทความ” เพื่ออัปเดตก้อน Bundle หน้าเว็บทันที'
          ],
          tips: [
            'ระบบ Copywriting Guard จะเตือนอัตโนมัติหากพบคำต้องห้าม ("แท้", "100%", "ใช้ได้แน่นอน") ตามกฎสินค้าอะไหล่',
            'Slug ที่เผยแพร่แล้วจะถูกล็อกไม่ให้เปลี่ยนเพื่อป้องกันลิงก์ SEO เดิมเสีย'
          ],
          expectedResults:
            'บทความที่เผยแพร่จะแสดงบนหน้า /guides, /sitemap.xml และ /rss.xml ทันทีโดยใช้โควต้าอ่านหน้าเว็บเพียง 1 Read'
        }}
      />
    </div>
  );
}
