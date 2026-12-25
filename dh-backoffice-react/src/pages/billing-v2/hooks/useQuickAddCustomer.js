import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { parseCustomerAddress } from 'dh-shared';
import { getCustomerDisplayName } from 'dh-shared/src/utils/customerUtils';
import { findBestCustomerMatches, normalizePhone } from '../../Customers/services/customerMatchingService';
import { quickCustomerService } from '../../../components/billing/pos/settings/customer/services/quickCustomerService';

export function useQuickAddCustomer({ isOpen, initialQuery = '', existingCustomers = [], onSyncCustomersDelta, onCustomerSelected }) {
  const [rawText, setRawText] = useState('');
  const [formExpanded, setFormExpanded] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const [accountName, setAccountName] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState('ร้านช่าง');
  const [addressLine, setAddressLine] = useState('');
  const [parsedMeta, setParsedMeta] = useState({});

  const handlePasteChange = (val) => {
    setRawText(val);
    if (!val.trim()) {
      setAccountName('');
      setPhone('');
      setAddressLine('');
      setParsedMeta({});
      return;
    }
    const parsed = parseCustomerAddress(val) || {};
    setParsedMeta(parsed);
    const resolvedName = parsed.accountName || parsed.storeName || parsed.contactName || val.trim();
    const resolvedPhone = parsed.phone || parsed.phoneNumber || '';
    const resolvedAddr = [
      parsed.addressLine,
      parsed.subDistrict ? (parsed.province?.includes('กรุงเทพ') ? `แขวง${parsed.subDistrict}` : `ต.${parsed.subDistrict}`) : '',
      parsed.district ? (parsed.province?.includes('กรุงเทพ') ? `เขต${parsed.district}` : `อ.${parsed.district}`) : '',
      parsed.province ? (parsed.province.startsWith('จ.') ? parsed.province : `จ.${parsed.province}`) : '',
      parsed.postalCode || parsed.zipCode
    ]
      .filter(Boolean)
      .join(' ');
    setAccountName(resolvedName);
    setPhone(resolvedPhone);
    setAddressLine(resolvedAddr);
  };

  useEffect(() => {
    if (!isOpen) return;
    onSyncCustomersDelta?.(15000);
    setFormExpanded(false);
    setRole('ร้านช่าง');
    const seed = String(initialQuery || '').trim();
    if (seed) {
      handlePasteChange(seed);
    } else {
      setRawText('');
      setAccountName('');
      setPhone('');
      setAddressLine('');
      setParsedMeta({});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialQuery]);

  // R22: Pure In-Memory Duplicate Detection (0 Firestore Reads)
  const matchRows = useMemo(() => {
    const cleanName = (accountName || '').trim();
    const cleanDigits = normalizePhone(phone || '');
    if (!cleanName && cleanDigits.length < 4) return [];

    const queryObj = {
      ...parsedMeta,
      accountName: cleanName,
      storeName: cleanName,
      phone: phone || '',
      phones: cleanDigits ? [cleanDigits] : []
    };

    const matches = findBestCustomerMatches(queryObj, existingCustomers || [], 35, 4) || [];
    return matches.map((m) => {
      const reasons = Array.isArray(m.matchReasons) ? m.matchReasons.join(' ') : '';
      const isPhoneMatch = reasons.includes('เบอร์') || reasons.toLowerCase().includes('phone');
      return {
        customer: m.candidate,
        kind: isPhoneMatch ? 'phone' : 'name',
        prefix: isPhoneMatch ? 'พบเบอร์เหมือน' : 'พบชื่อเหมือน',
        score: m.score
      };
    });
  }, [accountName, phone, parsedMeta, existingCustomers]);

  const handleSelectExisting = (customer) => {
    const name = getCustomerDisplayName(customer, 'ไม่ระบุชื่อ');
    toast.success(`เลือกลูกค้าเดิม "${name}" จากระบบแล้ว (ป้องกันข้อมูลซ้ำ)`);
    onCustomerSelected?.(customer, false);
  };

  const handleSaveNewCustomer = async () => {
    const trimmedName = (accountName || '').trim();
    if (!trimmedName || trimmedName === 'ลูกค้าใหม่') {
      toast.error('กรุณาระบุชื่อร้าน หรือชื่อลูกค้าให้ชัดเจน');
      return;
    }

    setIsSaving(true);
    try {
      const mergedParsed = {
        ...parsedMeta,
        accountName: trimmedName,
        contactName: parsedMeta.contactName || trimmedName,
        phone: (phone || '').trim() || 'สงวนสิทธิ์',
        addressLine: addressLine || parsedMeta.addressLine || ''
      };
      const payload = quickCustomerService.buildCustomerPayload(mergedParsed, role);
      const created = await quickCustomerService.executeCreateCustomer(payload);
      toast.success(`เพิ่มลูกค้า "${trimmedName}" เรียบร้อย`);
      onCustomerSelected?.(created, true);
    } catch (err) {
      console.error('[BillingV2] Quick add customer error:', err);
      toast.error(`เพิ่มลูกค้าไม่สำเร็จ: ${err.message || 'กรุณาลองใหม่'}`);
    } finally {
      setIsSaving(false);
    }
  };

  return {
    rawText,
    formExpanded,
    setFormExpanded,
    isSaving,
    accountName,
    setAccountName,
    phone,
    setPhone,
    role,
    setRole,
    addressLine,
    setAddressLine,
    matchRows,
    handlePasteChange,
    handleSelectExisting,
    handleSaveNewCustomer
  };
}
