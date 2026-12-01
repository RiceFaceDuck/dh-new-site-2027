import { useState } from 'react';
import { Landmark, Banknote, ScanLine, AlertCircle, UploadCloud, Trash2, Plus, Check, X } from 'lucide-react';
import { getRenderableImageUrl, handleImageError } from 'dh-shared';

const CUSTOM_BANKS_KEY = 'dh_custom_bank_accounts_v1';
const DEFAULT_BANKS = [
    { value: 'UNPAID', label: 'ยังไม่โอน (default)' },
    { value: 'CREDIT_UNPAID', label: 'ลูกค้าเครดิต ยังไม่โอน' },
    { value: 'BAY', label: 'เข้าบัญชี: กรุงศรี' },
    { value: 'KBANK', label: 'เข้าบัญชี: กสิกรไทย' },
    { value: 'SCB', label: 'เข้าบัญชี: ไทยพาณิชย์' },
    { value: 'BBL', label: 'เข้าบัญชี: กรุงเทพ' },
    { value: 'KTB', label: 'เข้าบัญชี: กรุงไทย' }
];

const loadCustomBanks = () => {
    try {
        const raw = localStorage.getItem(CUSTOM_BANKS_KEY);
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
};

export default function PaymentMethods({
    activeTab, updateActiveTab,
    localCash, setLocalCash,
    localTxRef, setLocalTxRef,
    localTxDate, setLocalTxDate,
    localTxNote, setLocalTxNote,
    isCashShort, displayChange, remainingToPay, currentCashFloat, handleQuickCash,
    isScanning, ocrStatus, setOcrStatus, handleFileWithOCR,
    setPreviewSlip, isUploadingSlip
}) {
    const inputClass = "w-full bg-white border border-slate-300 rounded-md px-3 text-xs font-semibold text-slate-800 outline-hidden focus:border-[#2A305A] focus:ring-2 focus:ring-[#2A305A]/10 transition-all shadow-2xs";
    const [customBanks, setCustomBanks] = useState(loadCustomBanks);
    const [isAddingBank, setIsAddingBank] = useState(false);
    const [newBankName, setNewBankName] = useState('');

    const allBanks = [
        ...DEFAULT_BANKS,
        ...customBanks.map(b => ({ value: b, label: `เข้าบัญชี: ${b}` }))
    ];
    const currentBankVal = activeTab.bankAccount || 'UNPAID';
    const hasCurrentInList = allBanks.some(b => b.value === currentBankVal);
    const displayBanks = hasCurrentInList
        ? allBanks
        : [...allBanks, { value: currentBankVal, label: `เข้าบัญชี: ${currentBankVal}` }];

    const handleAddCustomBank = () => {
        const trimmed = newBankName.trim();
        if (!trimmed) return;
        const exists = allBanks.some(b => b.value.toLowerCase() === trimmed.toLowerCase() || b.label.toLowerCase() === trimmed.toLowerCase());
        if (!exists) {
            const next = [...customBanks, trimmed];
            setCustomBanks(next);
            try { localStorage.setItem(CUSTOM_BANKS_KEY, JSON.stringify(next)); } catch { /* ignore */ }
        }
        updateActiveTab({ bankAccount: trimmed });
        setNewBankName('');
        setIsAddingBank(false);
    };

    return (
        <div className="mb-4 flex-1">
            {/* แท็บเลือกวิธีจ่าย */}
            <div className="flex gap-1.5 mb-4 bg-slate-100 p-1.5 rounded-lg border border-slate-200 shadow-2xs">
                <button 
                    type="button"
                    onClick={() => updateActiveTab({ paymentMethod: 'Transfer' })} 
                    className={`flex-1 py-2 text-xs font-extrabold rounded-md transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                        String(activeTab.paymentMethod || '').toLowerCase() === 'transfer' 
                            ? 'bg-[#2A305A] text-white shadow-xs border border-[#1A1F3D] scale-[1.01]' 
                            : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                    }`}
                >
                    <Landmark size={14}/> โอนเงิน / สถานะบิล
                </button>
                <button 
                    type="button"
                    onClick={() => updateActiveTab({ paymentMethod: 'Cash' })} 
                    className={`flex-1 py-2 text-xs font-extrabold rounded-md transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                        String(activeTab.paymentMethod || '').toLowerCase() === 'cash' 
                            ? 'bg-[#2A305A] text-white shadow-xs border border-[#1A1F3D] scale-[1.01]' 
                            : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                    }`}
                >
                    <Banknote size={14}/> เงินสด
                </button>
            </div>
            
            <div className="flex flex-col min-h-[140px] justify-center">
                {/* โหมดเงินสด */}
                {String(activeTab.paymentMethod || '').toLowerCase() === 'cash' && (
                    <div className="flex flex-col gap-3 animate-in fade-in duration-200">
                        <div className={`w-full flex items-center gap-3 p-3 rounded-xs border bg-gray-50 transition-colors ${isCashShort ? 'border-red-300' : 'border-gray-200'}`}>
                            <span className={`text-sm font-semibold whitespace-nowrap ${isCashShort ? 'text-red-600' : 'text-gray-600'}`}>รับเงินสด:</span>
                            <div className="relative flex-1">
                                <span className="absolute left-3 top-1/2 -translate-y-1/2 font-bold text-gray-400">฿</span>
                                <input 
                                    type="number" data-pos-cash-input="true" placeholder={`ยอด ${(remainingToPay || 0).toLocaleString()}`} 
                                    value={localCash} onFocus={(e) => e.target.select()} 
                                    onChange={(e) => setLocalCash(e.target.value)} 
                                    onBlur={() => updateActiveTab({ cashReceived: localCash })}
                                    onKeyDown={(e) => { if (e.key === 'Enter') updateActiveTab({ cashReceived: localCash }); }}
                                    className={`w-full h-10 bg-white border rounded-xs pl-8 pr-3 text-right font-bold text-base outline-hidden transition-all ${isCashShort ? 'border-red-400 focus:border-red-500 text-red-600' : 'border-gray-300 focus:border-blue-500 text-gray-800'}`}
                                />
                            </div>
                            {isCashShort ? (
                                <span className="text-xs text-red-600 font-bold bg-red-50 px-2.5 h-10 flex items-center gap-1 rounded-xs border border-red-200 shrink-0"><AlertCircle size={14}/> ขาด ฿{(remainingToPay - currentCashFloat).toLocaleString()}</span>
                            ) : displayChange >= 0 && currentCashFloat > 0 ? (
                                <span className="text-xs text-blue-700 font-bold bg-blue-50 px-2.5 h-10 flex items-center rounded-xs border border-blue-200 shrink-0">ทอน ฿{displayChange.toLocaleString()}</span>
                            ) : null}
                        </div>
                        <div className="flex gap-2">
                            <button onClick={() => handleQuickCash('exact')} className="flex-1 py-2 bg-white hover:bg-gray-50 text-gray-700 text-xs font-semibold rounded-xs border border-gray-300 transition-colors">พอดี</button>
                            <button onClick={() => handleQuickCash(100)} className="flex-1 py-2 bg-gray-50 hover:bg-gray-100 text-gray-700 text-xs font-semibold rounded-xs border border-gray-200 transition-colors">+ 100</button>
                            <button onClick={() => handleQuickCash(500)} className="flex-1 py-2 bg-gray-50 hover:bg-gray-100 text-gray-700 text-xs font-semibold rounded-xs border border-gray-200 transition-colors">+ 500</button>
                            <button onClick={() => handleQuickCash(1000)} className="flex-1 py-2 bg-gray-50 hover:bg-gray-100 text-gray-700 text-xs font-semibold rounded-xs border border-gray-200 transition-colors">+ 1K</button>
                        </div>
                    </div>
                )}

                {/* โหมดโอนเงิน */}
                {String(activeTab.paymentMethod || '').toLowerCase() === 'transfer' && (
                    <div className="flex justify-between items-stretch animate-in fade-in duration-200 h-full gap-3">
                        <div className="flex-1 flex flex-col gap-2.5">
                            <div className="flex items-center gap-1.5">
                                {isAddingBank ? (
                                    <div className="flex items-center gap-1 flex-1 h-8">
                                        <input
                                            type="text"
                                            autoFocus
                                            placeholder="ชื่อธนาคาร / บัญชีใหม่..."
                                            value={newBankName}
                                            onChange={(e) => setNewBankName(e.target.value)}
                                            onKeyDown={(e) => {
                                                if (e.key === 'Enter') { e.preventDefault(); handleAddCustomBank(); }
                                                if (e.key === 'Escape') { setIsAddingBank(false); setNewBankName(''); }
                                            }}
                                            className={`${inputClass} h-full flex-1`}
                                        />
                                        <button
                                            type="button"
                                            onClick={handleAddCustomBank}
                                            className="h-8 px-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-md text-xs font-bold flex items-center cursor-pointer shrink-0"
                                            title="บันทึกธนาคารใหม่"
                                        >
                                            <Check size={14} />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => { setIsAddingBank(false); setNewBankName(''); }}
                                            className="h-8 px-2 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-md text-xs font-bold flex items-center cursor-pointer shrink-0"
                                            title="ยกเลิก"
                                        >
                                            <X size={14} />
                                        </button>
                                    </div>
                                ) : (
                                    <>
                                        <div className="relative h-8 group flex items-center flex-1">
                                            <select 
                                                value={currentBankVal} 
                                                onChange={(e) => updateActiveTab({ bankAccount: e.target.value })} 
                                                className={`${inputClass} h-full cursor-pointer pl-8 pr-2 text-xs ${
                                                    currentBankVal === 'UNPAID'
                                                        ? 'border-amber-400 bg-amber-50/50 text-amber-900'
                                                        : currentBankVal === 'CREDIT_UNPAID'
                                                            ? 'border-indigo-400 bg-indigo-50/50 text-indigo-900'
                                                            : ''
                                                }`}
                                            >
                                                {displayBanks.map(b => (
                                                    <option key={b.value} value={b.value}>{b.label}</option>
                                                ))}
                                            </select>
                                            <Landmark size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400" />
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setIsAddingBank(true)}
                                            className="h-8 px-2 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 rounded-md text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0 transition-colors"
                                            title="เพิ่มธนาคารใหม่"
                                        >
                                            <Plus size={13} /> เพิ่ม
                                        </button>
                                    </>
                                )}
                            </div>
                            <div className="relative h-8 group">
                                <input type="text" placeholder="หมายเลขธุรกรรม (ถ้ามี)" value={localTxRef} onChange={(e) => setLocalTxRef(e.target.value)} onBlur={() => updateActiveTab({ transactionRef: localTxRef })} onKeyDown={(e) => { if (e.key === 'Enter') updateActiveTab({ transactionRef: localTxRef }); }} className={`${inputClass} h-full ${ocrStatus === 'error' ? 'border-red-300 focus:border-red-500' : ocrStatus === 'success' ? 'border-emerald-400 focus:border-emerald-500' : ''}`} />
                                {isScanning && <ScanLine size={14} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 animate-spin-slow" />}
                            </div>
                            <div className="relative h-8 group">
                                <input type="text" placeholder="วันที่ และ เวลาโอน" value={localTxDate} onChange={(e) => setLocalTxDate(e.target.value)} onBlur={() => updateActiveTab({ transferDateTime: localTxDate })} onKeyDown={(e) => { if (e.key === 'Enter') updateActiveTab({ transferDateTime: localTxDate }); }} className={`${inputClass} h-full ${ocrStatus === 'error' ? 'border-red-300 focus:border-red-500' : ocrStatus === 'success' ? 'border-emerald-400 focus:border-emerald-500' : ''}`} />
                            </div>
                            <input type="text" placeholder="ชื่อผู้โอน / หมายเหตุ" value={localTxNote} onChange={(e) => setLocalTxNote(e.target.value)} onBlur={() => updateActiveTab({ transferNote: localTxNote })} onKeyDown={(e) => { if (e.key === 'Enter') updateActiveTab({ transferNote: localTxNote }); }} className={`${inputClass} h-8 ${ocrStatus === 'success' ? 'border-emerald-400 focus:border-emerald-500' : ''}`} />
                        </div>

                        {/* สลิปอัปโหลด */}
                        {(() => {
                            const rawSlip = activeTab.slipUrl || activeTab.slipImage;
                            const displaySlip = getRenderableImageUrl(rawSlip);
                            return (
                                <div 
                                    className={`w-28 shrink-0 border border-dashed rounded-xs flex flex-col items-center justify-center cursor-pointer relative overflow-hidden group transition-all duration-300 ${rawSlip ? 'border-gray-300 bg-gray-50' : 'border-gray-300 hover:border-gray-400 bg-gray-50/50 hover:bg-gray-50'}`} 
                                    onClick={(e) => { 
                                        if (rawSlip) { e.preventDefault(); setPreviewSlip(displaySlip || rawSlip); } 
                                    }}
                                >
                                    {isUploadingSlip && <div className="absolute inset-0 z-40 flex flex-col items-center justify-center bg-white/90 backdrop-blur-xs"><div className="w-5 h-5 border-2 border-gray-400 border-t-transparent rounded-full animate-spin mb-1"></div><span className="text-[9px] font-medium text-gray-500">UPLOADING...</span></div>}
                                    {!rawSlip && !isUploadingSlip && <input type="file" accept="image/*" className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-30" onChange={handleFileWithOCR} />}
                                    
                                    {rawSlip && (
                                        <>
                                            <img 
                                                src={displaySlip} 
                                                alt="Slip" 
                                                referrerPolicy="no-referrer"
                                                onError={(e) => handleImageError(e, rawSlip)}
                                                className="absolute inset-0 w-full h-full object-contain z-10 p-1" 
                                                loading="lazy" 
                                            />
                                            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/40">
                                                <button onClick={(e) => { e.stopPropagation(); updateActiveTab({slipImage: null, slipUrl: null, slipStoragePath: null, ocrResult: null, slipVerificationStatus: 'idle', transactionRef: '', transferDateTime: '', transferNote: ''}); setOcrStatus('idle'); }} className="p-1.5 bg-red-500 hover:bg-red-600 rounded-xs text-white shadow-xs transition-all scale-90 hover:scale-100" title="ลบสลิป"><Trash2 size={14}/></button>
                                            </div>
                                        </>
                                    )}
                                    {!rawSlip && !isUploadingSlip && (
                                        <div className="flex flex-col items-center gap-1.5 text-center p-2 text-gray-400 group-hover:text-gray-600 transition-colors">
                                            <UploadCloud size={20} strokeWidth={1.5} /> 
                                            <span className="text-[10px] font-medium leading-tight">แนบสลิป<br/><span className="text-[9px] opacity-70">(Ctrl+V)</span></span>
                                        </div>
                                    )}
                                </div>
                            );
                        })()}
                    </div>
                )}
            </div>
        </div>
    );
}
