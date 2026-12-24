import { analytics } from './config';
import { logEvent } from 'firebase/analytics';

/**
 * 📊 GA4 Product Telemetry Service
 * Emits standard E-commerce product events without blocking UI execution.
 */

export const trackProductView = (product, selectedVariantInfo) => {
  if (!analytics || !product) return;
  try {
    const activeInfo = selectedVariantInfo || product;
    const price = activeInfo.salePrice || activeInfo.price || 0;
    const variantName = activeInfo.variantAttributes 
      ? Object.values(activeInfo.variantAttributes).join(' / ') 
      : undefined;

    logEvent(analytics, 'view_item', {
      currency: 'THB',
      value: price,
      items: [{
        item_id: activeInfo.id || product.id,
        item_name: product.name,
        item_brand: product.brand || 'DH Standard',
        item_category: product.category || 'General',
        price: price,
        item_variant: variantName
      }]
    });
  } catch (err) {
    console.debug('[GA4 Telemetry] view_item suppressed:', err?.message);
  }
};

export const trackAddToCart = (product, selectedVariantInfo, quantity = 1) => {
  if (!analytics || !product) return;
  try {
    const activeInfo = selectedVariantInfo || product;
    const price = activeInfo.salePrice || activeInfo.price || 0;
    const variantName = activeInfo.variantAttributes 
      ? Object.values(activeInfo.variantAttributes).join(' / ') 
      : undefined;

    logEvent(analytics, 'add_to_cart', {
      currency: 'THB',
      value: price * quantity,
      items: [{
        item_id: activeInfo.id || product.id,
        item_name: product.name,
        item_brand: product.brand || 'DH Standard',
        item_category: product.category || 'General',
        price: price,
        quantity: quantity,
        item_variant: variantName
      }]
    });
  } catch (err) {
    console.debug('[GA4 Telemetry] add_to_cart suppressed:', err?.message);
  }
};

export const trackMarketplaceClick = (platform, product) => {
  if (!analytics || !product) return;
  try {
    logEvent(analytics, 'select_content', {
      content_type: 'marketplace_outbound',
      item_id: product.id,
      platform: platform,
      destination_url: platform === 'shopee' ? product.shopeeUrl : (platform === 'lazada' ? product.lazadaUrl : 'line')
    });
  } catch (err) {
    console.debug('[GA4 Telemetry] select_content suppressed:', err?.message);
  }
};

const mapAnalyticsItems = (items = []) =>
  (Array.isArray(items) ? items : []).map((item) => ({
    item_id: item?.sku || item?.id || item?.productId || '',
    item_name: item?.name || item?.productName || item?.title || 'Spare Part',
    item_brand: item?.brand || 'DH Standard',
    item_category: item?.category || 'General',
    price: Number(item?.salePrice ?? item?.price ?? item?.retailPrice ?? 0) || 0,
    quantity: Number(item?.quantity ?? item?.qty ?? 1) || 1
  }));

export const trackBeginCheckout = (cartItems = [], totalValue = 0) => {
  if (!analytics || !Array.isArray(cartItems) || cartItems.length === 0) return;
  try {
    logEvent(analytics, 'begin_checkout', {
      currency: 'THB',
      value: Number(totalValue) || 0,
      items: mapAnalyticsItems(cartItems)
    });
  } catch (err) {
    console.debug('[GA4 Telemetry] begin_checkout suppressed:', err?.message);
  }
};

export const trackPurchase = ({ transactionId, value = 0, shipping = 0, items = [] } = {}) => {
  if (!analytics || !transactionId) return;
  try {
    logEvent(analytics, 'purchase', {
      transaction_id: String(transactionId),
      currency: 'THB',
      value: Number(value) || 0,
      shipping: Number(shipping) || 0,
      items: mapAnalyticsItems(items)
    });
  } catch (err) {
    console.debug('[GA4 Telemetry] purchase suppressed:', err?.message);
  }
};

export const trackGenerateLead = ({ leadSource, label = '', partnerId = '', itemId = '' } = {}) => {
  if (!analytics || !leadSource) return;
  try {
    logEvent(analytics, 'generate_lead', {
      currency: 'THB',
      lead_source: String(leadSource),
      ...(label ? { event_label: String(label) } : {}),
      ...(partnerId ? { partner_id: String(partnerId) } : {}),
      ...(itemId ? { item_id: String(itemId) } : {})
    });
  } catch (err) {
    console.debug('[GA4 Telemetry] generate_lead suppressed:', err?.message);
  }
};
