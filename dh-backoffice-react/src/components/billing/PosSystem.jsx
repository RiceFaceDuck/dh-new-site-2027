import { useRef, useEffect, useState } from 'react';
import { X } from 'lucide-react';

import CartPanel from './pos/CartPanel';
import PaymentPanel from './pos/PaymentPanel';
import SettingsPanel from './pos/SettingsPanel';
import ReceiptTemplate from './pos/ReceiptTemplate'; 
import PosHeader from './pos/layout/PosHeader';
import GuideModal from '../common/GuideModal';
import PromoModal from './pos/layout/PromoModal';
import PosFreebieModal from './pos/modals/PosFreebieModal';
import VatInfoModal from './pos/modals/VatInfoModal';
import ShippingInfoModal from './pos/modals/ShippingInfoModal';
import { toast } from 'react-hot-toast';
import usePosState from './pos/hooks/usePosState';
import { usePosActions, sanitizeNum } from './pos/hooks/usePosActions';
import { usePosShortcuts } from './pos/hooks/usePosShortcuts';
import { useCartValidation } from './pos/hooks/useCartValidation';
import { usePromotionLogic } from './pos/hooks/usePromotionLogic';
import { findExactCatalogMatch } from './pos/hooks/usePosCart.js';
import { getCustomerDisplayName } from 'dh-shared/src/utils/customerUtils';
import { convertToThaiBahtText, getRenderableImageUrl, handleImageError } from 'dh-shared';

const noteColorMap = { fuchsia: {}, blue: {}, emerald: {}, rose: {}, amber: {}, slate: {} };

export default function PosSystem({ 
    products = [], customers = [], onSwitchView, initialDraft, resumeTabId, 
    isNewBillRequest, onNewBillHandled, onDraftHandled 
}) {
    const posState = usePosState(products, customers, initialDraft, onDraftHandled);
    const {
        cartTabs: safeCartTabs, setCartTabs,
        activeTabId, setActiveTabId,
        searchQuery, setSearchQuery, showDropdown, setShowDropdown,
        actionBoxItem, setActionBoxItem, isProcessing, setIsProcessing,
        showPreview, setShowPreview, previewSlip, setPreviewSlip,
        isUploadingSlip, setIsUploadingSlip, customerSearchText, setCustomerSearchText,
        showCustDropdown, setShowCustDropdown, activePromotions,
        isPromoModalOpen, setIsPromoModalOpen,
        createNewTab, closeTab, activeTab, updateActiveTab,
        handlePriceModeChange, searchResults, filteredCustomers,
        itemSubTotal, manualDiscount, promoDiscount, totalDiscount,
        shippingFee, otherFeeAmount, vatAmount, netTotal,
        walletUsed, remainingToPay, earnedPoints, pointsBreakdown, changeAmount, eligibleFreebies
    } = posState;

    const searchRef = useRef(null);
    const custSearchRef = useRef(null);
    const submitLockRef = useRef(false);

    const [isPaymentPanelCollapsed, setIsPaymentPanelCollapsed] = useState(false);
    const [isPaymentPanelLocked, setIsPaymentPanelLocked] = useState(true);
    const [isGuideModalOpen, setIsGuideModalOpen] = useState(false);
    const [isVatModalOpen, setIsVatModalOpen] = useState(false);
    const [isShippingModalOpen, setIsShippingModalOpen] = useState(false);
    const [confirmedPrintData, setConfirmedPrintData] = useState(null);
    const [shippingRules, setShippingRules] = useState([]);
    const [defaultShippingFee, setDefaultShippingFee] = useState(60);

    // ⚡ Session & Memory Caching for Shipping Rules (Eliminates redundant Firestore reads on mount)
    useEffect(() => {
        const fetchShippingRules = async () => {
            const SHIPPING_RULES_CACHE_KEY = 'dh_pos_shipping_rules_cache_v1';
            const SHIPPING_RULES_CACHE_TIME_KEY = 'dh_pos_shipping_rules_time_v1';
            const SHIPPING_CONFIG_CACHE_KEY = 'dh_pos_shipping_config_cache_v1';
            const SHIPPING_RULES_CACHE_TTL = 10 * 60 * 1000; // 10 minutes
            const now = Date.now();

            // 1. SessionStorage Check (0 reads on tab re-navigation)
            try {
                const cachedTime = sessionStorage.getItem(SHIPPING_RULES_CACHE_TIME_KEY);
                if (cachedTime && (now - Number(cachedTime)) < SHIPPING_RULES_CACHE_TTL) {
                    const rawRules = sessionStorage.getItem(SHIPPING_RULES_CACHE_KEY);
                    const rawConfig = sessionStorage.getItem(SHIPPING_CONFIG_CACHE_KEY);
                    if (rawRules) {
                        const parsed = JSON.parse(rawRules);
                        if (Array.isArray(parsed)) {
                            setShippingRules(parsed);
                            if (rawConfig) {
                                const parsedConf = JSON.parse(rawConfig);
                                if (parsedConf && parsedConf.defaultShippingFee !== undefined) {
                                    setDefaultShippingFee(Number(parsedConf.defaultShippingFee) || 60);
                                }
                            }
                            return;
                        }
                    }
                }
            } catch (e) {
                console.warn('[PosSystem] SessionStorage read error:', e);
            }

            // 2. Cache Miss: Fetch from Firestore
            try {
                const { shippingService } = await import('../../firebase/shippingService');
                const [rules, conf] = await Promise.all([
                    shippingService.getActiveShippingRules(),
                    shippingService.getShippingConfig()
                ]);
                const validRules = Array.isArray(rules) ? rules : [];
                const loadedDefaultFee = Number(conf?.defaultShippingFee) || 60;

                try {
                    sessionStorage.setItem(SHIPPING_RULES_CACHE_KEY, JSON.stringify(validRules));
                    sessionStorage.setItem(SHIPPING_CONFIG_CACHE_KEY, JSON.stringify(conf || { defaultShippingFee: 60 }));
                    sessionStorage.setItem(SHIPPING_RULES_CACHE_TIME_KEY, String(Date.now()));
                } catch (storageErr) {
                    console.warn('[PosSystem] SessionStorage write error:', storageErr);
                }

                setShippingRules(validRules);
                setDefaultShippingFee(loadedDefaultFee);
            } catch (e) {
                console.error("🔥 Error loading shipping rules in POS:", e);
            }
        };
        fetchShippingRules();
    }, []);

    const lastResumeIdRef = useRef(null);
    useEffect(() => {
        if (resumeTabId && lastResumeIdRef.current !== resumeTabId) {
            const matchedTab = safeCartTabs.find(t => t && (t.id === resumeTabId || t.orderId === resumeTabId || t.docId === resumeTabId));
            if (matchedTab) {
                setActiveTabId(matchedTab.id);
                lastResumeIdRef.current = resumeTabId;
            }
        }
    }, [resumeTabId, safeCartTabs, setActiveTabId]);

    const isNewBillHandledRef = useRef(false);
    useEffect(() => {
        if (isNewBillRequest && !isNewBillHandledRef.current) {
            isNewBillHandledRef.current = true;
            setCartTabs(tabs => {
                const validTabs = Array.isArray(tabs) ? tabs.filter(t => t && typeof t === 'object' && t.id) : [];
                const emptyIdx = validTabs.findIndex(tab => 
                    (!tab.items || tab.items.length === 0) && 
                    !tab.customer && !tab.walkInName && !tab.docId && 
                    (!tab.orderId || String(tab.orderId).startsWith('DH-TEMP-'))
                );
                if (emptyIdx !== -1) {
                    setActiveTabId(validTabs[emptyIdx].id);
                    return validTabs;
                }
                const newTab = createNewTab();
                setActiveTabId(newTab.id);
                return [...validTabs, newTab];
            });
            if (typeof onNewBillHandled === 'function') {
                onNewBillHandled();
            }
        } else if (!isNewBillRequest) {
            isNewBillHandledRef.current = false;
        }
    }, [isNewBillRequest, setActiveTabId, setCartTabs, createNewTab, onNewBillHandled]);

    const activeProducts = ((posState.products && posState.products.length > 0) ? posState.products : products) || [];

    const handleCreateNewTab = () => {
        if (isProcessing) return null;
        const emptyIdx = safeCartTabs.findIndex(t => 
            t &&
            (!t.items || t.items.length === 0) && 
            !t.customer && !t.walkInName && !t.docId && 
            (!t.orderId || String(t.orderId).startsWith('DH-TEMP-'))
        );
        if (emptyIdx !== -1) {
            setActiveTabId(safeCartTabs[emptyIdx].id);
            toast('มีแท็บบิลว่างพร้อมใช้งานอยู่แล้วค่ะ', { id: 'pos-empty-tab', icon: 'ℹ️' });
            return safeCartTabs[emptyIdx];
        } else {
            const newTab = createNewTab();
            if (typeof setCartTabs === 'function') {
                setCartTabs(prev => [...(Array.isArray(prev) ? prev.filter(t => t && typeof t === 'object' && t.id) : []), newTab]);
                setActiveTabId(newTab.id);
            }
            return newTab;
        }
    };

    const actions = usePosActions({
        posState,
        products: activeProducts,
        customers,
        searchRef,
        submitLockRef,
        onSwitchView,
        onOrderConfirmedForPrint: (confirmedSnapshot) => {
            setConfirmedPrintData({
                activeTab: confirmedSnapshot,
                itemSubTotal,
                manualDiscount,
                promoDiscount,
                otherFeeAmount,
                shippingFee,
                vatAmount,
                vatType: confirmedSnapshot?.vatType,
                walletUsed,
                remainingToPay,
                eligibleFreebies
            });
            setShowPreview(true);
        },
        convertToThaiBahtText
    });

    const handleQuickCheckoutShortcut = () => {
        if (isProcessing || showPreview || isPromoModalOpen || posState.isFreebieModalOpen || isGuideModalOpen) return;
        actions.handleCheckout('Confirm');
    };

    const handleFocusCashShortcut = () => {
        if (isProcessing) return;
        if (isPaymentPanelCollapsed) setIsPaymentPanelCollapsed(false);
        if (String(activeTab?.paymentMethod || '').toLowerCase() !== 'cash') {
            updateActiveTab({ paymentMethod: 'Cash' });
        }
        setTimeout(() => {
            const cashInput = document.querySelector('[data-pos-cash-input="true"]');
            if (cashInput) {
                cashInput.focus();
                cashInput.select?.();
            }
        }, 50);
    };

    usePosShortcuts({
        safeCartTabs,
        searchRef,
        custSearchRef,
        activeTabId,
        handleFileUpload: actions.handleFileUpload,
        createNewTab: handleCreateNewTab,
        onQuickCheckout: handleQuickCheckoutShortcut,
        onFocusCashInput: handleFocusCashShortcut
    });

    const handleInteractWithOtherPanels = () => {
        if (!isPaymentPanelLocked && !isPaymentPanelCollapsed) {
            setIsPaymentPanelCollapsed(true);
        }
    };

    const getTabTitle = (tab, index) => {
        if (tab.customer && tab.customer.uid !== 'WALK-IN') {
            return getCustomerDisplayName(tab.customer, `ลูกค้า ${index + 1}`);
        }
        if (tab.walkInName) return tab.walkInName;
        if (tab.orderId) return `บิล ${tab.orderId.slice(-4)}`;
        return `บิล ${index + 1}`;
    };

    useCartValidation(activeTabId, activeTab, activeProducts, updateActiveTab);
    usePromotionLogic(itemSubTotal, activePromotions, activeTab, updateActiveTab, actions.applyPromotionLogic);

    const handleSearchKeyDown = (e) => {
        if (e.key === 'Enter' && searchQuery.trim() !== '') {
            e.preventDefault();
            if (posState.isCacheLoading) {
                toast('กำลังโหลดแคตตาล็อกสินค้า กรุณารอสักครู่...', { icon: '⏳' });
            }
            // 🚀 Immediate synchronous exact match against loaded catalog (eliminates 300ms debounce race condition)
            const exactMatch = findExactCatalogMatch(activeProducts, searchQuery);

            if (exactMatch) {
                actions.addItemToCart(exactMatch);
            } else {
                // ⚠️ Critical Safety: NEVER fall back to searchResults[0] (prevents adding wrong product)
                toast.error('ไม่พบสินค้าตามรหัสบาร์โค้ดหรือ SKU นี้');
            }
        }
        if (e.key === 'Escape') { setShowDropdown(false); setSearchQuery(''); }
    };

    const activePhone = activeTab?.customer ? activeTab.customer.phone : activeTab?.walkInPhone;
    const isPhoneMissing = (!activeTab?.hidePhone) && (!activePhone || activePhone.trim() === '');
    const hasOutOfStock = activeTab?.items.some(item => sanitizeNum(item.stock) < sanitizeNum(item.qty));

    return (
        <div className="flex flex-col h-full bg-(--dh-bg-base) font-sans relative text-(--dh-text-main) transition-colors duration-300">
            <PosHeader 
                onSwitchView={onSwitchView} 
                isProcessing={isProcessing} 
                setIsGuideModalOpen={setIsGuideModalOpen} 
                safeCartTabs={safeCartTabs} 
                activeTabId={activeTabId} 
                setActiveTabId={setActiveTabId} 
                getTabTitle={getTabTitle} 
                createNewTab={handleCreateNewTab} 
                setCartTabs={setCartTabs} 
                closeTab={closeTab}
            />

            <div className="flex flex-col lg:flex-row flex-1 overflow-y-auto lg:overflow-hidden bg-(--dh-bg-base) p-2 gap-2">
                <div className="w-full flex-1 flex flex-col h-full min-h-[520px] lg:min-h-0 bg-(--dh-bg-surface) rounded-[0.1rem] border border-gray-200 z-10 relative overflow-hidden shadow-[0_8px_30px_rgb(0,0,0,0.12)]">
                    <div className="flex-1 flex flex-col overflow-hidden" onFocusCapture={handleInteractWithOtherPanels} onClickCapture={handleInteractWithOtherPanels}>
                        <CartPanel searchRef={searchRef} searchQuery={searchQuery} setSearchQuery={setSearchQuery} showDropdown={showDropdown} setShowDropdown={setShowDropdown} handleSearchKeyDown={handleSearchKeyDown} clearCart={actions.clearCart} activeTab={activeTab} searchResults={searchResults} addItemToCart={actions.addItemToCart} actionBoxItem={actionBoxItem} setActionBoxItem={setActionBoxItem} updateItemAction={actions.updateItemAction} removeItem={actions.removeItem} eligibleFreebies={eligibleFreebies} noteColorMap={noteColorMap} isProcessing={isProcessing} isCacheLoading={posState.isCacheLoading} />
                    </div>
                    <PaymentPanel itemSubTotal={itemSubTotal} manualDiscount={manualDiscount} promoDiscount={promoDiscount} otherFeeAmount={otherFeeAmount} shippingFee={shippingFee} vatOnShipping={activeTab?.vatOnShipping} vatAmount={vatAmount} vatType={activeTab?.vatType} walletUsed={walletUsed} remainingToPay={remainingToPay} earnedPoints={earnedPoints} pointsBreakdown={pointsBreakdown} activeTab={activeTab} updateActiveTab={updateActiveTab} changeAmount={changeAmount} handleFileUpload={actions.handleFileUpload} setPreviewSlip={setPreviewSlip} handleCheckout={actions.handleCheckout} isProcessing={isProcessing} hasOutOfStock={hasOutOfStock} setShowPreview={setShowPreview} convertToThaiBahtText={convertToThaiBahtText} isUploadingSlip={isUploadingSlip} isCollapsed={isPaymentPanelCollapsed} setIsCollapsed={setIsPaymentPanelCollapsed} isLocked={isPaymentPanelLocked} setIsLocked={setIsPaymentPanelLocked} onOpenVatModal={() => setIsVatModalOpen(true)} onOpenShippingModal={() => setIsShippingModalOpen(true)} />
                </div>
                <div className="w-full lg:w-[340px] xl:w-[380px] shrink-0 bg-(--dh-bg-surface) rounded-[0.1rem] border border-gray-200 h-auto lg:h-full overflow-hidden shadow-[0_8px_30px_rgb(0,0,0,0.12)]" onFocusCapture={handleInteractWithOtherPanels} onClickCapture={handleInteractWithOtherPanels}>
                    <SettingsPanel activeTab={activeTab} updateActiveTab={updateActiveTab} handlePriceModeChange={handlePriceModeChange} custSearchRef={custSearchRef} customerSearchText={customerSearchText} setCustomerSearchText={setCustomerSearchText} showCustDropdown={showCustDropdown} setShowCustDropdown={setShowCustDropdown} filteredCustomers={filteredCustomers} allCustomers={customers} handleSelectCustomer={actions.handleSelectCustomer} netTotal={netTotal} setIsPromoModalOpen={setIsPromoModalOpen} setIsFreebieModalOpen={posState.setIsFreebieModalOpen} handleRemovePromotion={actions.handleRemovePromotion} handleRemoveFreebie={actions.handleRemoveFreebie} isProcessing={isProcessing} eligibleFreebies={eligibleFreebies} shippingRules={shippingRules} defaultShippingFee={defaultShippingFee} />
                </div>
            </div>

            {isPromoModalOpen && (
                <PromoModal 
                    setIsPromoModalOpen={setIsPromoModalOpen} 
                    activePromotions={activePromotions} 
                    itemSubTotal={itemSubTotal} 
                    activeTab={activeTab} 
                    actions={actions} 
                />
            )}

            {posState.isFreebieModalOpen && (
                <PosFreebieModal 
                    isOpen={posState.isFreebieModalOpen} 
                    onClose={() => posState.setIsFreebieModalOpen(false)}
                    setIsFreebieModalOpen={posState.setIsFreebieModalOpen} 
                    activeFreebies={posState.activeFreebies} 
                    eligibleFreebies={eligibleFreebies} 
                    itemSubTotal={itemSubTotal} 
                    activeTab={activeTab} 
                    updateActiveTab={updateActiveTab} 
                />
            )}

            {previewSlip && (
                <div className="fixed inset-0 z-100 bg-black/80 flex items-center justify-center p-4 animate-in fade-in backdrop-blur-xs" onClick={() => setPreviewSlip(null)}>
                    <div className="relative max-w-2xl" onClick={(e) => e.stopPropagation()}>
                        <button onClick={() => setPreviewSlip(null)} className="absolute -top-12 right-0 text-white opacity-70 hover:opacity-100 dh-active-press bg-black/50 p-2 rounded-full cursor-pointer"><X size={24}/></button>
                        <img 
                            src={getRenderableImageUrl(previewSlip)} 
                            alt="Slip" 
                            referrerPolicy="no-referrer"
                            onError={(e) => handleImageError(e, previewSlip)}
                            className="max-w-full max-h-[85vh] object-contain rounded-xl shadow-2xl" 
                            loading="lazy" 
                        />
                    </div>
                </div>
            )}

            {showPreview && (
                <ReceiptTemplate
                    activeTab={confirmedPrintData?.activeTab || activeTab}
                    updateActiveTab={confirmedPrintData ? (() => {}) : updateActiveTab}
                    onClose={() => {
                        const wasConfirmed = Boolean(confirmedPrintData);
                        setShowPreview(false);
                        setConfirmedPrintData(null);
                        if (wasConfirmed && typeof onSwitchView === 'function') {
                            onSwitchView();
                        }
                    }}
                    convertToThaiBahtText={convertToThaiBahtText}
                    itemSubTotal={confirmedPrintData ? confirmedPrintData.itemSubTotal : itemSubTotal}
                    manualDiscount={confirmedPrintData ? confirmedPrintData.manualDiscount : manualDiscount}
                    promoDiscount={confirmedPrintData ? confirmedPrintData.promoDiscount : promoDiscount}
                    otherFeeAmount={confirmedPrintData ? confirmedPrintData.otherFeeAmount : otherFeeAmount}
                    shippingFee={confirmedPrintData ? confirmedPrintData.shippingFee : shippingFee}
                    vatAmount={confirmedPrintData ? confirmedPrintData.vatAmount : vatAmount}
                    vatType={confirmedPrintData ? confirmedPrintData.vatType : activeTab?.vatType}
                    walletUsed={confirmedPrintData ? confirmedPrintData.walletUsed : walletUsed}
                    remainingToPay={confirmedPrintData ? confirmedPrintData.remainingToPay : remainingToPay}
                    eligibleFreebies={confirmedPrintData ? confirmedPrintData.eligibleFreebies : eligibleFreebies}
                />
            )}

            {isGuideModalOpen && (
                <GuideModal 
                    isOpen={isGuideModalOpen} 
                    onClose={() => setIsGuideModalOpen(false)} 
                    title="คู่มือการใช้งาน: เปิดบิลการขาย"
                    config={{
                        description: "ระบบเปิดบิลการขาย (POS) รองรับการสร้างหลายบิลพร้อมกัน (Multi-tabs) การตัดสต็อกและจัดการส่วนลด/ภาษี",
                        howTo: [
                            "<strong>โซนตะกร้าสินค้า (ซ้ายบน):</strong> กด <code>F3</code> เพื่อพิมพ์ค้นหาสินค้า หรือใช้เครื่องยิงบาร์โค้ดสแกนได้ทันที สามารถคลิกที่ชื่อสินค้าเพื่อแก้ไขจำนวนหรือส่วนลดรายชิ้น",
                            "<strong>โซนตั้งค่าบิล (ขวามือ):</strong> ค้นหาลูกค้าด้วยชื่อหรือเบอร์โทร เลือกระดับราคา (ร้านช่าง/ปลีก) รูปแบบภาษี และเพิ่มค่าจัดส่งหรือส่วนลดท้ายบิล",
                            "<strong>โซนชำระเงิน (ด้านล่าง):</strong> ระบุยอดเงินสด แนบสลิปโอนเงิน (กด <code>Ctrl+V</code> เพื่อวางรูปสลิป) แผงชำระจะยุบอัตโนมัติ กดปุ่ม <code>ล็อค</code> (ไอคอนกุญแจ) เพื่อเปิดค้างไว้"
                        ],
                        tips: [
                            "สามารถใช้ <code>Ctrl + Enter</code> เพื่อยืนยันการรับชำระเงิน (Paid) อย่างรวดเร็ว",
                            "หากต้องการเพิ่มบิลร่างใหม่ กดไอคอน <code>+</code> หรือใช้ <code>Alt + N</code>",
                            "การใช้เมาส์คลิกปุ่มจ่ายพอดี (Exact) ช่วยให้รับเงินได้รวดเร็วขึ้นในกรณีที่ลูกค้าจ่ายเงินพอดี"
                        ],
                        expectedResults: "เมื่อกด <strong>ยืนยันชำระเงิน</strong> ระบบจะตัดสต็อกสินค้าทันทีและสร้างบิลหมายเลข (DH-xxxx) พร้อมบันทึกยอดขายและประวัติให้ลูกค้า"
                    }}
                />
            )}

            <VatInfoModal 
                isOpen={isVatModalOpen} 
                onClose={() => setIsVatModalOpen(false)} 
            />

            <ShippingInfoModal 
                isOpen={isShippingModalOpen} 
                onClose={() => setIsShippingModalOpen(false)} 
            />
        </div>
    );
}
