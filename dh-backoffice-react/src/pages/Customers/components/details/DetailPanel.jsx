import { useState, useEffect } from 'react';
import { X, Edit2, Trash2, Copy, Check, GitMerge } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../../../../firebase/config';

import ContactInfo from './ContactInfo';
import ShippingInfo from './ShippingInfo';
import TaxInfo from './TaxInfo';
import HistoryInfo from './HistoryInfo';
import MarketingInfo from './MarketingInfo';
import CustomerSyncModal from './CustomerSyncModal';
import CustomerRefundModal from '../../../../components/customers/CustomerRefundModal';
import WalletDisplay from '../displays/WalletDisplay';
import PointDisplay from '../displays/PointDisplay';
import { useCustomerFinancials } from '../../hooks/useCustomerFinancials';
import { getCollectionPath, formatDate, formatCurrency } from 'dh-shared';

import { getUserTier } from '../../../../firebase/credit/creditFormatService';
import { getUserProfile } from '../../../../firebase/userProfileService';
import { isRealWebAccount, hasEmailOnly } from '../../services/customerMergeAnalyzer';

const resolveRoleHeaderTheme = (roleVal) => {
  const r = String(roleVal || '').toLowerCase();
  if (r.includes('vip')) {
    return {
      gradient: 'from-[#0f172a] via-[#1e293b] to-[#3b2f13]',
      pill: 'bg-amber-400/20 text-amber-200'
    };
  }
  if (r.includes('mechanic') || r.includes('ช่าง')) {
    return {
      gradient: 'from-[#0f172a] via-[#172554] to-[#1e3a5f]',
      pill: 'bg-sky-400/20 text-sky-200'
    };
  }
  if (r.includes('wholesale') || r.includes('ส่ง')) {
    return {
      gradient: 'from-[#0f172a] via-[#132f2c] to-[#064e3b]',
      pill: 'bg-emerald-400/20 text-emerald-200'
    };
  }
  return {
    gradient: 'from-[#0f172a] via-[#1e293b] to-[#334155]',
    pill: 'bg-slate-400/20 text-slate-200'
  };
};

const DEFAULT_MANAGER_ROLES = ['Admin', 'Manager', 'Owner', 'manager', 'owner', 'admin', 'แอดมิน', 'ผู้จัดการ', 'เจ้าของ'];

export default function DetailPanel({
  customer,
  history,
  allCustomers = [],
  currentUserRole = 'Staff',
  managerRoles = DEFAULT_MANAGER_ROLES,
  onClose,
  onEdit,
  onDelete,
  onSyncRefresh
}) {
  // State สำหรับเก็บข้อมูลภาษีความปลอดภัยสูง
  const [secureTaxInfo, setSecureTaxInfo] = useState(null);
  const [isLoadingTax, setIsLoadingTax] = useState(false);

  // State สำหรับแอนิเมชันปุ่ม Copy
  const [copiedField, setCopiedField] = useState(null);

  // State สำหรับ Modal โอนย้ายบัญชี
  const [isSyncModalOpen, setIsSyncModalOpen] = useState(false);
  // State สำหรับ Modal โอนเงินคืน/จ่ายเงินสด
  const [isRefundModalOpen, setIsRefundModalOpen] = useState(false);

  // State สำหรับจัดการ Tabs
  const [activeTab, setActiveTab] = useState('overview');

  // ⚡ Lifted single financial listener (Deduplicates listener between WalletDisplay & PointDisplay)
  const targetFinancialId = customer?.id || customer?.uid;
  const customerFinancials = useCustomerFinancials(targetFinancialId);

  // ⚡ Enriched customer state for on-demand address & profile hydration
  const [enrichedCustomer, setEnrichedCustomer] = useState(customer);

  useEffect(() => {
    setEnrichedCustomer(customer);
  }, [customer?.id, customer?.uid]);

  const activeCustomer = enrichedCustomer || customer;

  // ⚡ On-Demand Profile Hydration (ดึงที่อยู่จริงจาก users/{uid} เมื่อแคตตาล็อกไม่มีที่อยู่)
  useEffect(() => {
    const custId = customer?.id || customer?.uid;
    const hasAddr = Boolean(customer?.address || customer?.legacyAddress || customer?.shippingAddress);
    if (!custId || hasAddr) return;

    let isMounted = true;
    getUserProfile(custId)
      .then((profile) => {
        if (
          isMounted &&
          profile &&
          (profile.address || profile.legacyAddress || profile.shippingAddress || profile.taxId || profile.contactName)
        ) {
          setEnrichedCustomer((prev) => {
            if (!prev || (prev.id !== custId && prev.uid !== custId)) return prev;
            return {
              ...prev,
              ...profile,
              address: profile.address || prev.address,
              legacyAddress: profile.legacyAddress || prev.legacyAddress,
              shippingAddress: profile.shippingAddress || prev.shippingAddress,
              taxId: profile.taxId || prev.taxId,
              contactName: profile.contactName || prev.contactName,
              firstName: profile.firstName || prev.firstName
            };
          });
        }
      })
      .catch((err) => console.warn('[DetailPanel] On-demand profile hydration warning:', err));

    return () => {
      isMounted = false;
    };
  }, [customer?.id, customer?.uid]);

  // รีเซ็ตแท็บเมื่อเปลี่ยนลูกค้า
  useEffect(() => {
    setActiveTab('overview');
  }, [customer?.id]);

  // 🕵️‍♂️ ดึงข้อมูลภาษีลับ เมื่อเปิดดูรายละเอียดลูกค้า
  useEffect(() => {
    const fetchSecureTaxData = async () => {
      if (!customer?.id) return;
      setIsLoadingTax(true);
      try {
        const taxRef = doc(db, getCollectionPath('users'), customer.id, 'private', 'taxInfo');
        const snap = await getDoc(taxRef);
        if (snap.exists()) {
          setSecureTaxInfo(snap.data());
        } else {
          setSecureTaxInfo(null);
        }
      } catch (error) {
        console.error('Error fetching secure tax info:', error);
      } finally {
        setIsLoadingTax(false);
      }
    };

    fetchSecureTaxData();
  }, [customer?.id]);

  if (!customer) return null;

  // 🏡 Smart Address Decoder (แปลง Object เป็น String ครอบคลุมทุกฟิลด์)
  const getFormattedAddress = () => {
    const addr =
      activeCustomer?.address ||
      activeCustomer?.legacyAddress ||
      activeCustomer?.shippingAddress ||
      activeCustomer?.defaultDeliveryNote;
    if (!addr) return 'ไม่ได้ระบุข้อมูลที่อยู่';
    if (typeof addr === 'string') return addr.trim();
    if (typeof addr === 'object') {
      if (addr.fullAddress && typeof addr.fullAddress === 'string') {
        return addr.fullAddress.trim();
      }
      const parts = [
        addr.addressLine || addr.address,
        addr.subDistrict
          ? addr.subDistrict.startsWith('ต.') || addr.subDistrict.startsWith('แขวง')
            ? addr.subDistrict
            : `ต.${addr.subDistrict}`
          : addr.subdistrict
          ? `ต.${addr.subdistrict}`
          : '',
        addr.district
          ? addr.district.startsWith('อ.') || addr.district.startsWith('เขต')
            ? addr.district
            : `อ.${addr.district}`
          : addr.amphur
          ? `อ.${addr.amphur}`
          : '',
        addr.province
          ? addr.province.startsWith('จ.')
            ? addr.province
            : `จ.${addr.province}`
          : addr.changwat
          ? `จ.${addr.changwat}`
          : '',
        addr.zipCode || addr.postalCode || addr.postcode || addr.zipcode
      ].filter(Boolean);
      return parts.length > 0 ? parts.join(' ').trim() : 'ไม่ได้ระบุข้อมูลที่อยู่';
    }
    return 'ไม่ได้ระบุข้อมูลที่อยู่';
  };

  // 📋 ฟังก์ชันคัดลอกข้อความ
  const handleCopy = (text, field) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 2000);
  };

  // 🌟 Standardize Account ID (เพื่อให้หน้าตารางและหน้าต่างรายละเอียดตรงกัน 100%)
  const displayAccountId =
    activeCustomer.accountId ||
    activeCustomer.customerCode ||
    (activeCustomer.id || activeCustomer.uid || '').substring(0, 8).toUpperCase();

  // 🌟 ฟังก์ชันหาชื่อที่ถูกต้องที่สุดของลูกค้า (ให้ตรงกับตาราง CustomerRow)
  const resolveDisplayName = (c) => {
    if (c.storeName) return c.storeName;
    if (c.displayName) return c.displayName;
    if (c.accountName) return c.accountName;
    if (c.firstName) return `${c.firstName} ${c.lastName || ''}`.trim();
    if (c.email) return c.email.split('@')[0];
    if (c.phone || c.phoneNumber) return c.phone || c.phoneNumber;
    return 'ไม่มีชื่อร้าน/ผู้ใช้';
  };

  const displayName = resolveDisplayName(activeCustomer);
  const roleLabel = activeCustomer.role || activeCustomer.rank || 'ทั่วไป';
  const roleTheme = resolveRoleHeaderTheme(roleLabel);
  const points = Number(
    activeCustomer.totalAccumulatedPoints ||
      customerFinancials?.creditPoints ||
      activeCustomer.creditPoints ||
      activeCustomer.stats?.totalAccumulatedPoints ||
      0
  );
  const tier = getUserTier(points);
  const isWebSynced = isRealWebAccount(activeCustomer);
  const isEmailOnly = hasEmailOnly(activeCustomer);
  const canMerge = Array.isArray(managerRoles)
    ? managerRoles.includes(currentUserRole)
    : DEFAULT_MANAGER_ROLES.includes(currentUserRole);

  return (
    <aside className="flex flex-col h-full bg-[#e8eff8] overflow-hidden shadow-[0_8px_28px_-6px_rgba(15,23,42,0.16)]">
      {/* 1. Two-Tone Executive Identity Pass Header */}
      <div className={`relative bg-gradient-to-br ${roleTheme.gradient} text-white px-4 pt-4 pb-3.5 shrink-0`}>
        <div className="flex items-start justify-between gap-2 mb-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 flex-wrap mb-1.5">
              <span className={`px-2 py-0.5 rounded-[6px] text-[11px] font-bold tracking-wide ${roleTheme.pill}`}>
                {roleLabel}
              </span>
              <span
                className="px-2 py-0.5 rounded-[6px] text-[11px] font-semibold bg-white/10 text-slate-200 inline-flex items-center gap-1"
                title={`ระดับแต้มสะสม: ${points.toLocaleString()} แต้ม`}
              >
                <span>{tier.icon || '🌟'}</span>
                <span>{tier.name || 'Member'}</span>
              </span>
              {Boolean(customer.hasTaxInfo || customer.taxInvoiceNeeded || customer.taxId) && (
                <span className="px-2 py-0.5 rounded-[6px] text-[11px] font-semibold bg-indigo-400/20 text-indigo-200">
                  TAX
                </span>
              )}
              <span
                className={`px-2 py-0.5 rounded-[6px] text-[11px] font-semibold ${
                  isWebSynced
                    ? 'bg-emerald-400/20 text-emerald-200'
                    : isEmailOnly
                    ? 'bg-sky-400/15 text-sky-200'
                    : 'bg-amber-400/15 text-amber-200'
                }`}
                title={
                  isWebSynced
                    ? `บัญชีเว็บจริง (${activeCustomer.email || 'Web'})`
                    : isEmailOnly
                    ? `มีเฉพาะอีเมลติดต่อ (${activeCustomer.email}) ยังไม่เคยล็อกอินเว็บ`
                    : 'บัญชีหลังบ้าน (ยังไม่เชื่อมเว็บ)'
                }
              >
                {isWebSynced ? 'เชื่อมเว็บแล้ว' : isEmailOnly ? 'มีอีเมล (ยังไม่เชื่อมเว็บ)' : 'ยังไม่เชื่อมเว็บ'}
              </span>
            </div>
            <h2 className="text-[15px] font-bold leading-snug text-white break-words" title={displayName}>
              {displayName}
            </h2>
          </div>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              title="ปิดหน้ารายละเอียด"
              className="p-1.5 rounded-[8px] bg-white/10 hover:bg-white/20 text-slate-200 transition-colors shrink-0"
            >
              <X size={16} />
            </button>
          )}
        </div>

        {/* Account ID Copy Strip */}
        <div className="flex items-center justify-between gap-2 mb-3">
          <button
            type="button"
            onClick={() => handleCopy(displayAccountId, 'accountId')}
            title="คัดลอกรหัสบัญชี"
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] bg-white/10 hover:bg-white/15 text-xs font-mono text-slate-100 transition-colors"
          >
            <span>ID: {displayAccountId}</span>
            {copiedField === 'accountId' ? (
              <Check size={12} className="text-emerald-300" />
            ) : (
              <Copy size={12} className="text-slate-300" />
            )}
          </button>
          <span className="text-[11px] text-slate-300">
            {activeCustomer.customerType === 'individual' ? 'บุคคลธรรมดา' : 'นิติบุคคล / ร้านค้า'}
          </span>
        </div>

        {/* Financial Summary Strip (Flat translucent cells, no wireframe cages) */}
        <div className="grid grid-cols-2 gap-2">
          <div className="bg-white/10 backdrop-blur-xs rounded-[8px] px-3 py-2">
            <span className="text-[10px] font-semibold text-slate-300 tracking-wide block">
              DH มียอดค้างลูกค้า (WALLET)
            </span>
            <div className="flex items-baseline justify-between mt-0.5 gap-1">
              <WalletDisplay
                customerId={customer.id}
                customer={customer}
                financials={customerFinancials}
                live={true}
                showSymbol={true}
                className="text-lg font-bold font-mono tabular-nums text-white"
              />
              <button
                type="button"
                onClick={() => setIsRefundModalOpen(true)}
                className="text-[11px] font-semibold text-rose-200 hover:text-white underline underline-offset-2 shrink-0"
                title="ขอคืนเงิน"
              >
                คืนเงิน
              </button>
            </div>
          </div>

          <div className="bg-white/10 backdrop-blur-xs rounded-[8px] px-3 py-2">
            <span className="text-[10px] font-semibold text-slate-300 tracking-wide block">
              คะแนนสะสม (POINTS)
            </span>
            <div className="flex items-baseline justify-between mt-0.5 gap-1">
              <PointDisplay
                customerId={customer.id}
                customer={customer}
                financials={customerFinancials}
                live={true}
                className="text-lg font-bold font-mono tabular-nums text-amber-300"
              />
              <span className="text-[11px] text-slate-300">แต้ม</span>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Primary Action Strip (Prominent Merge & Edit) */}
      <div className="px-3 py-2.5 bg-[#dce4f0] flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => {
            if (!canMerge) {
              toast.error('สงวนสิทธิ์การควบรวมบัญชีเฉพาะผู้จัดการ / แอดมินเท่านั้น');
              return;
            }
            setIsSyncModalOpen(true);
          }}
          title={canMerge ? 'รวบ / โอนย้ายบัญชี' : 'สงวนสิทธิ์เฉพาะผู้จัดการ / แอดมินเท่านั้น'}
          className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-[8px] text-xs font-bold shadow-xs transition-colors ${
            canMerge
              ? 'bg-[#0f172a] hover:bg-[#1e293b] text-white'
              : 'bg-slate-400/70 text-white/80 cursor-not-allowed'
          }`}
        >
          <GitMerge size={14} className="text-sky-300" />
          <span>รวบ / โอนย้ายบัญชี</span>
        </button>
        <button
          type="button"
          onClick={() => onEdit(activeCustomer)}
          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-[8px] bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold shadow-xs transition-colors"
        >
          <Edit2 size={14} className="text-indigo-600" />
          <span>แก้ไขข้อมูล</span>
        </button>
      </div>

      {/* 3. Underline Tab Bar */}
      <div className="px-4 bg-white border-b border-slate-200/80 flex items-center gap-5 shrink-0">
        {[
          { id: 'overview', label: 'ข้อมูลทั่วไป' },
          { id: 'marketing', label: 'โฆษณา & ร้านค้า' },
          { id: 'history', label: `ประวัติสั่งซื้อ${history?.length ? ` (${history.length})` : ''}` }
        ].map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`py-2.5 text-xs font-bold relative transition-colors ${
                isActive ? 'text-[#0f172a]' : 'text-slate-400 hover:text-slate-600'
              }`}
            >
              {tab.label}
              {isActive && (
                <span className="absolute bottom-0 left-0 right-0 h-[2.5px] bg-[#0f172a] rounded-t-full" />
              )}
            </button>
          );
        })}
      </div>

      {/* 4. Scrollable Content Area on Recessed Slate Canvas */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {activeTab === 'overview' && (
          <div className="space-y-3 animate-in fade-in slide-in-from-bottom-2 duration-200">
            <div className="bg-white rounded-[10px] p-3.5 shadow-[0_2px_8px_rgba(15,23,42,0.05)]">
              <ContactInfo customer={activeCustomer} handleCopy={handleCopy} copiedField={copiedField} />
            </div>

            <div className="bg-white rounded-[10px] p-3.5 shadow-[0_2px_8px_rgba(15,23,42,0.05)]">
              <ShippingInfo
                customer={activeCustomer}
                getFormattedAddress={getFormattedAddress}
                handleCopy={handleCopy}
                copiedField={copiedField}
              />
            </div>

            <div className="bg-white rounded-[10px] p-3.5 shadow-[0_2px_8px_rgba(15,23,42,0.05)]">
              <TaxInfo
                isLoadingTax={isLoadingTax}
                secureTaxInfo={secureTaxInfo}
                handleCopy={handleCopy}
                copiedField={copiedField}
              />
            </div>
          </div>
        )}

        {activeTab === 'marketing' && (
          <div className="bg-white rounded-[10px] p-3.5 shadow-[0_2px_8px_rgba(15,23,42,0.05)]">
            <MarketingInfo customer={activeCustomer} />
          </div>
        )}

        {activeTab === 'history' && (
          <div className="bg-white rounded-[10px] p-3.5 shadow-[0_2px_8px_rgba(15,23,42,0.05)] animate-in fade-in slide-in-from-bottom-2 duration-200">
            <HistoryInfo history={history} formatDate={formatDate} formatCurrency={formatCurrency} />
          </div>
        )}
      </div>

      {/* 5. Calm Footer */}
      <div className="px-3 py-2 bg-[#dce4f0] flex items-center justify-end shrink-0">
        <button
          type="button"
          onClick={onDelete}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] text-xs font-bold text-rose-600 hover:bg-rose-50 transition-colors"
        >
          <Trash2 size={14} />
          <span>ลบลูกค้า</span>
        </button>
      </div>

      <CustomerSyncModal
        isOpen={isSyncModalOpen}
        onClose={() => setIsSyncModalOpen(false)}
        customer={activeCustomer}
        allCustomers={allCustomers}
        onSyncComplete={() => {
          setIsSyncModalOpen(false);
          onSyncRefresh?.();
          onClose();
        }}
      />

      <CustomerRefundModal
        isOpen={isRefundModalOpen}
        onClose={() => setIsRefundModalOpen(false)}
        customer={activeCustomer}
        onSuccess={() => {
          setIsRefundModalOpen(false);
          onSyncRefresh?.();
          onClose();
        }}
      />
    </aside>
  );
}
