import React, { useState } from 'react';
import { ChevronDown, ChevronUp, UserPlus, CheckCircle2, Phone, MapPin, Store } from 'lucide-react';
import { getCustomerDisplayName } from 'dh-shared/src/utils/customerUtils';
import CustomerDetectedSheet from './CustomerDetectedSheet';
import NewCustomerPreviewSheet from './NewCustomerPreviewSheet';

const normalizeDigits = (val) => String(val || '').replace(/\D/g, '');

const getAddressPreview = (cust) => {
    if (!cust) return '';
    if (typeof cust.address === 'string' && cust.address.trim()) return cust.address.trim();
    if (cust.address && typeof cust.address === 'object') {
        const parts = [
            cust.address.fullAddress || cust.address.addressLine,
            cust.address.subDistrict,
            cust.address.district,
            cust.address.province,
            cust.address.postalCode || cust.address.zipCode
        ].filter(Boolean);
        if (parts.length > 0) return parts.join(' ');
    }
    return cust.legacyAddress || cust.rawAddress || '';
};

const classifyMatchBadge = (matchObj, parsedData) => {
    const candidate = matchObj?.candidate;
    const parsedPhone = normalizeDigits(parsedData?.phone || parsedData?.phoneNumber || '');
    const candPhone = normalizeDigits(candidate?.phone || candidate?.phoneNumber || '');
    const candPhones = Array.isArray(candidate?.phones) ? candidate.phones.map(normalizeDigits) : [];
    const isPhoneMatch = Boolean(parsedPhone && parsedPhone.length >= 9 && (candPhone === parsedPhone || candPhones.includes(parsedPhone)));

    if (isPhoneMatch) {
        return {
            type: 'phone',
            label: 'เบอร์เหมือน 100%',
            badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-300',
            borderClass: 'border-emerald-400 bg-emerald-50/40'
        };
    }
    return {
        type: 'name',
        label: 'ชื่อร้านเหมือน',
        badgeClass: 'bg-blue-100 text-blue-800 border-blue-300',
        borderClass: 'border-blue-300 bg-blue-50/30'
    };
};

export default function CustomerComparisonCards({
    matchedCustomers = [],
    parsedData,
    handleFieldChange,
    selectedRole,
    setSelectedRole,
    dynamicRoles,
    isTaxRequested,
    setIsTaxRequested,
    stagedLineId,
    setStagedLineId,
    isEditingLine,
    setIsEditingLine,
    autoFillMissing,
    setAutoFillMissing,
    isSaving,
    onSelectCandidate,
    onCreateNewCustomer
}) {
    const [expandedKey, setExpandedKey] = useState(null);

    const parsedPhone = parsedData?.formattedPhone || parsedData?.phone || parsedData?.phoneNumber || '';
    const parsedName = parsedData?.storeName || parsedData?.accountName || parsedData?.contactName || '';
    const parsedAddress = [
        parsedData?.addressLine,
        parsedData?.subDistrict,
        parsedData?.district,
        parsedData?.province,
        parsedData?.postalCode || parsedData?.zipCode
    ].filter(Boolean).join(' ') || parsedData?.rawAddress || '';

    const classifiedMatches = matchedCustomers.map(m => ({
        match: m,
        key: m?.candidate?.uid || m?.candidate?.id || Math.random().toString(),
        badge: classifyMatchBadge(m, parsedData)
    }));

    const phoneMatches = classifiedMatches.filter(item => item.badge.type === 'phone');
    const nameMatches = classifiedMatches.filter(item => item.badge.type !== 'phone');

    const renderNewCard = () => {
        const isExpanded = expandedKey === 'NEW_CARD';
        return (
            <div key="NEW_CARD" className="border-2 border-amber-400 bg-amber-50/40 rounded-[0.1rem] overflow-hidden transition-all shadow-2xs">
                <div
                    onClick={() => setExpandedKey(isExpanded ? null : 'NEW_CARD')}
                    className="p-3 flex items-center justify-between gap-2 cursor-pointer hover:bg-amber-100/40 transition-colors"
                >
                    <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="px-1.5 py-0.5 text-[10px] font-black rounded-[0.1rem] bg-amber-400 text-slate-950 border border-amber-500/60 shrink-0">
                                ใหม่ · ยังไม่ได้สร้าง
                            </span>
                            <span className="text-xs font-black text-slate-900 truncate">
                                {parsedName || '(ยังไม่มีชื่อ — คลิกการ์ดเพื่อกรอก)'}
                            </span>
                        </div>
                        <div className="flex items-center gap-3 text-[11px] text-slate-600 flex-wrap">
                            <span className="inline-flex items-center gap-1 font-mono font-bold text-slate-800">
                                <Phone size={11} className="text-amber-700" /> {parsedPhone || 'ไม่พบเบอร์โทร'}
                            </span>
                            {parsedAddress && (
                                <span className="inline-flex items-center gap-1 truncate max-w-[260px] text-slate-500">
                                    <MapPin size={11} className="shrink-0 text-slate-400" /> {parsedAddress}
                                </span>
                            )}
                        </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                        <button
                            type="button"
                            disabled={isSaving}
                            onClick={(e) => {
                                e.stopPropagation();
                                if (!parsedName.trim()) {
                                    setExpandedKey('NEW_CARD');
                                    return;
                                }
                                onCreateNewCustomer();
                            }}
                            className="px-3 py-1.5 bg-amber-400 hover:bg-amber-500 text-slate-950 font-bold text-xs rounded-md border border-amber-500/80 shadow-2xs flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                            <UserPlus size={13} /> สร้างใหม่
                        </button>
                        <span className="p-1 text-slate-400">
                            {isExpanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                        </span>
                    </div>
                </div>

                {isExpanded && (
                    <div className="p-3 bg-white border-t border-amber-300/80">
                        <NewCustomerPreviewSheet
                            parsedData={parsedData}
                            handleFieldChange={handleFieldChange}
                            selectedRole={selectedRole}
                            setSelectedRole={setSelectedRole}
                            dynamicRoles={dynamicRoles}
                            isTaxRequested={isTaxRequested}
                            setIsTaxRequested={setIsTaxRequested}
                            onSubmitForm={onCreateNewCustomer}
                        />
                    </div>
                )}
            </div>
        );
    };

    const renderExistingCard = ({ match, key, badge }) => {
        const candidate = match.candidate;
        const isExpanded = expandedKey === key;
        const displayName = getCustomerDisplayName(candidate, candidate?.storeName || candidate?.accountName || '-');
        const phone = candidate?.phone || candidate?.phoneNumber || '-';
        const branchText = typeof candidate?.branch === 'string' && candidate.branch.trim() ? candidate.branch.trim() : '';
        const addrPreview = getAddressPreview(candidate);

        return (
            <div key={key} className={`border rounded-[0.1rem] overflow-hidden transition-all shadow-2xs ${badge.borderClass}`}>
                <div
                    onClick={() => setExpandedKey(isExpanded ? null : key)}
                    className="p-3 flex items-center justify-between gap-2 cursor-pointer hover:bg-white/70 transition-colors"
                >
                    <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-center gap-1.5 flex-wrap">
                            <span className={`px-1.5 py-0.5 text-[10px] font-black rounded-[0.1rem] border shrink-0 ${badge.badgeClass}`}>
                                {badge.label}
                            </span>
                            <span className="text-xs font-black text-slate-900 truncate flex items-center gap-1">
                                <Store size={12} className="text-slate-400 shrink-0" />
                                {displayName}
                                {branchText && <span className="text-[10px] font-bold text-indigo-700">({branchText})</span>}
                            </span>
                        </div>
                        <div className="flex items-center gap-3 text-[11px] text-slate-600 flex-wrap">
                            <span className="inline-flex items-center gap-1 font-mono font-bold text-slate-800">
                                <Phone size={11} className="text-emerald-600" /> {phone}
                            </span>
                            {addrPreview && (
                                <span className="inline-flex items-center gap-1 truncate max-w-[260px] text-slate-500">
                                    <MapPin size={11} className="shrink-0 text-slate-400" /> {addrPreview}
                                </span>
                            )}
                        </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                        <button
                            type="button"
                            disabled={isSaving}
                            onClick={(e) => {
                                e.stopPropagation();
                                onSelectCandidate(candidate);
                            }}
                            className={`px-3 py-1.5 font-bold text-xs rounded-md shadow-2xs flex items-center gap-1 cursor-pointer disabled:opacity-50 ${
                                badge.type === 'phone'
                                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                    : 'bg-slate-800 hover:bg-slate-900 text-white'
                            }`}
                        >
                            <CheckCircle2 size={13} /> เลือกใช้
                        </button>
                        <span className="p-1 text-slate-400">
                            {isExpanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                        </span>
                    </div>
                </div>

                {isExpanded && (
                    <div className="p-3 bg-white border-t border-slate-200">
                        <CustomerDetectedSheet
                            matchedCustomer={match}
                            parsedData={parsedData}
                            isTaxRequested={isTaxRequested}
                            setIsTaxRequested={setIsTaxRequested}
                            stagedLineId={stagedLineId}
                            setStagedLineId={setStagedLineId}
                            isEditingLine={isEditingLine}
                            setIsEditingLine={setIsEditingLine}
                            autoFillMissing={autoFillMissing}
                            setAutoFillMissing={setAutoFillMissing}
                        />
                    </div>
                )}
            </div>
        );
    };

    return (
        <div className="space-y-2">
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 px-0.5">
                <span>เปรียบเทียบข้อมูล ({classifiedMatches.length} บัญชีที่คล้ายในระบบ)</span>
                <span className="text-[10px] font-normal text-slate-400">คลิกการ์ดเพื่อกางดูรายละเอียด · คลิกปุ่มเพื่อเลือก</span>
            </div>

            {/* Smart ordering: Phone matches first (prevent duplicate), then New Card, then Name matches (multi-branch comparison) */}
            {phoneMatches.map(renderExistingCard)}
            {renderNewCard()}
            {nameMatches.map(renderExistingCard)}
        </div>
    );
}
