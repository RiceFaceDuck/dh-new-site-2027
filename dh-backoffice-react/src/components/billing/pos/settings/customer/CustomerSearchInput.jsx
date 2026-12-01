import { Search as SearchIcon, X, RefreshCw, UserPlus, ChevronRight } from 'lucide-react';
import { getCustomerDisplayName } from 'dh-shared/src/utils/customerUtils';

export default function CustomerSearchInput({
    localSearchText,
    handleSearchInput,
    showCustDropdown,
    setShowCustDropdown,
    isSearchFocused,
    setIsSearchFocused,
    isSearchHighlight,
    isProcessing,
    activeTab,
    handleSelectCustomer,
    setLocalSearchText,
    setCustomerSearchText,
    updateActiveTab,
    setShowWalkInPhoneInput,
    filteredCustomers,
    custSearchRef,
    onOpenQuickAddModal
}) {
    return (
        <div className="relative mb-2.5 group" ref={custSearchRef}>
            <SearchIcon 
                className={`absolute left-2.5 top-1/2 -translate-y-1/2 transition-colors z-20 
                ${isSearchHighlight && !isSearchFocused ? 'text-purple-600' : 'text-gray-400 group-focus-within:text-blue-500'}`} 
                size={isSearchHighlight && !isSearchFocused ? 14 : 16}
            />
            <input 
                type="text" placeholder="พิมพ์ชื่อลูกค้า, เบอร์โทร หรืออีเมล..."
                value={localSearchText}
                onChange={handleSearchInput}
                onClick={() => { setShowCustDropdown(true); setIsSearchFocused(true); }}
                onFocus={() => { setShowCustDropdown(true); setIsSearchFocused(true); }}
                onBlur={() => setTimeout(() => setIsSearchFocused(false), 250)}
                disabled={isProcessing}
                className={`w-full transition-all duration-300 outline-hidden relative z-10 font-bold
                    ${isSearchHighlight && !isSearchFocused 
                        ? 'pl-8 pr-14 py-2 text-xs bg-white border-2 border-indigo-600 shadow-md text-slate-900 placeholder-indigo-400 rounded-[0.1rem]' 
                        : 'pl-9 pr-16 py-2 text-xs border border-slate-300 bg-slate-50 hover:bg-white rounded-[0.1rem] focus:border-indigo-600 focus:ring-2 focus:ring-indigo-500/30 placeholder-slate-400 text-slate-900 shadow-xs'
                    }`}
            />
            <div className="absolute right-1 top-1/2 -translate-y-1/2 flex items-center gap-0.5 z-20">
                {(activeTab.customer || activeTab.walkInName || localSearchText) && (
                    <button onClick={() => {
                        if(!isProcessing) {
                            handleSelectCustomer('');
                            setLocalSearchText('');
                            setCustomerSearchText('');
                            updateActiveTab({ walkInName: '', walkInPhone: '', hidePhone: false });
                            setShowWalkInPhoneInput(false);
                        }
                    }} disabled={isProcessing} className="p-1 rounded-[0.1rem] transition-all text-gray-400 hover:text-red-500 hover:bg-red-50">
                        <X size={12}/>
                    </button>
                )}
                <button onClick={() => {
                    sessionStorage.removeItem('dh_cache_customers');
                    alert('ล้างแคชลูกค้าสำเร็จ!\nกรุณากด F5 หรือรีเฟรช 1 ครั้งเพื่อโหลดรายชื่อใหม่');
                }} className="p-1 rounded-[0.1rem] transition-all text-gray-400 hover:text-blue-500 hover:bg-blue-50">
                    <RefreshCw size={12}/>
                </button>
            </div>
            
            {showCustDropdown && !isProcessing && (
                <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-200 shadow-2xl z-50 max-h-60 overflow-y-auto rounded-[0.1rem] custom-scrollbar">
                    {filteredCustomers.length === 0 ? (
                        <div className="p-1 space-y-1">
                            {/* Option 1: Yellow Smart Quick Paste DB Add Button */}
                            {onOpenQuickAddModal && (
                                <div 
                                    onMouseDown={(e) => e.preventDefault()} 
                                    onClick={() => { 
                                        setShowCustDropdown(false);
                                        onOpenQuickAddModal(localSearchText);
                                    }} 
                                    className="p-2 bg-yellow-400 hover:bg-yellow-500 cursor-pointer rounded-[0.1rem] text-slate-900 font-bold flex items-center gap-2 transition-all shadow-sm group border border-yellow-500/40"
                                >
                                    <div className="p-1.5 bg-slate-900 text-yellow-400 rounded-[0.1rem] shadow-xs group-hover:scale-110 transition-transform"><UserPlus size={14}/></div> 
                                    <div className="flex flex-col">
                                        <span className="text-slate-900 font-black text-[11px] flex items-center gap-1">
                                            + เพิ่มเป็นลูกค้าใหม่ลง DB (Smart Quick Paste)
                                        </span>
                                        <span className="text-slate-800 text-[10px] truncate">จัดสรรข้อมูลอัตโนมัติจากข้อความเดี่ยว</span>
                                    </div>
                                    <ChevronRight size={16} className="ml-auto text-slate-900 group-hover:translate-x-1 transition-transform"/>
                                </div>
                            )}

                            {/* Option 2: Walk-in temporary option */}
                            <div 
                                onMouseDown={(e) => e.preventDefault()} 
                                onClick={() => { 
                                    updateActiveTab({ walkInName: localSearchText, customer: null, walletUsed: 0, hidePhone: false, walkInPhone: '' }); 
                                    setCustomerSearchText(''); 
                                    setShowWalkInPhoneInput(false);
                                    setShowCustDropdown(false); 
                                }} 
                                className="p-2 hover:bg-blue-50 cursor-pointer rounded-[0.1rem] text-blue-600 font-bold flex items-center gap-2 transition-colors group"
                            >
                                <div className="p-1.5 bg-blue-100 rounded-[0.1rem] shadow-xs group-hover:scale-110 transition-transform"><UserPlus size={14}/></div> 
                                <div className="flex flex-col">
                                    <span className="text-gray-800 text-[10px]">ตกลงใช้ชื่อ Walk-in (ชั่วคราว)</span>
                                    <span className="text-blue-600 text-xs truncate">"{localSearchText}"</span>
                                </div>
                                <ChevronRight size={16} className="ml-auto text-blue-400 group-hover:translate-x-1 transition-transform"/>
                            </div>
                        </div>
                    ) : (
                        <>
                            {onOpenQuickAddModal && localSearchText.trim().length >= 3 && (
                                <div 
                                    onMouseDown={(e) => e.preventDefault()} 
                                    onClick={() => { 
                                        setShowCustDropdown(false);
                                        onOpenQuickAddModal(localSearchText);
                                    }} 
                                    className="px-2.5 py-1.5 bg-amber-100 hover:bg-amber-200 cursor-pointer text-amber-950 font-bold flex items-center gap-2 border-b border-amber-300 transition-colors"
                                >
                                    <UserPlus size={13} className="shrink-0 text-amber-800" />
                                    <span className="text-[11px] font-black truncate">+ เทียบ / เพิ่มลูกค้าหรือสาขาใหม่ (Smart Quick Paste)</span>
                                    <ChevronRight size={14} className="ml-auto shrink-0 text-amber-800" />
                                </div>
                            )}
                            <div className="px-3 py-1 bg-gray-50 text-[9px] font-black text-gray-500 tracking-widest border-b border-gray-200 uppercase">รายชื่อลูกค้าในระบบ ({filteredCustomers.length})</div>
                            {filteredCustomers.map(c => {
                                // แก้ไขบั๊กการดึงข้อมูลชื่อและเบอร์โทร ให้ตรวจสอบฟิลด์อื่นเผื่อไว้
                                const displayName = getCustomerDisplayName(c, '-');
                                const displayPhone = c.phone || c.phoneNumber || '';
                                const branchText = typeof c.branch === 'string' && c.branch.trim() ? c.branch.trim() : '';
                                const shortAddr = typeof c.address === 'string'
                                    ? c.address
                                    : (c.address?.fullAddress || c.address?.addressLine || c.legacyAddress || '');
                                return (
                                <div key={c.uid || c.id} onClick={() => { handleSelectCustomer(c.uid || c.id); setShowCustDropdown(false); }} className="p-2 hover:bg-gray-50 cursor-pointer border-b border-gray-100 last:border-0 transition-colors flex justify-between items-center gap-2">
                                    <div className="min-w-0 flex-1">
                                        <p className="font-bold text-xs text-(--dh-text-main) truncate">
                                            {displayName}
                                            {branchText && <span className="ml-1 text-[10px] font-semibold text-indigo-600">({branchText})</span>}
                                        </p>
                                        {shortAddr && <p className="text-[10px] text-slate-400 truncate">{shortAddr}</p>}
                                        {c.email && <p className="text-[9px] text-gray-400 truncate max-w-[180px]">{c.email}</p>}
                                    </div>
                                    {displayPhone && <p className="text-[10px] font-mono text-(--dh-text-muted) shrink-0">{displayPhone}</p>}
                                </div>
                                )
                            })}
                        </>
                    )}
                </div>
            )}
        </div>
    );
}
