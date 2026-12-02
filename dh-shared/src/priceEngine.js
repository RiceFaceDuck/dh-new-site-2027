/**
 * Price Engine
 * Centralized business logic for calculating Net Total, Discounts, and Promotions.
 */
import { calculateDetailedVat } from './taxEngine.js';

const safeNum = (val, defaultVal = 0) => {
    const parsed = Number(val);
    return isNaN(parsed) ? defaultVal : parsed;
};

export const calculateItemTotal = (item) => {
    if (!item || typeof item !== 'object') return 0;
    if (item.isFreebie) return 0;
    const rawPrice = item.price ?? item.priceAtPurchase ?? item.retailPrice ?? item.Price ?? 0;
    const price = Math.max(0, safeNum(rawPrice));
    const discount = Math.max(0, safeNum(item.discount || 0));
    const effectiveUnitPrice = Math.max(0, price - discount);
    const qty = Math.max(0, safeNum(item.qty ?? item.quantity, 1));
    return effectiveUnitPrice * qty;
};

export const calculateSubtotal = (items) => {
    if (!items || !Array.isArray(items)) return 0;
    return items.reduce((sum, item) => sum + calculateItemTotal(item), 0);
};

/**
 * Calculates promotion discount based on promotion rules and applicable items.
 * Note: A real strict system should fetch the promotion from DB. 
 * This engine handles the calculation pure-logic.
 */
export const calculatePromotionDiscount = (subtotal, items, promotion) => {
    if (!promotion) return 0;

    const nonFreebies = Array.isArray(items) ? items.filter((item) => item && !item.isFreebie) : [];
    const hasSkus = Array.isArray(promotion.applicableSkus) && promotion.applicableSkus.length > 0;
    const hasTypes = Array.isArray(promotion.applicableTypes) && promotion.applicableTypes.length > 0;

    let applicableSubtotal = 0;
    let applicableQty = 0;

    if (nonFreebies.length > 0) {
        nonFreebies.forEach((item) => {
            let isMatch = !hasSkus && !hasTypes;
            if (!isMatch) {
                const itemSku = String(item.id || item.sku || '').trim().toUpperCase();
                const itemType = String(item.type || item.category || '').trim().toUpperCase();
                if (hasSkus && promotion.applicableSkus.some((s) => String(s).trim().toUpperCase() === itemSku)) {
                    isMatch = true;
                }
                if (hasTypes && promotion.applicableTypes.some((t) => String(t).trim().toUpperCase() === itemType)) {
                    isMatch = true;
                }
            }
            if (isMatch) {
                applicableSubtotal += calculateItemTotal(item);
                applicableQty += Math.max(0, safeNum(item.qty ?? item.quantity, 1));
            }
        });
    } else if (!hasSkus && !hasTypes) {
        applicableSubtotal = safeNum(subtotal);
    }

    applicableSubtotal = Math.round(applicableSubtotal * 100) / 100;

    if (applicableSubtotal <= 0) return 0;
    if (promotion.minSpend > 0 && applicableSubtotal < promotion.minSpend) {
        return 0; // Does not qualify
    }
    if (promotion.minQty > 0 && applicableQty < promotion.minQty) {
        return 0; // Does not meet minimum quantity
    }

    let discount = 0;
    const promoType = String(promotion.type || '').toUpperCase();
    if (promoType === 'PERCENTAGE') {
        discount = applicableSubtotal * (safeNum(promotion.value) / 100);
        if (promotion.maxDiscount > 0 && discount > promotion.maxDiscount) {
            discount = promotion.maxDiscount;
        }
    } else if (promoType === 'FIXED' || promoType === 'FIXED_AMOUNT') {
        discount = Math.min(safeNum(promotion.value), applicableSubtotal);
    }

    return Math.round(discount * 100) / 100;
};

/**
 * Central Price Calculator
 */
export const calculateNetTotal = ({
    items = [],
    shippingCost = 0,
    otherFeeAmount = 0, // Manual extra fees like packaging
    discountAmount = 0, // Manual overall discount
    walletUsed = 0,     // Wallet deduction
    promotions = [],    // Array of promo objects or single promo
}) => {
    const subtotal = calculateSubtotal(items);
    
    // Promotions
    let totalPromoDiscount = 0;
    const promoList = Array.isArray(promotions) ? promotions : [promotions];
    promoList.forEach(promo => {
        if (promo) {
             totalPromoDiscount += calculatePromotionDiscount(subtotal, items, promo);
        }
    });

    // Ensure total discount doesn't exceed subtotal
    let finalDiscount = safeNum(discountAmount) + safeNum(totalPromoDiscount);
    if (finalDiscount > subtotal) {
        finalDiscount = subtotal;
    }

    let netTotal = subtotal - finalDiscount + safeNum(shippingCost) + safeNum(otherFeeAmount);
    
    // Subtract wallet used from net total (not less than 0)
    const walletDeduction = Math.min(safeNum(walletUsed), netTotal);
    netTotal = netTotal - walletDeduction;
    
    return {
        subtotal: Math.round(subtotal * 100) / 100,
        discountAmount: Math.round(finalDiscount * 100) / 100,
        shippingCost: Math.round(safeNum(shippingCost) * 100) / 100,
        otherFeeAmount: Math.round(safeNum(otherFeeAmount) * 100) / 100,
        walletUsed: Math.round(walletDeduction * 100) / 100,
        netTotal: Math.max(0, Math.round(netTotal * 100) / 100)
    };
};

/**
 * Calculates canonical totals across an order object with complete VAT & discount breakdown.
 */
export const calculateCanonicalTotals = (order) => {
    if (!order || typeof order !== 'object') {
        return {
            itemsSubTotal: 0,
            manualDiscount: 0,
            promoDiscount: 0,
            totalDiscount: 0,
            shippingFee: 0,
            otherFees: 0,
            vatAmount: 0,
            netTotal: 0
        };
    }

    let subTotal = 0;
    let taxableSubTotal = 0;
    const vatType = order.vatType || order.summary?.vatType || 'exempt';
    const isExemptVat = vatType === 'exempt' || vatType === 'none' || vatType === 'ไม่มี VAT';
    const items = order.items || order.cartItems || [];
    if (items.length > 0) {
        items.forEach((item) => {
            if (item.isFreebie) return;
            const price = Math.max(0, Number(item.price ?? item.priceAtPurchase ?? item.pricePerUnit ?? item.unitPrice ?? item.retailPrice ?? 0));
            const itemDiscount = Math.max(0, Number(item.discount || 0));
            const effectiveUnitPrice = Math.max(0, price - itemDiscount);
            const qty = Math.max(0, Number(item.qty ?? item.quantity ?? item.count ?? 1));
            const lineAmt = effectiveUnitPrice * qty;
            subTotal += lineAmt;
            const itemHasTax = (item.taxRate !== undefined && item.taxRate !== null)
                ? Number(item.taxRate) > 0
                : !isExemptVat;
            if (itemHasTax) taxableSubTotal += lineAmt;
        });
    }

    const promoDiscount = Number(order.summary?.promoDiscount ?? order.promoDiscount ?? 0);
    const rawManualDiscount = order.summary?.manualDiscount ?? order.overallDiscount;
    const manualDiscount = (rawManualDiscount !== undefined && rawManualDiscount !== null)
        ? Number(rawManualDiscount)
        : Number(order.discountAmount ?? Math.max(0, Number(order.totals?.discount || 0) - promoDiscount));
    const shippingFee = Number(order.shippingFee || order.shippingCost || order.summary?.shippingFee || order.totals?.shipping || 0);
    const otherFees = Number(order.otherFeeAmount || order.otherFees || order.summary?.otherFeeAmount || 0);
    const vatOnShipping = Boolean(order.vatOnShipping || order.summary?.vatOnShipping);
    const vatRate = Number(order.vatRate || order.summary?.vatRate || 7);

    // 🛡️ Post-Tax/Shipping Adjustment: otherFees is applied after VAT & shipping to avoid distorting taxable base
    const productNet = Math.max(0, subTotal - manualDiscount - promoDiscount);
    const taxableProductNet = subTotal > 0 ? Math.round((productNet * (taxableSubTotal / subTotal)) * 100) / 100 : 0;
    const vatBreakdown = calculateDetailedVat({
        productNet,
        taxableProductNet,
        shippingFee,
        vatType,
        vatOnShipping,
        vatRate
    });

    const calculatedNet = Math.max(0, Math.round((vatBreakdown.netTotal + otherFees) * 100) / 100);
    const storedNet = Number(order.summary?.finalTotal ?? order.finalTotal ?? order.netTotal ?? order.summary?.netTotal ?? order.totals?.netTotal ?? order.totalAmount ?? 0);

    let finalNet = storedNet;
    const hasExplicitDiscount = Boolean(
        manualDiscount > 0 || 
        promoDiscount > 0 || 
        order.appliedPromotions?.length > 0 || 
        order.appliedPromotion || 
        Number(order.discountTotal || 0) > 0 ||
        Number(order.overallDiscount || 0) > 0 ||
        Number(order.discountAmount || 0) > 0
    );

    if (storedNet === 0 && subTotal > 0) {
        finalNet = Math.max(0, Math.round(calculatedNet * 100) / 100);
    } else if (subTotal > 500 && storedNet < subTotal * 0.5 && !hasExplicitDiscount && subTotal > 0) {
        // Fallback only if there is no explicit discount recorded and storedNet looks corrupted
        finalNet = Math.max(0, Math.round(calculatedNet * 100) / 100);
    }

    return {
        itemsSubTotal: Math.round(subTotal * 100) / 100,
        manualDiscount: Math.round(manualDiscount * 100) / 100,
        promoDiscount: Math.round(promoDiscount * 100) / 100,
        totalDiscount: Math.round((manualDiscount + promoDiscount) * 100) / 100,
        shippingFee: Math.round(shippingFee * 100) / 100,
        otherFees: Math.round(otherFees * 100) / 100,
        vatAmount: vatBreakdown.vatAmount,
        vatBreakdown,
        netTotal: Math.round(finalNet * 100) / 100
    };
};

export const calculateOrderCanonicalTotals = calculateCanonicalTotals;

