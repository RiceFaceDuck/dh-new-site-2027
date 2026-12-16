import { toast } from 'react-hot-toast';
import { useState, useEffect } from 'react';
import { 
  X, UserPlus, Save, Loader2, Sparkles, ChevronDown, ChevronUp
} from 'lucide-react';
import { parseCustomerAddress } from 'dh-shared';
import { generateAccountId, checkAccountIdExists } from '../../../../firebase/customer/accountIdService';
import { syncCustomerAccount } from '../../../../firebase/customerAdminService';
import MainInfoSection from './sections/MainInfoSection';
import ContactInfoSection from './sections/ContactInfoSection';
import ShippingInfoSection from './sections/ShippingInfoSection';
import { findBestCustomerMatches } from '../../services/customerMatchingService';
import CustomerSuggestionCard from './CustomerSuggestionCard';

export default function CustomerModal({
  isOpen,
  onClose,
  isEditMode,
  formData,
  setFormData,
  onSubmit,
  isSubmitting,
  existingCustomers = [],
  onSelectExistingCustomer
}) {
  const [isValidatingId, setIsValidatingId] = useState(false);
  const [idError, setIdError] = useState('');
  const [idSuccess, setIdSuccess] = useState(false);
  const [duplicateIdToSync, setDuplicateIdToSync] = useState(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [rawInputText, setRawInputText] = useState('');
  const [showSmartPaste, setShowSmartPaste] = useState(!isEditMode);
  const [matchedCustomer, setMatchedCustomer] = useState(null);
  const [matchedCustomers, setMatchedCustomers] = useState([]);
  const [parsedDataState, setParsedDataState] = useState(null);

  useEffect(() => {
    if (!isOpen) {
      setRawInputText('');
      setMatchedCustomer(null);
      setMatchedCustomers([]);
      setParsedDataState(null);
    } else {
      setShowSmartPaste(!isEditMode);
    }
  }, [isOpen, isEditMode]);

  const handlePasteTextChange = (text) => {
    setRawInputText(text);
    if (!text.trim()) {
      setMatchedCustomer(null);
      setMatchedCustomers([]);
      setParsedDataState(null);
      return;
    }

    const parsed = parseCustomerAddress(text);
    setParsedDataState(parsed);

    // 🔍 In-memory customer matching (0 Firestore Reads - Returns all potential matches)
    if (!isEditMode && Array.isArray(existingCustomers) && existingCustomers.length > 0) {
      const matches = findBestCustomerMatches(parsed, existingCustomers, 25, 5);
      if (matches && matches.length > 0) {
        setMatchedCustomer(matches[0]);
        setMatchedCustomers(matches);
      } else {
        setMatchedCustomer(null);
        setMatchedCustomers([]);
      }
    } else {
      setMatchedCustomer(null);
      setMatchedCustomers([]);
    }
    setFormData(prev => ({
      ...prev,
      accountName: parsed.accountName || prev.accountName || '',
      storeName: parsed.storeName || parsed.accountName || prev.storeName || '',
      contactName: parsed.contactName || prev.contactName || '',
      firstName: parsed.contactName || prev.firstName || '',
      phone: parsed.phone || prev.phone || '',
      phoneNumber: parsed.phone || prev.phoneNumber || prev.phone || '',
      email: parsed.email || prev.email || '',
      taxId: parsed.taxId || prev.taxId || '',
      branch: parsed.branch || prev.branch || '',
      lineId: parsed.lineId || prev.lineId || '',
      facebookUrl: parsed.facebookUrl || prev.facebookUrl || '',
      facebook: parsed.facebook || prev.facebook || '',
      logisticProvider: parsed.logisticProvider || prev.logisticProvider || '',
      preferredCourier: parsed.preferredCourier || prev.preferredCourier || '',
      logisticNote: parsed.logisticNote || prev.logisticNote || '',
      shippingNotes: parsed.shippingNotes || prev.shippingNotes || '',
      address: {
        ...(typeof prev.address === 'object' ? prev.address : {}),
        addressLine: parsed.addressLine || (typeof prev.address === 'object' ? prev.address?.addressLine : '') || '',
        subDistrict: parsed.subDistrict || (typeof prev.address === 'object' ? prev.address?.subDistrict : '') || '',
        district: parsed.district || (typeof prev.address === 'object' ? prev.address?.district : '') || '',
        province: parsed.province || (typeof prev.address === 'object' ? prev.address?.province : '') || '',
        zipCode: parsed.zipCode || (typeof prev.address === 'object' ? prev.address?.zipCode : '') || '',
        postalCode: parsed.postalCode || (typeof prev.address === 'object' ? prev.address?.postalCode : '') || ''
      }
    }));
  };

  // ตรวจสอบเมื่อพิมพ์ ID ใหม่ (Debounce เล็กน้อย)
  useEffect(() => {
    const checkId = async () => {
      const code = formData.customerCode || formData.accountId;
      if (!code) {
        setIdError('');
        setIdSuccess(false);
        return;
      }
      
      // ข้ามการเช็คถ้ารหัสเหมือนเดิมในโหมด Edit
      if (isEditMode && code === formData.originalAccountId) {
        setIdError('');
        setIdSuccess(true);
        return;
      }

      setIsValidatingId(true);
      setIdError('');
      setIdSuccess(false);

      try {
        const isDuplicate = await checkAccountIdExists(code, formData.id);
        if (isDuplicate) {
          setIdError('รหัสลูกค้านี้มีในระบบแล้ว');
          setDuplicateIdToSync(code);
        } else {
          setIdSuccess(true);
          setDuplicateIdToSync(null);
        }
      } catch (error) {
    console.error("🔥 Error:", error);
    toast.error(error?.message || "เกิดข้อผิดพลาด");

        setIdError('เกิดข้อผิดพลาดในการตรวจสอบรหัส');
      } finally {
        setIsValidatingId(false);
      }
    };

    const timeoutId = setTimeout(checkId, 500);
    return () => clearTimeout(timeoutId);
  }, [formData.customerCode, formData.accountId, isEditMode, formData.id, formData.originalAccountId]);

  if (!isOpen) return null;

  // ฟังก์ชันช่วยอัปเดตข้อมูลใน Form
  const handleChange = (field, value) => {
    if (field.includes('.')) {
      const [parent, child] = field.split('.');
      setFormData(prev => ({ 
        ...prev, 
        [parent]: {
          ...(prev[parent] || {}),
          [child]: value
        }
      }));
    } else {
      setFormData(prev => ({ ...prev, [field]: value }));
    }
  };

  const handleGenerateId = () => {
    const newId = generateAccountId();
    setFormData(prev => ({ ...prev, customerCode: newId, accountId: newId }));
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    if (idError) return; // ป้องกันการ Submit ถ้ารหัสซ้ำ
    onSubmit(e);
  };

  const handleSyncAccount = async (targetId) => {
    setIsSyncing(true);
    setIdError('');
    try {
      const res = await syncCustomerAccount(formData.id, targetId);
      toast.success(res.message || 'โอนย้ายข้อมูลสำเร็จ');
      onClose(); // ปิด Modal หลังจากซิงค์สำเร็จ
    } catch (err) {
      console.error("🔥 Error:", err);
      toast.error(err?.message || "เกิดข้อผิดพลาด");
      setIdError(err.message);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleSelectSuggestedCustomer = (candidate, payload) => {
    if (onSelectExistingCustomer) {
      onSelectExistingCustomer(candidate, payload);
    } else {
      setFormData(prev => ({
        ...prev,
        ...candidate,
        ...(payload || {})
      }));
      toast.success(`โหลดข้อมูลของ ${candidate.storeName || candidate.accountId} เรียบร้อยแล้ว`);
    }
    setMatchedCustomer(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-center items-center p-4 sm:p-6">
      {/* พื้นหลังเบลอ */}
      <div 
        className="absolute inset-0 bg-black/60 backdrop-blur-xs transition-opacity" 
        onClick={onClose}
      ></div>
      
      {/* ตัวกล่อง Modal */}
      <div className="relative bg-[#e8eff8] w-full max-w-3xl rounded-[12px] shadow-[0_24px_60px_-12px_rgba(15,23,42,0.45)] flex flex-col max-h-[90vh] overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        
        {/* Dark Obsidian Header */}
        <div className="px-5 py-4 bg-[#0f172a] text-white flex justify-between items-center gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold flex items-center gap-2">
                {isEditMode ? (
                  <><Save className="text-sky-400" size={18}/> แก้ไขข้อมูลลูกค้า</>
                ) : (
                  <><UserPlus className="text-sky-400" size={18}/> เพิ่มลูกค้าระบบ Manual</>
                )}
              </h2>
              {isEditMode && (formData.accountId || formData.customerCode) && (
                <span className="px-2 py-0.5 rounded-[6px] bg-white/10 text-sky-300 font-mono text-[11px] font-bold">
                  {formData.accountId || formData.customerCode}
                </span>
              )}
            </div>
            {isEditMode && (formData.storeName || formData.accountName) && (
              <p className="text-xs text-slate-300 truncate mt-0.5">
                {formData.storeName || formData.accountName}
              </p>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowSmartPaste(v => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] bg-amber-400/15 hover:bg-amber-400/25 text-amber-200 text-xs font-bold transition-colors"
            >
              <Sparkles size={13} />
              <span>วางข้อมูลด่วน</span>
              {showSmartPaste ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
            </button>
            <button 
              type="button"
              onClick={onClose}
              className="p-2 bg-white/10 hover:bg-white/20 text-slate-300 rounded-[8px] transition-colors"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Collapsible Smart Paste Strip */}
        {showSmartPaste && (
          <div className="px-5 py-3 bg-amber-50 border-b border-amber-200/70 space-y-2 shrink-0">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                <Sparkles size={14} className="text-amber-600" />
                วางข้อมูลลูกค้าชุดเดียวที่นี่ (ก๊อปปี้จาก Chat / Line / FB)
              </label>
              <span className="text-[10px] text-amber-800 bg-amber-200/60 font-bold px-2 py-0.5 rounded-[6px]">
                Smart Real-time Parser
              </span>
            </div>
            <textarea 
              rows={2} 
              value={rawInputText} 
              onChange={e => handlePasteTextChange(e.target.value)} 
              placeholder="ตัวอย่าง: ร้านดีไอวาย คอมพิวเตอร์ คุณ ภวัต บุญมา 065-4428822 91/364 ม.2 พฤกษา14บี ต.บางคูรัด อ.บางบัวทอง จ.นนทบุรี 11110" 
              className="w-full p-2.5 rounded-[8px] text-xs bg-white text-slate-900 placeholder:text-slate-400 focus:outline-2 focus:outline-amber-500 outline-hidden transition-all resize-none font-sans" 
            />
          </div>
        )}

        {/* Body (Color-Zoned Form on Recessed Slate Canvas) */}
        <form onSubmit={handleFormSubmit} className="flex-1 overflow-y-auto p-4 md:p-5 scrollbar-thin">
          <div className="space-y-3.5">

            {/* 🔍 Smart Customer Matching Suggestion Card */}
            {!isEditMode && (matchedCustomer || (matchedCustomers && matchedCustomers.length > 0)) && (
              <div className="animate-in fade-in duration-200">
                <CustomerSuggestionCard
                  match={matchedCustomer}
                  matches={matchedCustomers}
                  parsedData={parsedDataState}
                  onSelectCustomer={handleSelectSuggestedCustomer}
                  onCreateNew={() => {
                    setMatchedCustomer(null);
                    setMatchedCustomers([]);
                  }}
                  onDismiss={() => {
                    setMatchedCustomer(null);
                    setMatchedCustomers([]);
                  }}
                />
              </div>
            )}
            
            {/* Zone 1: ข้อมูลหลัก (Sky Accent) */}
            <section className="bg-white rounded-[10px] overflow-hidden shadow-[0_2px_10px_rgba(15,23,42,0.06)]">
              <div className="h-1 bg-sky-500" />
              <div className="p-4">
                <MainInfoSection
                    formData={formData}
                    handleChange={handleChange}
                    isEditMode={isEditMode}
                    isValidatingId={isValidatingId}
                    isSyncing={isSyncing}
                    idSuccess={idSuccess}
                    idError={idError}
                    duplicateIdToSync={duplicateIdToSync}
                    handleGenerateId={handleGenerateId}
                    setFormData={setFormData}
                    handleSyncAccount={handleSyncAccount}
                />
              </div>
            </section>

            {/* Zone 2: ข้อมูลการติดต่อ (Indigo Accent) */}
            <section className="bg-white rounded-[10px] overflow-hidden shadow-[0_2px_10px_rgba(15,23,42,0.06)]">
              <div className="h-1 bg-indigo-500" />
              <div className="p-4">
                <ContactInfoSection formData={formData} handleChange={handleChange} />
              </div>
            </section>

            {/* Zone 3: การจัดส่ง (Emerald Accent) */}
            <section className="bg-white rounded-[10px] overflow-hidden shadow-[0_2px_10px_rgba(15,23,42,0.06)]">
              <div className="h-1 bg-emerald-500" />
              <div className="p-4">
                <ShippingInfoSection formData={formData} handleChange={handleChange} />
              </div>
            </section>
          </div>
        </form>

        {/* Footer (Actions) */}
        <div className="px-5 py-3.5 bg-white flex justify-end gap-2.5 shrink-0">
          <button 
            type="button" 
            onClick={onClose}
            disabled={isSubmitting}
            className="px-4 py-2 bg-[#f4f7fb] text-slate-700 rounded-[8px] hover:bg-slate-200 font-bold text-xs transition-colors disabled:opacity-50"
          >
            ยกเลิก
          </button>
          <button 
            type="button"
            onClick={handleFormSubmit}
            disabled={isSubmitting || Boolean(idError) || isValidatingId}
            className="px-5 py-2 bg-[#0f172a] hover:bg-[#1e293b] text-white rounded-[8px] font-bold text-xs transition-all flex justify-center items-center gap-2 shadow-xs active:scale-95 disabled:opacity-70"
          >
            {isSubmitting ? (
              <><Loader2 size={15} className="animate-spin"/> กำลังบันทึก...</>
            ) : isEditMode ? (
              <><Save size={15} strokeWidth={2.5}/> บันทึกการแก้ไข</>
            ) : (
              <><UserPlus size={15} strokeWidth={2.5}/> บันทึกลูกค้าระบบ</>
            )}
          </button>
        </div>

      </div>
    </div>
  );
}