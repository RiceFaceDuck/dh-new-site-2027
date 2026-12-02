/**
 * Tax Engine
 * Centralized business logic for calculating VAT across DH Ecosystem.
 */

export const VAT_RATE = 0.07;

/**
 * Calculates VAT amounts based on the VAT type and subtotal.
 * 
 * @param {number} amount - The amount to calculate VAT for (usually net total or subtotal)
 * @param {string} vatType - "รวม VAT", "แยก VAT", "ไม่มี VAT"
 * @returns {Object} { vatAmount, amountBeforeVat, finalTotal }
 */
export const calculateVat = (rawAmount, vatType = 'ไม่มี VAT') => {
    const amount = Number(rawAmount);
    const safeAmount = isNaN(amount) ? 0 : amount;

    let vatAmount = 0;
    let amountBeforeVat = safeAmount;
    let finalTotal = safeAmount;

    if (vatType === 'รวม VAT') {
        // e.g. amount = 107, vat = 7, before = 100
        amountBeforeVat = safeAmount / (1 + VAT_RATE);
        vatAmount = safeAmount - amountBeforeVat;
        finalTotal = safeAmount;
    } else if (vatType === 'แยก VAT') {
        // e.g. amount = 100, vat = 7, total = 107
        vatAmount = safeAmount * VAT_RATE;
        amountBeforeVat = safeAmount;
        finalTotal = safeAmount + vatAmount;
    } else {
        // ไม่มี VAT
        vatAmount = 0;
        amountBeforeVat = safeAmount;
        finalTotal = safeAmount;
    }

    return {
        vatAmount: Math.round(vatAmount * 100) / 100,
        amountBeforeVat: Math.round(amountBeforeVat * 100) / 100,
        finalTotal: Math.round(finalTotal * 100) / 100
    };
};

/**
 * Detailed VAT calculation supporting product net, per-item taxable subset, shipping fee, vatType, vatOnShipping, vatRate.
 * Uses single combined-base rounding (Zoho-parity) to eliminate 0.01 satang drift between form, transaction, and receipt.
 */
export const calculateDetailedVat = ({
    productNet = 0,
    taxableProductNet = null,
    shippingFee = 0,
    vatType = 'exempt',
    vatOnShipping = false,
    vatRate = 7
} = {}) => {
    const pNet = Math.max(0, Number(productNet) || 0);
    const sFee = Math.max(0, Number(shippingFee) || 0);
    const rate = Math.max(0, Number(vatRate ?? 7));
    const rateFactor = rate / 100;
    const round2 = (val) => Math.round(Number(val || 0) * 100) / 100;

    const normalizedVatType = (vatType === 'included' || vatType === 'รวม VAT')
        ? 'included'
        : (vatType === 'excluded' || vatType === 'แยก VAT')
            ? 'excluded'
            : 'exempt';

    const tProdNet = (taxableProductNet !== null && taxableProductNet !== undefined)
        ? Math.min(pNet, Math.max(0, Number(taxableProductNet) || 0))
        : (normalizedVatType === 'exempt' ? 0 : pNet);
    const nonTaxableProdNet = Math.max(0, round2(pNet - tProdNet));
    const tShipFee = (normalizedVatType !== 'exempt' && vatOnShipping) ? sFee : 0;
    const combinedTaxableBase = round2(tProdNet + tShipFee);

    let productBase = pNet;
    let productVat = 0;
    let productTotal = pNet;
    let shippingBase = sFee;
    let shippingVat = 0;
    let shippingTotal = sFee;
    let vatAmount = 0;
    let netTotal = round2(pNet + sFee);
    let amountBeforeVat = netTotal;

    if (normalizedVatType === 'included') {
        if (rateFactor > 0 && combinedTaxableBase > 0) {
            vatAmount = round2((combinedTaxableBase * rate) / (100 + rate));
            productVat = tProdNet > 0 ? round2((tProdNet * rate) / (100 + rate)) : 0;
            shippingVat = tShipFee > 0 ? round2(vatAmount - productVat) : 0;
            if (tShipFee === 0) productVat = vatAmount;
        }
        productBase = round2(pNet - productVat);
        shippingBase = round2(sFee - shippingVat);
        productTotal = pNet;
        shippingTotal = sFee;
        netTotal = round2(pNet + sFee);
        amountBeforeVat = round2(netTotal - vatAmount);
    } else if (normalizedVatType === 'excluded') {
        if (rateFactor > 0 && combinedTaxableBase > 0) {
            vatAmount = round2(combinedTaxableBase * rateFactor);
            productVat = tProdNet > 0 ? round2(tProdNet * rateFactor) : 0;
            shippingVat = tShipFee > 0 ? round2(vatAmount - productVat) : 0;
            if (tShipFee === 0) productVat = vatAmount;
        }
        productBase = pNet;
        shippingBase = sFee;
        productTotal = round2(pNet + productVat);
        shippingTotal = round2(sFee + shippingVat);
        netTotal = round2(pNet + sFee + vatAmount);
        amountBeforeVat = round2(pNet + sFee);
    }

    return {
        vatRate: rate,
        vatType: normalizedVatType,
        taxableProductNet: round2(tProdNet),
        nonTaxableProductNet: nonTaxableProdNet,
        productBase,
        productNetExVat: productBase,
        productVat,
        productTotal,
        shippingBase,
        shippingVat,
        shippingTotal,
        amountBeforeVat,
        vatAmount,
        netTotal
    };
};

