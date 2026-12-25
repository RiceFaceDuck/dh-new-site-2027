import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, Eye, ReceiptText, X } from 'lucide-react';
import { convertToThaiBahtText } from 'dh-shared';
import FormHeaderSection from './FormHeaderSection';
import LineItemsTable from './LineItemsTable';
import SummarySlab from './SummarySlab';
import PaymentAndSlipSection from './PaymentAndSlipSection';
import { useQuickShippingRules } from '../../hooks/useQuickShippingRules';

const ReceiptTemplate = lazy(() => import('../../../../components/billing/pos/ReceiptTemplate'));
const QuickAddCustomerV2Modal = lazy(() => import('../modals/QuickAddCustomerV2Modal'));
const EditCustomerV2Modal = lazy(() => import('../modals/EditCustomerV2Modal'));
const QuickCreateSkuV2Modal = lazy(() => import('../modals/QuickCreateSkuV2Modal'));
const PromoV2Modal = lazy(() => import('../modals/PromoV2Modal'));
const FreebieV2Modal = lazy(() => import('../modals/FreebieV2Modal'));
const DefaultTermsV2Modal = lazy(() => import('../modals/DefaultTermsV2Modal'));
const QuickShippingRulesModal = lazy(() => import('../modals/QuickShippingRulesModal'));

export default function ReceiptFormView({
  form,
  customers,
  onRefreshCustomers,
  isRefreshingCustomers = false,
  onSyncCustomersDelta,
  isSyncingCustomersDelta = false
}) {
  const [showQuickAdd, setShowQuickAdd] = useState(false);
  const [quickAddInitialQuery, setQuickAddInitialQuery] = useState('');
  const [quickSkuTarget, setQuickSkuTarget] = useState(null);
  const [showPromoModal, setShowPromoModal] = useState(false);
  const [showFreebieModal, setShowFreebieModal] = useState(false);
  const [showDefaultTermsModal, setShowDefaultTermsModal] = useState(false);
  const [showQuickShippingModal, setShowQuickShippingModal] = useState(false);
  const [showA5Preview, setShowA5Preview] = useState(false);

  const quickShipping = useQuickShippingRules({
    isOpen: showQuickShippingModal,
    currentUserUid: form.currentUserUid,
    onChanged: form.refreshShippingRules
  });
  const [showEditCustomer, setShowEditCustomer] = useState(false);
  const [editCustomerTarget, setEditCustomerTarget] = useState(null);
  const [isLoadingEditProfile, setIsLoadingEditProfile] = useState(false);
  const editModalOpenRef = useRef(false);

  const handleOpenEditCustomer = async () => {
    const target = draft.customer;
    if (!target) return;
    editModalOpenRef.current = true;
    setEditCustomerTarget(target);
    setShowEditCustomer(true);
    setIsLoadingEditProfile(true);
    try {
      const fullProfile = await form.fetchFullCustomerForEdit(target);
      if (editModalOpenRef.current) {
        setEditCustomerTarget(fullProfile);
      }
    } finally {
      if (editModalOpenRef.current) {
        setIsLoadingEditProfile(false);
      }
    }
  };

  const {
    draft,
    calc,
    products,
    activePromotions,
    activeFreebies,
    isSaving,
    isUploadingSlip,
    handleRequestClose
  } = form;

  // Listen to repeated click on Sidebar menu "ใบเสร็จการขาย v.2" -> open confirm exit popup
  useEffect(() => {
    const onNavClick = () => {
      handleRequestClose();
    };
    window.addEventListener('dh_billing_v2_nav_click', onNavClick);
    return () => window.removeEventListener('dh_billing_v2_nav_click', onNavClick);
  }, [handleRequestClose]);

  return (
    <div className="flex flex-col flex-1 min-h-0 bg-[var(--bv2-canvas)]">
      {/* Sticky Navy Topbar (DH Backoffice Standard) */}
      <div className="bv2-page-topbar flex items-center justify-between gap-4 px-7 py-3 shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
            <ReceiptText size={18} className="text-white" strokeWidth={1.85} />
          </div>
          <h1 className="text-[17.5px] font-semibold text-white tracking-tight">
            {draft.isEditing ? `แก้ไขใบเสร็จการขาย (${draft.orderId})` : 'ใบเสร็จการขายใหม่'}
          </h1>
          <span className="hidden sm:inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-white/15 text-blue-100 border border-white/20">
            {draft.isEditing ? 'โหมดแก้ไขเอกสาร' : 'โหมดเปิดบิล · ฉบับร่างใหม่'}
          </span>
        </div>
        <button
          type="button"
          className="bv2-topbar-btn"
          onClick={form.handleRequestClose}
        >
          <X size={15} /> ปิด
        </button>
      </div>

      {/* Linear Document Scroll Area on Cool Slate Desk */}
      <div className="flex-1 overflow-y-auto min-h-0 px-6 py-4 space-y-4">
        <section className="bv2-sheet z-[30]">
          <div className="bv2-sheet-head">
            <div className="flex items-center gap-2 text-[13px] font-semibold text-slate-800">
              <span className="bv2-step-dot">1</span>
              <span>ข้อมูลลูกค้าและเอกสาร</span>
            </div>
            <span className="text-[11.5px] text-slate-500">
              กด F2 เพื่อค้นหาลูกค้าจากแคชทันที
            </span>
          </div>
          <div className="p-4 sm:px-5">
            <FormHeaderSection
              draft={draft}
              customers={customers}
              customerInputRef={form.customerInputRef}
              onSelectCustomer={form.selectCustomer}
              onOpenQuickAddCustomer={(seedText = '') => {
                setQuickAddInitialQuery(typeof seedText === 'string' ? seedText : '');
                setShowQuickAdd(true);
              }}
              onRefreshCustomers={onRefreshCustomers}
              isRefreshingCustomers={isRefreshingCustomers}
              onSyncCustomersDelta={onSyncCustomersDelta}
              isSyncingCustomersDelta={isSyncingCustomersDelta}
              roleOptions={form.roleOptions}
              isUpdatingCustomerRole={form.isUpdatingCustomerRole}
              onChangeCustomerRole={form.handleCustomerRoleChange}
              onOpenEditCustomer={handleOpenEditCustomer}
              onUpdateDraft={form.updateDraft}
              onShippingChange={form.handleShippingChange}
              canTransferSalesperson={form.canTransferSalesperson}
              staffDirectory={form.staffDirectory}
              isLoadingStaff={form.isLoadingStaff}
              onLoadStaffDirectory={form.loadStaffDirectory}
              onTransferSalesperson={form.handleTransferSalesperson}
              onRevertTransferSalesperson={form.handleRevertTransferSalesperson}
            />
          </div>
        </section>

        <LineItemsTable
          draft={draft}
          calc={calc}
          products={products}
          firstItemInputRef={form.firstItemInputRef}
          onUpdateDraft={form.updateDraft}
          onPickProduct={form.pickProductForRow}
          onUpdateRow={form.updateRow}
          onAddRow={form.addRow}
          onRemoveRow={form.removeRow}
          onReorderRows={form.reorderRows}
          onBarcodeMatch={form.handleBarcodeMatch}
          onToggleFreebieItem={form.toggleFreebieItem}
          onOpenFreebieModal={() => setShowFreebieModal(true)}
          onOpenQuickSku={(target) => setQuickSkuTarget(target)}
        />

        <SummarySlab
          draft={draft}
          calc={calc}
          onUpdateDraft={form.updateDraft}
          onUpdateOtherFeeRow={form.updateOtherFeeRow}
          onRemoveOtherFeeRow={form.removeOtherFeeRow}
          onAddOtherFeeRow={form.addOtherFeeRow}
          onOpenPromoModal={() => setShowPromoModal(true)}
          onOpenQuickShippingModal={() => setShowQuickShippingModal(true)}
        />

        <PaymentAndSlipSection
          draft={draft}
          calc={calc}
          isUploadingSlip={isUploadingSlip}
          isVerifyingOcr={form.isVerifyingOcr}
          autoSlipOcr={form.autoSlipOcr}
          cashInputRef={form.cashInputRef}
          onUpdateDraft={form.updateDraft}
          onPaymentModeChange={form.handlePaymentModeChange}
          onSlipUpload={form.handleSlipUpload}
          onRemoveSlip={form.handleRemoveSlip}
          onVerifySlipOcr={(slipUrl) => form.handleVerifySlipOcr(slipUrl || null)}
          onToggleAutoSlipOcr={form.toggleAutoSlipOcr}
          onOpenDefaultTerms={() => setShowDefaultTermsModal(true)}
        />

        <div className="h-4" />
      </div>

      {/* Zoho Signature Sticky Footer Bar (R18 4-Tier Button System) */}
      <div className="bv2-sticky-footer shrink-0">
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            className="bv2-btn bv2-btn-draft"
            disabled={isSaving}
            onClick={() => form.handleSaveOrder('Draft')}
          >
            {isSaving ? 'กำลังบันทึก...' : 'บันทึกร่าง (Draft)'}
          </button>

          <button
            type="button"
            className="bv2-btn bv2-btn-primary"
            disabled={isSaving}
            onClick={() => form.handleSaveOrder('Paid')}
          >
            {isSaving ? 'กำลังบันทึก...' : 'บันทึกและรับชำระ (Paid)'}
          </button>

          <button
            type="button"
            className="bv2-btn bv2-btn-ghost-muted"
            disabled={isSaving}
            onClick={form.handleRequestClose}
          >
            ยกเลิก
          </button>
        </div>

        <div className="flex items-center gap-3 text-[12.5px] text-slate-600">
          <span>
            เทมเพลต PDF: <strong className="text-slate-900">&apos;ใบเสร็จ A5 มาตรฐาน DH&apos;</strong>
          </span>
          <button
            type="button"
            className="bv2-btn bv2-btn-soft-blue bv2-btn-sm"
            onClick={() => setShowA5Preview(true)}
          >
            <Eye size={14} /> ดูตัวอย่าง A5
          </button>
        </div>
      </div>

      {/* Modals (Conditionally mounted & lazy-loaded only when opened) */}
      {showQuickAdd && (
        <Suspense fallback={null}>
          <QuickAddCustomerV2Modal
            isOpen={showQuickAdd}
            initialQuery={quickAddInitialQuery}
            existingCustomers={customers}
            onSyncCustomersDelta={onSyncCustomersDelta}
            onClose={() => setShowQuickAdd(false)}
            onCustomerSelected={(cust, isNew) => {
              form.handleQuickCustomerSelected(cust, isNew);
              setShowQuickAdd(false);
            }}
          />
        </Suspense>
      )}

      {Boolean(quickSkuTarget) && (
        <Suspense fallback={null}>
          <QuickCreateSkuV2Modal
            isOpen={Boolean(quickSkuTarget)}
            initialText={quickSkuTarget?.initialText || ''}
            initialPrice={quickSkuTarget?.initialPrice || 0}
            initialQty={quickSkuTarget?.initialQty || 1}
            existingProducts={products}
            onClose={() => setQuickSkuTarget(null)}
            onProductReady={(prod) => {
              form.handleQuickSkuReady(quickSkuTarget?.rowIdx, prod);
              setQuickSkuTarget(null);
            }}
          />
        </Suspense>
      )}

      {showPromoModal && (
        <Suspense fallback={null}>
          <PromoV2Modal
            isOpen={showPromoModal}
            draft={draft}
            calc={calc}
            promotions={activePromotions}
            onClose={() => setShowPromoModal(false)}
            onUpdateDraft={form.updateDraft}
          />
        </Suspense>
      )}

      {showFreebieModal && (
        <Suspense fallback={null}>
          <FreebieV2Modal
            isOpen={showFreebieModal}
            draft={draft}
            calc={calc}
            freebies={activeFreebies}
            hasManagerAccess={form.hasManagerAccess}
            onRulesChanged={form.refreshFreebies}
            onClose={() => setShowFreebieModal(false)}
            onUpdateDraft={form.updateDraft}
            onToggleFreebie={form.toggleFreebieItem}
          />
        </Suspense>
      )}

      {showDefaultTermsModal && (
        <Suspense fallback={null}>
          <DefaultTermsV2Modal
            isOpen={showDefaultTermsModal}
            defaultTermsConfig={form.defaultTermsConfig}
            hasManagerAccess={form.hasManagerAccess}
            onSave={form.handleSaveDefaultTerms}
            onClose={() => setShowDefaultTermsModal(false)}
          />
        </Suspense>
      )}

      {showQuickShippingModal && (
        <Suspense fallback={null}>
          <QuickShippingRulesModal
            isOpen={showQuickShippingModal}
            onClose={() => setShowQuickShippingModal(false)}
            rules={quickShipping.rules}
            defaultFee={quickShipping.defaultFee}
            isSaving={quickShipping.isSaving}
            onSaveDefaultFee={quickShipping.handleSaveDefaultFee}
            onAddRule={quickShipping.handleAddRule}
            onToggleRule={quickShipping.handleToggleRule}
            onDeleteRule={quickShipping.handleDeleteRule}
          />
        </Suspense>
      )}

      {showEditCustomer && (
        <Suspense fallback={null}>
          <EditCustomerV2Modal
            isOpen={showEditCustomer}
            customer={editCustomerTarget || draft.customer}
            isLoadingProfile={isLoadingEditProfile}
            isSaving={form.isSavingCustomerEdit}
            onClose={() => {
              if (form.isSavingCustomerEdit) return;
              editModalOpenRef.current = false;
              setShowEditCustomer(false);
            }}
            onSave={async (payload) => {
              const ok = await form.handleSaveEditedCustomer(payload);
              if (ok) {
                editModalOpenRef.current = false;
                setShowEditCustomer(false);
              }
            }}
          />
        </Suspense>
      )}

      {showA5Preview && (
        <Suspense fallback={null}>
          <ReceiptTemplate
            activeTab={draft}
            updateActiveTab={form.updateDraft}
            onClose={() => setShowA5Preview(false)}
            convertToThaiBahtText={convertToThaiBahtText}
            itemSubTotal={calc.itemSubTotal}
            manualDiscount={calc.manualDiscount}
            promoDiscount={calc.promoDiscount}
            otherFeeAmount={calc.otherFeeAmount}
            shippingFee={calc.shippingFee}
            vatAmount={calc.vatAmount}
            vatType={draft.vatType}
            walletUsed={calc.walletUsed}
            remainingToPay={calc.remainingToPay}
            eligibleFreebies={calc.activeAutoFreebies}
          />
        </Suspense>
      )}

      {/* Styled Exit Confirmation Pop-up Modal */}
      {form.showExitConfirm &&
        createPortal(
          <div
            className="bv2-portal-root fixed inset-0 z-[110] bg-slate-900/45 flex items-center justify-center p-4"
            onClick={form.cancelExitConfirm}
          >
            <div
              className="w-full max-w-[400px] bg-white rounded-xl shadow-2xl border border-slate-200 overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="p-5 flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-full bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center shrink-0">
                  <AlertTriangle size={20} />
                </div>
                <div className="space-y-1">
                  <h3 className="text-[15.5px] font-semibold text-slate-900">
                    ต้องการออกจากหน้าใบเสร็จใช่ไหม?
                  </h3>
                  <p className="text-[13px] text-slate-500 leading-relaxed">
                    ข้อมูลที่กำลังกรอกในหน้านี้ยังไม่ได้บันทึก หากออกตอนนี้รายการที่ทำค้างไว้จะหายไป
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-end gap-2 px-5 py-3 bg-slate-50 border-t border-slate-200">
                <button
                  type="button"
                  onClick={form.cancelExitConfirm}
                  className="px-3.5 h-9 rounded-md text-[13px] font-medium bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  อยู่หน้านี้ต่อ
                </button>
                <button
                  type="button"
                  onClick={form.confirmExitWithoutSaving}
                  className="px-3.5 h-9 rounded-md text-[13px] font-medium bg-red-600 text-white hover:bg-red-700 cursor-pointer"
                >
                  ออกโดยไม่บันทึก
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
