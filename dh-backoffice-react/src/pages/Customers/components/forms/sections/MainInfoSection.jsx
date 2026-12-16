import { useState, useEffect } from 'react';
import { Building2, Hash, Wand2, CheckCircle2, X, Loader2, AlertCircle, RefreshCw, Crown } from 'lucide-react';
import { settingsService } from '../../../../../firebase/settingsService';
import { isRealWebAccount, hasEmailOnly } from '../../../services/customerMergeAnalyzer';

export default function MainInfoSection({
    formData,
    handleChange,
    isEditMode,
    isValidatingId,
    isSyncing,
    idSuccess,
    idError,
    duplicateIdToSync,
    handleGenerateId,
    setFormData,
    handleSyncAccount
}) {
    const [dynamicRoles, setDynamicRoles] = useState([]);

    useEffect(() => {
        let isMounted = true;
        settingsService.getRoleTierConfig().then(cfg => {
            if (isMounted && cfg?.roles?.length > 0) {
                setDynamicRoles(cfg.roles);
            }
        });
        return () => { isMounted = false; };
    }, []);

    const currentRoleVal = formData.rank || formData.role || 'Customer';
    const isLegacyRole = dynamicRoles.length > 0 && !dynamicRoles.some(r => r.name === currentRoleVal || r.id === currentRoleVal);

    return (
        <div>
            <h3 className="text-sm font-bold text-dh-accent mb-3 flex items-center gap-2 border-b border-dh-border pb-2">
                <Building2 size={16} /> ข้อมูลหลักของร้านค้า
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                        <label className="text-xs font-semibold text-dh-muted flex items-center gap-1">
                            <Hash size={12}/> รหัสลูกค้า (Account ID)
                        </label>
                        {isEditMode && formData.originalAccountId && (() => {
                            const realWeb = isRealWebAccount(formData);
                            const emailOnly = hasEmailOnly(formData);
                            return (
                                <span
                                    className={`px-2 py-0.5 rounded-[6px] text-[10px] font-bold ${
                                        realWeb
                                            ? 'bg-emerald-50 text-emerald-700'
                                            : emailOnly
                                            ? 'bg-amber-50 text-amber-700'
                                            : 'bg-slate-100 text-slate-500'
                                    }`}
                                    title={
                                        realWeb
                                            ? `บัญชีเว็บจริง: ${formData.email}`
                                            : emailOnly
                                            ? `มีเฉพาะอีเมลติดต่อ (${formData.email}) ยังไม่เคยล็อกอินเว็บ`
                                            : 'ยังไม่เชื่อมต่อบัญชีหน้าเว็บ'
                                    }
                                >
                                    {realWeb ? 'เชื่อมเว็บแล้ว' : emailOnly ? 'มีอีเมล (ยังไม่เชื่อมเว็บ)' : 'ยังไม่เชื่อมเว็บ'}
                                </span>
                            );
                        })()}
                    </div>
                    <div className="flex items-center gap-1.5">
                        <div className="relative flex-1">
                            <input 
                                type="text" 
                                placeholder="เช่น GHUE8VJZ" 
                                className={`w-full px-3 py-2 pr-8 rounded-[8px] bg-[#f4f7fb] focus:bg-white focus:outline-2 outline-hidden text-sm text-dh-main uppercase font-mono font-bold transition-all ${
                                    idError ? 'outline-2 outline-rose-400' : 
                                    idSuccess ? 'focus:outline-emerald-500' : 'focus:outline-sky-500'
                                }`}
                                value={formData.customerCode || formData.accountId || ''} 
                                onChange={e => {
                                    const val = e.target.value.toUpperCase();
                                    setFormData(prev => ({ ...prev, customerCode: val, accountId: val }));
                                }}
                            />
                            <div className="absolute right-2.5 top-1/2 -translate-y-1/2">
                                {(isValidatingId || isSyncing) && <Loader2 size={14} className="animate-spin text-slate-400" />}
                                {(!isValidatingId && !isSyncing) && idSuccess && <CheckCircle2 size={14} className="text-emerald-500" />}
                                {(!isValidatingId && !isSyncing) && idError && <AlertCircle size={14} className="text-rose-500" />}
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={handleGenerateId}
                            title="สุ่มรหัสใหม่"
                            className="px-3 py-2 rounded-[8px] bg-[#f4f7fb] hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1 transition-colors shrink-0"
                        >
                            <Wand2 size={12} />
                            <span>สุ่ม</span>
                        </button>
                    </div>
                    {idError && !duplicateIdToSync && <p className="text-[10px] text-rose-500 font-medium">{idError}</p>}
                    
                    {/* ปุ่มโอนย้ายบัญชี (กรณีตรวจพบว่ารหัสซ้ำ) */}
                    {duplicateIdToSync && isEditMode && (
                        <div className="mt-2 p-3 bg-indigo-50 border border-indigo-200 rounded-lg animate-in fade-in slide-in-from-top-2">
                            <p className="text-xs text-indigo-800 font-bold mb-2 flex items-center gap-1">
                                <RefreshCw size={12} className="text-indigo-600" /> พบรหัสนี้ในระบบ (ต้องการโอนย้ายข้อมูลหรือไม่?)
                            </p>
                            <p className="text-[10px] text-indigo-600 mb-3 leading-relaxed">
                                หากลูกค้านำรหัสนี้มาจากหน้าเว็บ คุณสามารถคลิกปุ่มด้านล่างเพื่อโอนย้ายข้อมูลคำสั่งซื้อและเครดิตเดิม ทั้งหมดไปรวมกับบัญชีรหัสใหม่ได้ทันที
                            </p>
                            <button 
                                type="button" 
                                onClick={() => handleSyncAccount(duplicateIdToSync)}
                                disabled={isSyncing}
                                className="w-full py-2.5 bg-indigo-600 text-white font-bold text-xs rounded-md shadow-md hover:bg-indigo-700 flex items-center justify-center gap-1 transition-colors"
                            >
                                {isSyncing ? <Loader2 size={14} className="animate-spin" /> : <><RefreshCw size={14} /> ยืนยันการโอนย้ายและควบรวมบัญชี</>}
                            </button>
                        </div>
                    )}
                    {duplicateIdToSync && !isEditMode && <p className="text-[10px] text-rose-500 font-medium">รหัสนี้ถูกใช้งานแล้ว กรุณาสุ่มใหม่</p>}
                </div>
                <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-dh-muted flex items-center gap-1">
                        ชื่อร้าน / ชื่อบริษัท <span className="text-red-500">*</span>
                    </label>
                    <input 
                        type="text" 
                        placeholder="ระบุชื่อร้านค้า" 
                        required
                        className="w-full px-3 py-2.5 border border-dh-border rounded-lg focus:ring-1 focus:ring-dh-accent focus:border-dh-accent outline-hidden text-sm bg-dh-base focus:bg-dh-surface transition-all text-dh-main font-medium"
                        value={formData.accountName || ''} 
                        onChange={e => handleChange('accountName', e.target.value)}
                    />
                </div>

                <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-dh-muted flex items-center gap-1">
                        เลขประจำตัวผู้เสียภาษี (TAX ID)
                    </label>
                    <input
                        type="text"
                        inputMode="numeric"
                        maxLength={13}
                        placeholder="เช่น 0215555001566 (13 หลัก)"
                        className="w-full px-3 py-2.5 border border-dh-border rounded-lg focus:ring-1 focus:ring-dh-accent focus:border-dh-accent outline-hidden text-sm bg-dh-base focus:bg-dh-surface transition-all text-dh-main font-mono"
                        value={formData.taxId || ''}
                        onChange={e => handleChange('taxId', e.target.value.replace(/\D/g, '').slice(0, 13))}
                    />
                </div>

                <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-dh-muted flex items-center gap-1">
                        สาขา (สำหรับใบกำกับภาษี)
                    </label>
                    <input
                        type="text"
                        placeholder="เช่น สำนักงานใหญ่ หรือ สาขา 00001"
                        className="w-full px-3 py-2.5 border border-dh-border rounded-lg focus:ring-1 focus:ring-dh-accent focus:border-dh-accent outline-hidden text-sm bg-dh-base focus:bg-dh-surface transition-all text-dh-main"
                        value={formData.branch || ''}
                        onChange={e => handleChange('branch', e.target.value)}
                    />
                </div>

                <div className="space-y-1.5 md:col-span-2">
                    <label className="text-xs font-semibold text-dh-muted flex items-center gap-1">
                        <Crown size={12} className="text-indigo-600" /> ระดับสิทธิ์บัญชี (Role / Rank)
                    </label>
                    <select
                        className="w-full px-3 py-2.5 border border-dh-border rounded-lg focus:ring-1 focus:ring-dh-accent focus:border-dh-accent outline-hidden text-sm bg-dh-base focus:bg-dh-surface font-bold text-dh-main"
                        value={currentRoleVal}
                        onChange={e => {
                            const val = e.target.value;
                            handleChange('rank', val);
                            handleChange('role', val);
                        }}
                    >
                        {dynamicRoles.length > 0 ? (
                            <>
                                {dynamicRoles.map(role => (
                                    <option key={role.id} value={role.name || role.id}>
                                        {role.name} ({role.defaultPriceTier === 'wholesale' ? 'ราคาส่ง' : role.defaultPriceTier === 'partner' ? 'ราคาพาร์ทเนอร์' : role.defaultPriceTier === 'enterprise' ? 'ราคาองค์กร' : 'ราคาปลีก'})
                                    </option>
                                ))}
                                {isLegacyRole && (
                                    <option value={currentRoleVal}>{currentRoleVal} (สิทธิ์เดิม)</option>
                                )}
                            </>
                        ) : (
                            <>
                                <option value="Customer">Member / Customer (ลูกค้าทั่วไป)</option>
                                <option value="Wholesale">Wholesale / Mechanic (ช่างซ่อม / ราคาส่ง)</option>
                                <option value="Partner">Partner / VIP (ร้านค้าพันธมิตร)</option>
                                <option value="Enterprise">Enterprise (คู่ค้าองค์กร)</option>
                            </>
                        )}
                    </select>
                </div>
            </div>
        </div>
    );
}
