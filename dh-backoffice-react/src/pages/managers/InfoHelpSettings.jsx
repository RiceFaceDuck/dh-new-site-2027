import React, { useState } from 'react';
import {
  BookOpen,
  Loader2,
  HelpCircle,
  PencilLine,
  Eye,
  Columns2
} from 'lucide-react';
import GlobalSettingsHeader from '../../components/managers/GlobalSettingsHeader';
import SaveConfirmationModal from '../../components/managers/SaveConfirmationModal';
import GuideModal from '../../components/common/GuideModal';
import { useInfoHelpSettings } from './hooks/useInfoHelpSettings';
import InfoHelpSidebar from './components/info-help/InfoHelpSidebar';
import InfoHelpPageEditor from './components/info-help/InfoHelpPageEditor';
import InfoHelpLivePreview from './components/info-help/InfoHelpLivePreview';

export default function InfoHelpSettings() {
  const {
    isLoading,
    isSaving,
    isModalOpen,
    setIsModalOpen,
    saveStatus,
    errorMessage,
    changesDiff,
    config,
    currentPage,
    selectedSlug,
    setSelectedSlug,
    viewMode,
    setViewMode,
    previewDevice,
    setPreviewDevice,
    dirtySlugs,
    hasUnsavedChanges,
    forbiddenWarningsBySlug,
    updateCurrentPage,
    togglePageEnabled,
    toggleSyncToFooter,
    resetCurrentPageToDefault,
    handlePreSave,
    handleSave
  } = useInfoHelpSettings();

  const [isGuideOpen, setIsGuideOpen] = useState(false);

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center h-64 text-slate-400">
        <Loader2 size={32} className="animate-spin mb-3 text-blue-600" />
        <span className="font-bold text-sm text-slate-600">กำลังโหลดข้อมูลหน้าข้อมูล &amp; ช่วยเหลือ...</span>
      </div>
    );
  }

  return (
    <div className="w-full p-4 sm:p-6 lg:p-8 space-y-6">
      <SaveConfirmationModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onConfirm={handleSave}
        changes={changesDiff}
        isSaving={isSaving}
        status={saveStatus}
        errorMessage={errorMessage}
      />

      <div className="bg-slate-100/70 border border-slate-200/80 rounded-2xl shadow-xs overflow-hidden flex flex-col min-h-[70vh]">
        <GlobalSettingsHeader
          title="หน้าข้อมูล & ช่วยเหลือ"
          subtitle="จัดการเนื้อหา 6 เมนูช่วยเหลือและนโยบายที่เชื่อมต่อกับฟุตเตอร์หน้าบ้าน"
          icon={BookOpen}
          onSave={handlePreSave}
          isSaving={isSaving}
          titleExtra={
            <div className="flex items-center gap-2">
              {hasUnsavedChanges && (
                <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold">
                  มีการแก้ไขยังไม่บันทึก
                </span>
              )}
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

        {/* Workspace Toolbar */}
        <div className="px-5 py-3 bg-white border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setViewMode('edit')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                viewMode === 'edit'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <PencilLine size={14} />
              แก้ไขเนื้อหา
            </button>
            <button
              type="button"
              onClick={() => setViewMode('split')}
              className={`hidden xl:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                viewMode === 'split'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Columns2 size={14} />
              เทียบ 2 ฝั่ง
            </button>
            <button
              type="button"
              onClick={() => setViewMode('preview')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                viewMode === 'preview'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Eye size={14} />
              ดูตัวอย่างหน้าบ้าน
            </button>
          </div>

          <p className="text-xs text-slate-500">
            กำลังจัดการ: <strong className="text-slate-800">{currentPage?.footerLabel}</strong>
          </p>
        </div>

        {/* Main 2-column Workspace */}
        <div className="flex-1 p-5 sm:p-6 bg-slate-50/60">
          <div className="flex flex-col lg:flex-row items-start gap-6">
            <InfoHelpSidebar
              pages={config.pages}
              selectedSlug={selectedSlug}
              onSelectSlug={setSelectedSlug}
              onToggleEnabled={togglePageEnabled}
              dirtySlugs={dirtySlugs}
              forbiddenWarningsBySlug={forbiddenWarningsBySlug}
              syncToFooter={config.syncToFooter}
              onToggleSyncToFooter={toggleSyncToFooter}
            />

            <div className="flex-1 min-w-0 w-full">
              {viewMode === 'edit' && (
                <InfoHelpPageEditor
                  page={currentPage}
                  forbiddenTerms={forbiddenWarningsBySlug[selectedSlug] || []}
                  onUpdatePage={updateCurrentPage}
                  onResetDefault={resetCurrentPageToDefault}
                />
              )}

              {viewMode === 'preview' && (
                <InfoHelpLivePreview
                  page={currentPage}
                  device={previewDevice}
                  onDeviceChange={setPreviewDevice}
                />
              )}

              {viewMode === 'split' && (
                <div className="grid grid-cols-1 2xl:grid-cols-2 gap-5 items-start">
                  <InfoHelpPageEditor
                    page={currentPage}
                    forbiddenTerms={forbiddenWarningsBySlug[selectedSlug] || []}
                    onUpdatePage={updateCurrentPage}
                    onResetDefault={resetCurrentPageToDefault}
                  />
                  <div className="sticky top-4">
                    <InfoHelpLivePreview
                      page={currentPage}
                      device={previewDevice}
                      onDeviceChange={setPreviewDevice}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <GuideModal
        isOpen={isGuideOpen}
        onClose={() => setIsGuideOpen(false)}
        title="คู่มือ: หน้าข้อมูล & ช่วยเหลือ"
        icon={BookOpen}
        config={{
          description:
            'ศูนย์กลางจัดการเนื้อหาทั้ง 6 เมนูใต้หัวข้อ “ช่วยเหลือ & นโยบาย” ในฟุตเตอร์หน้าบ้าน ให้พนักงานแก้ไขรายละเอียดได้เองโดยไม่ต้องแก้โค้ด',
          howTo: [
            '<strong>เลือกหน้าจากแถบซ้าย:</strong> คลิกเลือก 1 ใน 6 เมนูที่ต้องการแก้ไข หรือกดปุ่มรูปตาเพื่อเปิด/ปิดการแสดงผลในฟุตเตอร์',
            '<strong>แก้ไขเนื้อหาเป็นหมวดชัดเจน:</strong> แบ่งเป็น 3 แท็บ (ข้อมูลหลัก, จุดเด่น & เนื้อหา, FAQ & ปุ่มติดต่อ) เพิ่ม/ลบ/เรียงลำดับหัวข้อได้ทันที',
            '<strong>ตรวจสอบตัวอย่างก่อนเผยแพร่:</strong> สลับไปยังโหมด “ดูตัวอย่างหน้าบ้าน” หรือ “เทียบ 2 ฝั่ง” เพื่อเช็กทั้งมุมมองคอมพิวเตอร์และมือถือ',
            '<strong>กดบันทึกข้อมูล:</strong> ระบบจะสรุปจุดที่เปลี่ยนแปลงและซิงก์ลิงก์เข้าฟุตเตอร์หน้าบ้านให้อัตโนมัติ'
          ],
          tips: [
            'ระบบจะช่วยตรวจจับคำที่ควรเลี่ยงสำหรับสินค้าอะไหล่โดยอัตโนมัติ เพื่อช่วยให้ข้อมูลชัดเจนและลดความเข้าใจคลาดเคลื่อน',
            'สามารถกด “คืนค่าเนื้อหาเริ่มต้น” เฉพาะหน้าได้ตลอดเวลาหากต้องการเริ่มร่างใหม่จากต้นแบบ'
          ],
          expectedResults:
            'หน้าเว็บจริงที่ /info/<ชื่อหน้า> และลิงก์ในฟุตเตอร์จะอัปเดตให้ลูกค้าใช้งานได้ทันทีหลังบันทึก'
        }}
      />
    </div>
  );
}
