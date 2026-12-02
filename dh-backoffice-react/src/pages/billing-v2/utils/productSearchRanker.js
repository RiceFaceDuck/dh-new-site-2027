export const resolveStockNum = (p) =>
  Number(p?.stockQuantity ?? p?.stock ?? p?.availableStock ?? p?.quantity ?? 0);

/**
 * Pre-build lowercase search index once per catalog load (avoids allocating strings on every keystroke)
 */
export function buildProductSearchIndex(products = []) {
  const list = Array.isArray(products) ? products : [];
  return list.map((p) => {
    const sku = String(p.sku || '').toLowerCase();
    const name = String(p.name || '').toLowerCase();
    const barcode = String(p.barcode || '').toLowerCase();
    const haystack = `${sku} ${name} ${barcode} ${String(p.category || '').toLowerCase()} ${String(
      p.brand || ''
    ).toLowerCase()}`;
    return { product: p, sku, name, barcode, haystack, stock: resolveStockNum(p) };
  });
}

/**
 * Smart Multi-Token Product Search & Relevance Ranking (0 Read In-Memory, Pre-Indexed)
 * Priority: Exact SKU > SKU Prefix > Name Prefix > Full Query Hit > In-Stock First > SKU Asc
 */
export function getRankedProductMatches(indexedProducts = [], rawQuery = '') {
  const q = String(rawQuery || '').trim().toLowerCase();
  const list = Array.isArray(indexedProducts) ? indexedProducts : [];

  if (!q) {
    return [...list]
      .sort((a, b) => {
        const stockDiff = (b.stock > 0 ? 1 : 0) - (a.stock > 0 ? 1 : 0);
        if (stockDiff !== 0) return stockDiff;
        return a.sku.localeCompare(b.sku, undefined, { numeric: true });
      })
      .slice(0, 18)
      .map((item) => item.product);
  }

  const tokens = q.split(/\s+/).filter(Boolean);
  const scored = [];

  for (let i = 0; i < list.length; i += 1) {
    const item = list[i];
    const { product: p, sku, name, barcode, haystack, stock: stk } = item;

    if (!tokens.every((t) => haystack.includes(t))) continue;

    let score = 0;
    if (sku === q || barcode === q) score += 2000;
    else if (sku.startsWith(q)) score += 600;
    else if (sku.includes(q)) score += 300;

    if (name.startsWith(q)) score += 180;
    else if (name.includes(q)) score += 80;

    if (stk > 0) score += 250;

    scored.push({ product: p, score, stock: stk, sku });
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if ((b.stock > 0 ? 1 : 0) !== (a.stock > 0 ? 1 : 0)) {
      return (b.stock > 0 ? 1 : 0) - (a.stock > 0 ? 1 : 0);
    }
    return a.sku.localeCompare(b.sku, undefined, { numeric: true });
  });

  return scored.slice(0, 20).map((s) => s.product);
}
