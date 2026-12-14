import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Loader2,
  Lock,
  MapPin,
  Phone,
  RotateCcw,
  ShieldAlert,
  User,
  X
} from 'lucide-react';
import { getCustomerDisplayName } from 'dh-shared/src/utils/customerUtils';
import { SHIPPING_METHOD_OPTIONS } from '../../utils/billingV2Formatters';

const CRITICAL_CLEAR_FIELDS = new Set([
  'phone',
  'addressLine',
  'subDistrict',
  'district',
  'province',
  'zipCode',
  'taxId'
]);

const FIELD_META = [
  { key: 'accountName', label: 'ชื่อร้าน / ชื่อลูกค้า', required: true },
  { key: 'contactName', label: 'ชื่อผู้ติดต่อ' },
  { key: 'phone', label: 'เบอร์โทรศัพท์หลัก' },
  { key: 'email', label: 'อีเมล' },
  { key: 'lineId', label: 'LINE ID' },
  { key: 'facebookUrl', label: 'Facebook / เพจ' },
  { key: 'messengerUrl', label: 'Messenger' },
  { key: 'storeWebsite', label: 'เว็บไซต์ร้าน' },
  { key: 'addressLine', label: 'บ้านเลขที่ / ถนน / ซอย / อาคาร' },
  { key: 'subDistrict', label: 'แขวง / ตำบล' },
  { key: 'district', label: 'เขต / อำเภอ' },
  { key: 'province', label: 'จังหวัด' },
  { key: 'zipCode', label: 'รหัสไปรษณีย์' },
  { key: 'logisticProvider', label: 'ขนส่งประจำ' },
  { key: 'logisticNote', label: 'หมายเหตุการจัดส่ง' },
  { key: 'taxId', label: 'เลขประจำตัวผู้เสียภาษี (13 หลัก)' },
  { key: 'branch', label: 'สำนักงานใหญ่ / สาขา' }
];

function extractInitialFormState(customer) {
  if (!customer) {
    return {
      accountName: '',
      contactName: '',
      phone: '',
      email: '',
      lineId: '',
      facebookUrl: '',
      messengerUrl: '',
      storeWebsite: '',
      addressLine: '',
      subDistrict: '',
      district: '',
      province: '',
      zipCode: '',
      logisticProvider: '',
      logisticNote: '',
      taxId: '',
      branch: ''
    };
  }

  const rawAddress = customer.address || customer.shippingAddress || customer.legacyAddress || '';
  const addrObj = typeof rawAddress === 'object' && rawAddress !== null ? rawAddress : null;
  const addrStr = typeof rawAddress === 'string' ? rawAddress.trim() : '';

  const accountName = getCustomerDisplayName(customer, '') || customer.accountName || customer.storeName || '';
  return {
    accountName: String(accountName).trim(),
    contactName: String(customer.contactName || customer.firstName || '').trim(),
    phone: String(customer.phone || customer.phoneNumber || '').trim(),
    email: String(customer.email || '').trim(),
    lineId: String(customer.lineId || '').trim(),
    facebookUrl: String(customer.facebookUrl || customer.facebook || '').trim(),
    messengerUrl: String(customer.messengerUrl || '').trim(),
    storeWebsite: String(customer.storeWebsite || '').trim(),
    addressLine: String(addrObj?.addressLine || addrObj?.address || addrStr || '').trim(),
    subDistrict: String(addrObj?.subDistrict || '').trim(),
    district: String(addrObj?.district || '').trim(),
    province: String(addrObj?.province || '').trim(),
    zipCode: String(addrObj?.zipCode || addrObj?.postalCode || '').trim(),
    logisticProvider: String(
      customer.logisticProvider || customer.preferredCourier || customer.courier || ''
    ).trim(),
    logisticNote: String(customer.logisticNote || customer.shippingNotes || '').trim(),
    taxId: String(customer.taxId || customer.taxInvoice?.taxId || '').trim(),
    branch: String(customer.branch || customer.taxInvoice?.branch || '').trim()
  };
}

function buildNormalizedSavePayload(customer, formState) {
  const cleanAccountName = formState.accountName.trim();
  const cleanContactName = formState.contactName.trim();
  const cleanPhone = formState.phone.trim();
  const cleanZip = formState.zipCode.trim();
  const cleanAddressLine = formState.addressLine.trim();
  const cleanSubDistrict = formState.subDistrict.trim();
  const cleanDistrict = formState.district.trim();
  const cleanProvince = formState.province.trim();
  const cleanTaxId = formState.taxId.replace(/\D/g, '').slice(0, 13);
  const cleanBranch = formState.branch.trim();
  const cleanFacebook = formState.facebookUrl.trim();
  const cleanLogistic = formState.logisticProvider.trim();
  const cleanLogisticNote = formState.logisticNote.trim();

  const rebuiltFullAddress = [
    cleanAddressLine,
    cleanSubDistrict && !cleanAddressLine.includes(cleanSubDistrict)
      ? cleanProvince.includes('กรุงเทพ')
        ? `แขวง${cleanSubDistrict}`
        : `ต.${cleanSubDistrict}`
      : '',
    cleanDistrict && !cleanAddressLine.includes(cleanDistrict)
      ? cleanProvince.includes('กรุงเทพ')
        ? `เขต${cleanDistrict}`
        : `อ.${cleanDistrict}`
      : '',
    cleanProvince && !cleanAddressLine.includes(cleanProvince)
      ? cleanProvince.startsWith('จ.')
        ? cleanProvince
        : `จ.${cleanProvince}`
      : '',
    cleanZip && !cleanAddressLine.includes(cleanZip) ? cleanZip : ''
  ]
    .filter(Boolean)
    .join(' ');

  const existingAddrObj =
    typeof customer?.address === 'object' && customer?.address !== null ? customer.address : {};

  const addressObj = {
    ...existingAddrObj,
    addressLine: cleanAddressLine,
    subDistrict: cleanSubDistrict,
    district: cleanDistrict,
    province: cleanProvince,
    zipCode: cleanZip,
    postalCode: cleanZip,
    fullAddress: rebuiltFullAddress
  };

  return {
    accountName: cleanAccountName,
    storeName: cleanAccountName,
    displayName: cleanAccountName,
    contactName: cleanContactName,
    firstName: cleanContactName,
    phone: cleanPhone,
    phoneNumber: cleanPhone,
    email: formState.email.trim(),
    lineId: formState.lineId.trim(),
    facebookUrl: cleanFacebook,
    facebook: cleanFacebook,
    messengerUrl: formState.messengerUrl.trim(),
    storeWebsite: formState.storeWebsite.trim(),
    logisticProvider: cleanLogistic,
    preferredCourier: cleanLogistic,
    courier: cleanLogistic,
    logisticNote: cleanLogisticNote,
    shippingNotes: cleanLogisticNote,
    address: addressObj,
    shippingAddress: { ...addressObj },
    legacyAddress: rebuiltFullAddress,
    taxId: cleanTaxId,
    branch: cleanBranch,
    taxInvoice: {
      ...(customer?.taxInvoice || {}),
      taxId: cleanTaxId,
      branch: cleanBranch
    }
  };
}

function GuardedField({
  label,
  fieldKey,
  value,
  initialValue,
  onChange,
  onRevert,
  required = false,
  placeholder = '',
  type = 'text',
  maxLength,
  numeric = false,
  multiline = false,
  colSpanClass = ''
}) {
  const isDirty = String(value ?? '').trim() !== String(initialValue ?? '').trim();
  const isClearing =
    CRITICAL_CLEAR_FIELDS.has(fieldKey) &&
    String(initialValue ?? '').trim().length > 0 &&
    String(value ?? '').trim().length === 0;
  const isMissingRequired = required && String(value ?? '').trim().length === 0;

  let ringClass = 'ring-1 ring-slate-300/90 bg-white focus:ring-2 focus:ring-blue-600';
  if (isMissingRequired || isClearing) {
    ringClass = 'ring-2 ring-red-500 bg-red-50/75 focus:ring-red-600';
  } else if (isDirty) {
    ringClass = 'ring-2 ring-amber-400 bg-amber-50/70 focus:ring-amber-500';
  }

  return (
    <div className={colSpanClass}>
      <div className="flex items-center justify-between gap-2 mb-1 min-h-[20px]">
        <label className="text-[12.5px] font-semibold text-slate-700 leading-tight">
          {label}
          {required && <span className="text-red-600 ml-0.5">*</span>}
        </label>
        <div className="flex items-center gap-1.5 shrink-0">
          {isClearing && (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[4px] text-[10.5px] font-bold bg-red-600 text-white">
              กำลังลบข้อมูลเดิมออก!
            </span>
          )}
          {!isClearing && isDirty && (
            <span className="inline-flex items-center px-1.5 py-0.5 rounded-[4px] text-[10.5px] font-bold bg-amber-500 text-slate-950">
              แก้ไขแล้ว
            </span>
          )}
          {isDirty && (
            <button
              type="button"
              onClick={() => onRevert(fieldKey)}
              title="คืนค่าเดิมของช่องนี้"
              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-[4px] text-[10.5px] font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-200/80 transition-colors cursor-pointer"
            >
              <RotateCcw size={10} />
              <span>คืนค่า</span>
            </button>
          )}
        </div>
      </div>

      {multiline ? (
        <textarea
          rows={2}
          value={value}
          onChange={(e) => onChange(fieldKey, e.target.value)}
          placeholder={placeholder}
          maxLength={maxLength}
          className={`w-full px-3 py-2 text-[13.5px] text-slate-900 rounded-[6px] outline-none transition-all ${ringClass} ${
            numeric ? 'bv2-num' : ''
          }`}
        />
      ) : (
        <input
          type={type}
          value={value}
          onChange={(e) => onChange(fieldKey, e.target.value)}
          placeholder={placeholder}
          maxLength={maxLength}
          className={`w-full px-3 py-2 text-[13.5px] text-slate-900 rounded-[6px] outline-none transition-all ${ringClass} ${
            numeric ? 'bv2-num' : ''
          }`}
        />
      )}

      {isMissingRequired && (
        <p className="mt-1 text-[11px] font-medium text-red-600">
          จำเป็นต้องระบุชื่อร้าน / ชื่อลูกค้า
        </p>
      )}
    </div>
  );
}

/**
 * High-Visibility Guarded Customer Editor Modal for Billing v2.
 * Deliberately omits Auto-Gen / Smart Paste and enforces a 2-step Before -> After Diff Gate.
 */
export default function EditCustomerV2Modal({
  isOpen,
  customer,
  onClose,
  onSave,
  isSaving = false,
  isLoadingProfile = false
}) {
  const [initialSnapshot, setInitialSnapshot] = useState(() => extractInitialFormState(customer));
  const [formState, setFormState] = useState(() => extractInitialFormState(customer));
  const [step, setStep] = useState('warning'); // 'warning' | 'edit' | 'confirm'
  const [confirmChecked, setConfirmChecked] = useState(false);
  const backdropMouseDownRef = useRef(false);

  const customerKey = customer?.uid || customer?.id || customer?.accountId || '';

  useEffect(() => {
    if (!isOpen) return;
    const snap = extractInitialFormState(customer);
    setInitialSnapshot(snap);
    setFormState(snap);
    setStep('warning');
    setConfirmChecked(false);
  }, [isOpen, customerKey, customer]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key !== 'Escape' || isSaving) return;
      if (step === 'confirm') {
        setStep('edit');
        setConfirmChecked(false);
      } else {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, step, isSaving, onClose]);

  const changedFields = useMemo(() => {
    return FIELD_META.reduce((acc, meta) => {
      const before = String(initialSnapshot[meta.key] ?? '').trim();
      const after = String(formState[meta.key] ?? '').trim();
      if (before !== after) {
        acc.push({
          key: meta.key,
          label: meta.label,
          before,
          after,
          isClearing: CRITICAL_CLEAR_FIELDS.has(meta.key) && before.length > 0 && after.length === 0
        });
      }
      return acc;
    }, []);
  }, [initialSnapshot, formState]);

  const hasClearingWarning = changedFields.some((f) => f.isClearing);
  const isAccountNameEmpty = formState.accountName.trim().length === 0;
  const canProceedToConfirm = changedFields.length > 0 && !isAccountNameEmpty && !isLoadingProfile;

  if (!isOpen || !customer) return null;

  const accountCode = customer.accountId || customer.customerCode || '-';
  const roleLabel = customer.role || customer.rank || 'Member / General';
  const displayName = getCustomerDisplayName(customer, 'ไม่ระบุชื่อ');

  const handleFieldChange = (key, val) => {
    setFormState((prev) => ({ ...prev, [key]: val }));
  };

  const handleRevertField = (key) => {
    setFormState((prev) => ({ ...prev, [key]: initialSnapshot[key] ?? '' }));
  };

  const handleRevertAll = () => {
    setFormState(initialSnapshot);
    setStep('edit');
    setConfirmChecked(false);
  };

  const handleFinalConfirm = async () => {
    if (!confirmChecked || isSaving) return;
    const normalizedPayload = buildNormalizedSavePayload(customer, formState);
    await onSave(normalizedPayload, changedFields);
  };

  const hasCustomLogistic =
    formState.logisticProvider &&
    !SHIPPING_METHOD_OPTIONS.some((o) => o.value === formState.logisticProvider);
  const isLogisticDirty =
    formState.logisticProvider.trim() !== initialSnapshot.logisticProvider.trim();

  if (step === 'warning') {
    return createPortal(
      <div
        className="bv2-portal-root fixed inset-0 z-[120] bg-slate-950/75 backdrop-blur-[3px] flex items-center justify-center p-4"
        onMouseDown={(e) => {
          backdropMouseDownRef.current = e.target === e.currentTarget;
        }}
        onClick={(e) => {
          if (backdropMouseDownRef.current && e.target === e.currentTarget && !isSaving) {
            onClose();
          }
          backdropMouseDownRef.current = false;
        }}
      >
        <div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="edit-customer-warning-title"
          className="w-full max-w-[480px] rounded-[10px] overflow-hidden bg-white shadow-[0_28px_60px_-15px_rgba(15,23,42,0.65)] ring-1 ring-red-900/20"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Crimson/Amber High-Visibility Warning Header */}
          <div
            className="px-5 py-4 text-white flex items-start justify-between gap-3"
            style={{
              background: 'linear-gradient(135deg, #7f1d1d 0%, #991b1b 55%, #b45309 100%)'
            }}
          >
            <div className="flex items-start gap-3 min-w-0">
              <div className="w-9 h-9 rounded-[8px] bg-white/15 ring-1 ring-white/25 flex items-center justify-center shrink-0 mt-0.5">
                <ShieldAlert size={20} className="text-amber-200" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-bold uppercase tracking-wider text-amber-200">
                  คำเตือนก่อนแก้ไขข้อมูล
                </div>
                <h2
                  id="edit-customer-warning-title"
                  className="text-[16.5px] font-bold leading-snug text-white mt-0.5"
                >
                  โปรดระมัดระวังก่อนแก้ไขข้อมูลลูกค้า
                </h2>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="ปิดหน้าต่างแจ้งเตือน"
              className="p-1.5 -mr-1 -mt-1 text-white/75 hover:text-white hover:bg-white/15 rounded-[6px] transition-colors cursor-pointer"
            >
              <X size={17} />
            </button>
          </div>

          {/* Target Customer Identity Strip */}
          <div className="px-5 py-3 bg-[#eef2f8] border-b border-slate-200 flex items-center justify-between gap-2 flex-wrap">
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-slate-500">ลูกค้าที่กำลังจะแก้ไข</div>
              <div className="text-[14.5px] font-bold text-slate-900 truncate">{displayName}</div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="bv2-num px-2 py-0.5 rounded-[4px] text-[11.5px] font-bold bg-slate-900 text-white">
                {accountCode}
              </span>
              <span className="px-2 py-0.5 rounded-[4px] text-[11px] font-semibold bg-white text-slate-700 ring-1 ring-slate-300/80">
                {roleLabel}
              </span>
            </div>
          </div>

          {/* 3 Strict Warning Points */}
          <div className="px-5 py-4 space-y-3 text-[13px] text-slate-700 leading-relaxed">
            <div className="flex items-start gap-2.5">
              <AlertTriangle size={16} className="text-red-600 shrink-0 mt-0.5" />
              <div>
                เป็นการแก้ไข <strong className="text-red-700">โปรไฟล์หลักของลูกค้าในฐานข้อมูลจริง</strong>{' '}
                (ไม่ใช่การแก้ชั่วคราวเฉพาะบิลนี้)
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <AlertTriangle size={16} className="text-amber-600 shrink-0 mt-0.5" />
              <div>
                มีผลโดยตรงกับ <strong className="text-slate-900">การจัดส่งพัสดุ ใบกำกับภาษี และประวัติการซื้อทั้งหมด</strong>{' '}
                หากแก้ผิดคนหรือลบเบอร์/ที่อยู่เดิม อาจทำให้ส่งของผิดได้
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <Lock size={16} className="text-slate-600 shrink-0 mt-0.5" />
              <div>
                <strong className="text-slate-900">ไม่มีระบบ Auto-Gen</strong> — กรุณาตรวจสอบและพิมพ์แก้ไขทีละช่องอย่างรอบคอบ
              </div>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-[6px] text-[13px] font-semibold text-slate-700 bg-white ring-1 ring-slate-300 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              ยกเลิก
            </button>
            <button
              type="button"
              onClick={() => setStep('edit')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[6px] text-[13px] font-bold text-white bg-red-700 hover:bg-red-800 shadow-sm transition-colors cursor-pointer"
            >
              <span>รับทราบ — เข้าสู่หน้าแก้ไข</span>
              <ArrowRight size={14} />
            </button>
          </div>
        </div>
      </div>,
      document.body
    );
  }

  return createPortal(
    <div
      className="bv2-portal-root fixed inset-0 z-[110] bg-slate-950/65 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5"
      onMouseDown={(e) => {
        backdropMouseDownRef.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (backdropMouseDownRef.current && e.target === e.currentTarget && !isSaving) {
          onClose();
        }
        backdropMouseDownRef.current = false;
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-customer-v2-title"
        className="w-full max-w-[780px] max-h-[90vh] flex flex-col rounded-[10px] overflow-hidden bg-[#f8fafc] shadow-[0_28px_60px_-15px_rgba(15,23,42,0.55)] ring-1 ring-slate-900/20"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Zone 1: Obsidian Identity Header */}
        <div
          className="relative px-5 pt-4 pb-3.5 text-white shrink-0"
          style={{
            background: 'linear-gradient(135deg, #0f172a 0%, #172542 58%, #1e293b 100%)'
          }}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[4px] text-[11px] font-semibold bg-amber-400/20 text-amber-200 ring-1 ring-amber-300/40">
                  <ShieldAlert size={12} />
                  <span>แก้ไขข้อมูลลูกค้าหลัก</span>
                </span>
                <span className="bv2-num inline-flex items-center gap-1 px-2 py-0.5 rounded-[4px] text-[11px] font-semibold bg-white/10 text-slate-200 ring-1 ring-white/15">
                  <Lock size={10} />
                  <span>{accountCode}</span>
                </span>
                <span className="inline-flex items-center px-2 py-0.5 rounded-[4px] text-[11px] font-medium bg-sky-400/15 text-sky-200">
                  {roleLabel}
                </span>
              </div>
              <h2
                id="edit-customer-v2-title"
                className="mt-1.5 text-[17px] font-bold text-white leading-snug break-words"
              >
                {displayName}
              </h2>
            </div>

            <button
              type="button"
              disabled={isSaving}
              onClick={onClose}
              aria-label="ปิดหน้าต่างแก้ไขลูกค้า"
              className="p-2 -mr-1.5 -mt-1 text-slate-300 hover:text-white hover:bg-white/10 rounded-[6px] transition-colors cursor-pointer disabled:opacity-40"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* High-Visibility Permanent Warning Banner */}
        <div className="px-5 py-2.5 bg-amber-50 border-b border-amber-300/80 flex items-start gap-2.5 shrink-0">
          <AlertTriangle size={18} className="text-red-600 shrink-0 mt-0.5" />
          <div className="text-[12.5px] leading-relaxed text-slate-800">
            <span className="font-bold text-red-700">คำเตือนสำคัญ:</span>{' '}
            การแก้ไขข้อมูลในหน้านี้เป็นการแก้{' '}
            <span className="font-semibold underline decoration-red-400">โปรไฟล์หลักของลูกค้าในฐานข้อมูลจริง</span>{' '}
            (มีผลกับบิลขาย การจัดส่ง และเอกสารทั้งหมด) — กรุณาพิมพ์ตรวจทีละช่องอย่างระมัดระวัง
            <span className="font-semibold text-amber-900"> (ปิดระบบ Auto-Gen เพื่อป้องกันข้อมูลเพี้ยน)</span>
          </div>
        </div>

        {/* Zone 2: Body (Step 1 Edit OR Step 2 Diff Confirm) */}
        {isLoadingProfile ? (
          <div className="flex-1 flex flex-col items-center justify-center py-16 px-6 text-slate-600 gap-2.5">
            <Loader2 size={24} className="animate-spin text-blue-600" />
            <span className="text-[13.5px] font-medium">กำลังโหลดข้อมูลลูกค้าตัวเต็ม...</span>
          </div>
        ) : step === 'edit' ? (
          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
            {/* Section 1: Identity */}
            <section>
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-[6px] bg-[#e9eff7] text-slate-800 mb-3">
                <User size={14} className="text-slate-600 shrink-0" />
                <h3 className="text-[13px] font-bold tracking-wide">1. ข้อมูลหลัก &amp; บัญชีลูกค้า</h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 px-1">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1 min-h-[20px]">
                    <label className="text-[12.5px] font-semibold text-slate-600">
                      รหัสลูกค้า (ล็อกถาวร)
                    </label>
                    <span className="inline-flex items-center gap-1 text-[10.5px] font-medium text-slate-500">
                      <Lock size={10} />
                      <span>แก้ไขไม่ได้</span>
                    </span>
                  </div>
                  <div className="w-full px-3 py-2 text-[13.5px] bv2-num font-semibold text-slate-600 bg-slate-200/70 rounded-[6px] ring-1 ring-slate-300/70 select-all">
                    {accountCode}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2 mb-1 min-h-[20px]">
                    <label className="text-[12.5px] font-semibold text-slate-600">
                      ระดับลูกค้า (เปลี่ยนได้ที่หน้าหลัก)
                    </label>
                  </div>
                  <div className="w-full px-3 py-2 text-[13.5px] font-semibold text-slate-700 bg-slate-200/70 rounded-[6px] ring-1 ring-slate-300/70">
                    {roleLabel}
                  </div>
                </div>

                <GuardedField
                  label="ชื่อร้าน / ชื่อลูกค้า"
                  fieldKey="accountName"
                  value={formState.accountName}
                  initialValue={initialSnapshot.accountName}
                  onChange={handleFieldChange}
                  onRevert={handleRevertField}
                  required
                  placeholder="ระบุชื่อร้านหรือชื่อลูกค้า"
                />

                <GuardedField
                  label="ชื่อผู้ติดต่อ / ผู้รับสินค้า"
                  fieldKey="contactName"
                  value={formState.contactName}
                  initialValue={initialSnapshot.contactName}
                  onChange={handleFieldChange}
                  onRevert={handleRevertField}
                  placeholder="เช่น คุณสมชาย"
                />
              </div>
            </section>

            {/* Section 2: Contact & Social */}
            <section>
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-[6px] bg-[#e9eff7] text-slate-800 mb-3">
                <Phone size={14} className="text-slate-600 shrink-0" />
                <h3 className="text-[13px] font-bold tracking-wide">2. ช่องทางติดต่อ &amp; ออนไลน์</h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 px-1">
                <GuardedField
                  label="เบอร์โทรศัพท์หลัก"
                  fieldKey="phone"
                  value={formState.phone}
                  initialValue={initialSnapshot.phone}
                  onChange={handleFieldChange}
                  onRevert={handleRevertField}
                  numeric
                  placeholder="08X-XXX-XXXX"
                />
                <GuardedField
                  label="อีเมล"
                  fieldKey="email"
                  type="email"
                  value={formState.email}
                  initialValue={initialSnapshot.email}
                  onChange={handleFieldChange}
                  onRevert={handleRevertField}
                  placeholder="name@example.com"
                />
                <GuardedField
                  label="LINE ID"
                  fieldKey="lineId"
                  value={formState.lineId}
                  initialValue={initialSnapshot.lineId}
                  onChange={handleFieldChange}
                  onRevert={handleRevertField}
                  placeholder="@lineid"
                />
                <GuardedField
                  label="Facebook / เพจร้าน"
                  fieldKey="facebookUrl"
                  value={formState.facebookUrl}
                  initialValue={initialSnapshot.facebookUrl}
                  onChange={handleFieldChange}
                  onRevert={handleRevertField}
                  placeholder="ชื่อเพจ หรือลิงก์ Facebook"
                />
                <GuardedField
                  label="Messenger"
                  fieldKey="messengerUrl"
                  value={formState.messengerUrl}
                  initialValue={initialSnapshot.messengerUrl}
                  onChange={handleFieldChange}
                  onRevert={handleRevertField}
                  placeholder="m.me/..."
                />
                <GuardedField
                  label="เว็บไซต์ร้าน"
                  fieldKey="storeWebsite"
                  value={formState.storeWebsite}
                  initialValue={initialSnapshot.storeWebsite}
                  onChange={handleFieldChange}
                  onRevert={handleRevertField}
                  placeholder="https://..."
                />
              </div>
            </section>

            {/* Section 3: Shipping & Address */}
            <section>
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-[6px] bg-[#e9eff7] text-slate-800 mb-3">
                <MapPin size={14} className="text-slate-600 shrink-0" />
                <h3 className="text-[13px] font-bold tracking-wide">3. ที่อยู่จัดส่ง &amp; ขนส่งประจำ</h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 px-1">
                <GuardedField
                  label="บ้านเลขที่ / ถนน / ซอย / อาคาร"
                  fieldKey="addressLine"
                  value={formState.addressLine}
                  initialValue={initialSnapshot.addressLine}
                  onChange={handleFieldChange}
                  onRevert={handleRevertField}
                  multiline
                  colSpanClass="sm:col-span-2"
                  placeholder="เลขที่ อาคาร หมู่บ้าน ซอย ถนน"
                />
                <GuardedField
                  label="แขวง / ตำบล"
                  fieldKey="subDistrict"
                  value={formState.subDistrict}
                  initialValue={initialSnapshot.subDistrict}
                  onChange={handleFieldChange}
                  onRevert={handleRevertField}
                  placeholder="แขวง / ตำบล"
                />
                <GuardedField
                  label="เขต / อำเภอ"
                  fieldKey="district"
                  value={formState.district}
                  initialValue={initialSnapshot.district}
                  onChange={handleFieldChange}
                  onRevert={handleRevertField}
                  placeholder="เขต / อำเภอ"
                />
                <GuardedField
                  label="จังหวัด"
                  fieldKey="province"
                  value={formState.province}
                  initialValue={initialSnapshot.province}
                  onChange={handleFieldChange}
                  onRevert={handleRevertField}
                  placeholder="จังหวัด"
                />
                <GuardedField
                  label="รหัสไปรษณีย์"
                  fieldKey="zipCode"
                  value={formState.zipCode}
                  initialValue={initialSnapshot.zipCode}
                  onChange={handleFieldChange}
                  onRevert={handleRevertField}
                  numeric
                  maxLength={5}
                  placeholder="10XXX"
                />

                <div>
                  <div className="flex items-center justify-between gap-2 mb-1 min-h-[20px]">
                    <label className="text-[12.5px] font-semibold text-slate-700">ขนส่งประจำ</label>
                    {isLogisticDirty && (
                      <div className="flex items-center gap-1.5">
                        <span className="inline-flex items-center px-1.5 py-0.5 rounded-[4px] text-[10.5px] font-bold bg-amber-500 text-slate-950">
                          แก้ไขแล้ว
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRevertField('logisticProvider')}
                          className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-[4px] text-[10.5px] font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-200/80 cursor-pointer"
                        >
                          <RotateCcw size={10} />
                          <span>คืนค่า</span>
                        </button>
                      </div>
                    )}
                  </div>
                  <select
                    value={formState.logisticProvider}
                    onChange={(e) => handleFieldChange('logisticProvider', e.target.value)}
                    className={`w-full px-3 py-2 text-[13.5px] text-slate-900 rounded-[6px] outline-none transition-all ${
                      isLogisticDirty
                        ? 'ring-2 ring-amber-400 bg-amber-50/70 focus:ring-amber-500'
                        : 'ring-1 ring-slate-300/90 bg-white focus:ring-2 focus:ring-blue-600'
                    }`}
                  >
                    <option value="">-- ไม่ระบุขนส่งประจำ --</option>
                    {hasCustomLogistic && (
                      <option value={formState.logisticProvider}>{formState.logisticProvider}</option>
                    )}
                    {SHIPPING_METHOD_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <GuardedField
                  label="หมายเหตุการจัดส่ง"
                  fieldKey="logisticNote"
                  value={formState.logisticNote}
                  initialValue={initialSnapshot.logisticNote}
                  onChange={handleFieldChange}
                  onRevert={handleRevertField}
                  placeholder="เช่น ส่งก่อนเที่ยง / โทรก่อนส่ง"
                />
              </div>
            </section>

            {/* Section 4: Tax Invoice */}
            <section>
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-[6px] bg-[#e9eff7] text-slate-800 mb-3">
                <Building2 size={14} className="text-slate-600 shrink-0" />
                <h3 className="text-[13px] font-bold tracking-wide">4. ข้อมูลใบกำกับภาษี</h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 px-1">
                <GuardedField
                  label="เลขประจำตัวผู้เสียภาษี (13 หลัก)"
                  fieldKey="taxId"
                  value={formState.taxId}
                  initialValue={initialSnapshot.taxId}
                  onChange={handleFieldChange}
                  onRevert={handleRevertField}
                  numeric
                  maxLength={13}
                  placeholder="01055XXXXXXXX"
                />
                <GuardedField
                  label="สำนักงานใหญ่ / สาขา"
                  fieldKey="branch"
                  value={formState.branch}
                  initialValue={initialSnapshot.branch}
                  onChange={handleFieldChange}
                  onRevert={handleRevertField}
                  placeholder="เช่น สำนักงานใหญ่ หรือ สาขา 00001"
                />
              </div>
            </section>
          </div>
        ) : (
          /* Step 2: Before -> After Diff Confirmation Gate */
          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
            <div
              className={`px-4 py-3 rounded-[8px] flex items-start gap-3 ${
                hasClearingWarning
                  ? 'bg-red-50 ring-1 ring-red-300 text-red-900'
                  : 'bg-amber-50 ring-1 ring-amber-300 text-amber-950'
              }`}
            >
              <ShieldAlert
                size={20}
                className={hasClearingWarning ? 'text-red-600 shrink-0 mt-0.5' : 'text-amber-600 shrink-0 mt-0.5'}
              />
              <div className="text-[13px] leading-relaxed">
                <div className="font-bold">
                  {hasClearingWarning
                    ? 'ตรวจพบการลบข้อมูลสำคัญเดิมออก! กรุณาตรวจสอบให้แน่ใจ 100%'
                    : `สรุปรายการที่จะบันทึกทับข้อมูลลูกค้า (${changedFields.length} ช่อง)`}
                </div>
                <div className="text-[12px] opacity-90 mt-0.5">
                  โปรดเทียบค่า &quot;เดิม&quot; กับ &quot;ใหม่&quot; ด้านล่างทีละบรรทัดก่อนยืนยันบันทึก
                </div>
              </div>
            </div>

            <div className="rounded-[8px] overflow-hidden ring-1 ring-slate-200 bg-white">
              <div className="grid grid-cols-[170px_1fr_24px_1fr] gap-2 px-3.5 py-2 bg-[#e9eff7] text-[11.5px] font-bold text-slate-700">
                <span>หัวข้อ</span>
                <span>ข้อมูลเดิม</span>
                <span />
                <span>ข้อมูลใหม่ที่จะบันทึก</span>
              </div>
              <div className="divide-y divide-slate-100">
                {changedFields.map((item) => (
                  <div
                    key={item.key}
                    className={`grid grid-cols-1 sm:grid-cols-[170px_1fr_24px_1fr] gap-2 items-center px-3.5 py-2.5 text-[12.5px] ${
                      item.isClearing ? 'bg-red-50/50' : ''
                    }`}
                  >
                    <div className="font-semibold text-slate-800">{item.label}</div>
                    <div className="text-slate-500 break-words line-through decoration-slate-400">
                      {item.before || <span className="italic text-slate-400">(ว่าง)</span>}
                    </div>
                    <div className="hidden sm:flex justify-center text-slate-400">
                      <ArrowRight size={14} />
                    </div>
                    <div className="font-semibold text-slate-900 break-words flex items-center gap-1.5 flex-wrap">
                      {item.after ? (
                        <span className="px-1.5 py-0.5 rounded-[4px] bg-amber-100 text-amber-950">
                          {item.after}
                        </span>
                      ) : (
                        <span className="px-1.5 py-0.5 rounded-[4px] bg-red-600 text-white text-[11px] font-bold">
                          (ถูกลบเป็นค่าว่าง!)
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <label className="flex items-start gap-2.5 px-3.5 py-3 rounded-[8px] bg-white ring-1 ring-slate-300 hover:ring-slate-400 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={confirmChecked}
                onChange={(e) => setConfirmChecked(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-slate-900 rounded cursor-pointer"
              />
              <span className="text-[13px] font-medium text-slate-800 leading-snug">
                ยืนยันว่าตรวจสอบข้อมูลลูกค้าถูกต้องแล้ว และรับทราบว่าจะมีผลกับบิลและการจัดส่ง
              </span>
            </label>
          </div>
        )}

        {/* Sticky Footer */}
        <div className="px-5 py-3 bg-white border-t border-slate-200 flex items-center justify-between gap-3 flex-wrap shrink-0">
          {step === 'edit' ? (
            <>
              <div className="flex items-center gap-2 text-[12.5px]">
                {changedFields.length > 0 ? (
                  <>
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] font-bold bg-amber-100 text-amber-900">
                      แก้ไขแล้ว {changedFields.length} รายการ
                    </span>
                    <button
                      type="button"
                      onClick={handleRevertAll}
                      className="text-[12px] font-medium text-slate-600 hover:text-slate-900 underline cursor-pointer"
                    >
                      ล้างที่แก้ทั้งหมด
                    </button>
                  </>
                ) : (
                  <span className="text-slate-500">ยังไม่มีการแก้ไขข้อมูล</span>
                )}
              </div>

              <div className="flex items-center gap-2.5 ml-auto">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-[6px] text-[13px] font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="button"
                  disabled={!canProceedToConfirm}
                  onClick={() => {
                    setConfirmChecked(false);
                    setStep('confirm');
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[6px] text-[13px] font-bold text-white bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 disabled:text-slate-500 transition-colors cursor-pointer disabled:cursor-not-allowed"
                >
                  <span>ตรวจสอบก่อนบันทึก ({changedFields.length})</span>
                  <ArrowRight size={14} />
                </button>
              </div>
            </>
          ) : (
            <>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => {
                  setStep('edit');
                  setConfirmChecked(false);
                }}
                className="px-4 py-2 rounded-[6px] text-[13px] font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer disabled:opacity-50"
              >
                ← กลับไปแก้ไข
              </button>

              <button
                type="button"
                disabled={!confirmChecked || isSaving}
                onClick={handleFinalConfirm}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-[6px] text-[13.5px] font-bold text-white bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-300 disabled:text-slate-500 transition-colors cursor-pointer disabled:cursor-not-allowed shadow-sm"
              >
                {isSaving ? (
                  <Loader2 size={15} className="animate-spin" />
                ) : (
                  <CheckCircle2 size={15} />
                )}
                <span>{isSaving ? 'กำลังบันทึก...' : 'ยืนยันบันทึกข้อมูลลูกค้า'}</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
