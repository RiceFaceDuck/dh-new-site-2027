import { useState } from 'react';
import { createPortal } from 'react-dom';
import { ImageOff, PackagePlus, PenLine } from 'lucide-react';
import { getRenderableImageUrl, handleImageError } from 'dh-shared';
import { formatMoney } from '../../utils/billingV2Formatters';
import { resolveStockNum } from '../../utils/productSearchRanker';

const PREVIEW_MAX_W = 216;
const PREVIEW_MIN_W = 176;
const PREVIEW_GAP = 10;

const sanitizeExternalUrl = (raw) => {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (/^https?:\/\//i.test(s)) return s;
  return '';
};

export default function ProductSearchPortal({
  openRowDropdown,
  dropdownRect,
  activeRowQuery,
  activeMatches,
  highlightIdx,
  priceMode,
  currentRow,
  onHighlightIdx,
  onPickProduct,
  onCommitCustomItem,
  onOpenQuickSku,
  onCloseDropdown
}) {
  const [failedImgKey, setFailedImgKey] = useState('');

  if (openRowDropdown === null || !dropdownRect) return null;

  const trimmedQuery = activeRowQuery.trim();
  const previewProduct = activeMatches.length > 0 ? activeMatches[highlightIdx] || activeMatches[0] : null;
  const rawPreviewImg =
    previewProduct?.image ||
    previewProduct?.imageUrl ||
    (Array.isArray(previewProduct?.images) ? previewProduct.images[0] : '') ||
    '';
  const renderablePreviewImg = rawPreviewImg ? getRenderableImageUrl(rawPreviewImg) : '';
  const previewImgKey = `${previewProduct?.sku || previewProduct?.id || ''}|${rawPreviewImg}`;
  const hasValidPreviewImg = Boolean(renderablePreviewImg) && failedImgKey !== previewImgKey;

  const mainSiteUrl = previewProduct
    ? sanitizeExternalUrl(previewProduct.landingPageUrl) ||
      (previewProduct.sku
        ? `https://dh-servicehub.com/product/${encodeURIComponent(previewProduct.sku)}`
        : '')
    : '';
  const shopeeUrl = sanitizeExternalUrl(previewProduct?.externalLinks?.shopee);
  const lazadaUrl = sanitizeExternalUrl(previewProduct?.externalLinks?.lazada);

  // Compute floating preview card position (prefers LEFT of dropdown per desktop layout, falls back to RIGHT)
  let previewBoxStyle = null;
  if (previewProduct && typeof window !== 'undefined') {
    const availLeft = dropdownRect.left - PREVIEW_GAP - 8;
    const availRight = window.innerWidth - (dropdownRect.left + dropdownRect.width) - PREVIEW_GAP - 8;
    if (availLeft >= PREVIEW_MIN_W) {
      const width = Math.min(PREVIEW_MAX_W, availLeft);
      previewBoxStyle = {
        position: 'fixed',
        ...(dropdownRect.openUpward
          ? { bottom: `${dropdownRect.bottom}px` }
          : { top: `${dropdownRect.top}px` }),
        left: `${Math.max(8, dropdownRect.left - width - PREVIEW_GAP)}px`,
        width: `${width}px`,
        zIndex: 96
      };
    } else if (availRight >= PREVIEW_MIN_W) {
      const width = Math.min(PREVIEW_MAX_W, availRight);
      previewBoxStyle = {
        position: 'fixed',
        ...(dropdownRect.openUpward
          ? { bottom: `${dropdownRect.bottom}px` }
          : { top: `${dropdownRect.top}px` }),
        left: `${dropdownRect.left + dropdownRect.width + PREVIEW_GAP}px`,
        width: `${width}px`,
        zIndex: 96
      };
    }
  }

  const triggerQuickSku = (e) => {
    e.preventDefault();
    const targetRow = openRowDropdown;
    onCloseDropdown();
    onOpenQuickSku?.({
      rowIdx: targetRow,
      initialText: trimmedQuery,
      initialPrice: currentRow?.price || 0,
      initialQty: currentRow?.qty || 1
    });
  };

  return createPortal(
    <>
      {previewProduct && previewBoxStyle && (
        <div
          style={previewBoxStyle}
          onMouseDown={(e) => e.preventDefault()}
          className="bv2-portal-root select-none bg-white border border-slate-200 rounded-xl shadow-2xl overflow-hidden"
        >
          <div className="w-full aspect-square bg-slate-50 border-b border-slate-100 flex items-center justify-center p-2 overflow-hidden">
            {hasValidPreviewImg ? (
              <img
                key={previewImgKey}
                src={renderablePreviewImg}
                alt={previewProduct.name || previewProduct.sku || 'สินค้า'}
                referrerPolicy="no-referrer"
                onError={(e) => {
                  const beforeSrc = e.currentTarget.src;
                  handleImageError(e, rawPreviewImg);
                  if (e.currentTarget.src === beforeSrc) {
                    setFailedImgKey(previewImgKey);
                  }
                }}
                className="w-full h-full object-contain rounded-md"
              />
            ) : (
              <div className="flex flex-col items-center justify-center gap-1.5 text-slate-400">
                <ImageOff size={28} strokeWidth={1.5} />
                <span className="text-[11px] font-medium">ไม่มีรูปสินค้า</span>
              </div>
            )}
          </div>
          <div className="p-2 bg-white grid grid-cols-3 gap-1.5">
            {[
              {
                key: 'main',
                label: 'เว็บหลัก',
                url: mainSiteUrl,
                icon: '/dh-logo.png',
                activeCls: 'bg-white border-slate-200 hover:border-emerald-400 hover:bg-emerald-50/50 hover:shadow-xs'
              },
              {
                key: 'shopee',
                label: 'Shopee',
                url: shopeeUrl,
                icon: '/images/shopee_logo.png',
                activeCls: 'bg-white border-slate-200 hover:border-orange-400 hover:bg-orange-50/50 hover:shadow-xs'
              },
              {
                key: 'lazada',
                label: 'Lazada',
                url: lazadaUrl,
                icon: '/images/lazada_logo.png',
                activeCls: 'bg-white border-slate-200 hover:border-indigo-400 hover:bg-indigo-50/50 hover:shadow-xs'
              }
            ].map((ch) =>
              ch.url ? (
                <a
                  key={ch.key}
                  href={ch.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onMouseDown={(e) => e.preventDefault()}
                  title={`เปิดหน้า ${ch.label}`}
                  aria-label={`เปิดหน้า ${ch.label}`}
                  className={`h-9 rounded-lg border flex items-center justify-center transition-all cursor-pointer ${ch.activeCls}`}
                >
                  <img
                    src={ch.icon}
                    alt={ch.label}
                    className="w-6 h-6 object-contain"
                    draggable={false}
                  />
                </a>
              ) : (
                <button
                  key={ch.key}
                  type="button"
                  disabled
                  title={`ยังไม่มีลิงก์ ${ch.label}`}
                  aria-label={`ยังไม่มีลิงก์ ${ch.label}`}
                  className="h-9 rounded-lg border border-slate-200 bg-slate-100/80 flex items-center justify-center cursor-not-allowed"
                >
                  <img
                    src={ch.icon}
                    alt={ch.label}
                    className="w-6 h-6 object-contain grayscale opacity-35"
                    draggable={false}
                  />
                </button>
              )
            )}
          </div>
        </div>
      )}

      <div
        style={{
          position: 'fixed',
          ...(dropdownRect.openUpward
            ? { bottom: `${dropdownRect.bottom}px` }
            : { top: `${dropdownRect.top}px` }),
          left: `${dropdownRect.left}px`,
          width: `${dropdownRect.width}px`,
          maxHeight: `${dropdownRect.maxHeight}px`,
          zIndex: 95
        }}
        className="bv2-portal-root bg-white border border-slate-200 rounded-lg shadow-2xl overflow-y-auto"
      >
      <div className="sticky top-0 z-10 flex items-center justify-between px-3 py-1.5 bg-slate-50 border-b border-slate-200 text-[11px] text-slate-500">
        <span>
          {trimmedQuery
            ? `พบ ${activeMatches.length} รายการ (เรียงตาม SKU ตรงสุด & มีสต็อกก่อน)`
            : `รายการสินค้าพร้อมขาย (${activeMatches.length} รายการ)`}
        </span>
        <span>↑↓ เลือก · Enter ตกลง</span>
      </div>

      {activeMatches.length === 0 ? (
        <div className="p-3 space-y-2">
          <div className="text-[12px] text-slate-500 px-1">
            ไม่พบ &ldquo;<span className="font-semibold text-slate-700">{trimmedQuery}</span>&rdquo; ในคลังสินค้าพร้อมขาย
          </div>

          {trimmedQuery && (
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                onCommitCustomItem(openRowDropdown, activeRowQuery);
              }}
              className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg bg-slate-50 hover:bg-blue-50 border border-slate-200 hover:border-blue-300 text-left transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2 min-w-0">
                <PenLine size={15} className="text-slate-600 shrink-0" />
                <div className="min-w-0">
                  <div className="text-[13px] font-semibold text-slate-900 truncate">
                    ใช้ &ldquo;{trimmedQuery}&rdquo; ลงรายการขายเลย
                  </div>
                  <div className="text-[11.5px] text-slate-500">
                    ขายเป็นรายการพิมพ์เอง ไม่ตัดสต็อก (กรอกราคาต่อได้ทันที · กด Enter)
                  </div>
                </div>
              </div>
            </button>
          )}

          {onOpenQuickSku && (
            <button
              type="button"
              onMouseDown={triggerQuickSku}
              className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg bg-blue-50/70 hover:bg-blue-100/80 border border-blue-200 text-left transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2 min-w-0">
                <PackagePlus size={15} className="text-blue-600 shrink-0" />
                <div className="min-w-0">
                  <div className="text-[13px] font-semibold text-blue-800 truncate">
                    + สร้าง SKU ใหม่แบบเร็ว / เปิดขาย SKU เดิม
                  </div>
                  <div className="text-[11.5px] text-blue-600">
                    ตั้งรหัส SKU ลงคลังด่วน หรือเปิดขายรหัสเดิมที่ปิดอยู่แล้วแก้ไขทันที
                  </div>
                </div>
              </div>
            </button>
          )}
        </div>
      ) : (
        <>
          {activeMatches.map((p, mIdx) => {
            const pPrice =
              priceMode === 'wholesale'
                ? Number(p.Price ?? p.retailPrice ?? 0)
                : Number(p.retailPrice ?? p.Price ?? 0);
            const pStock = resolveStockNum(p);
            const isHighlighted = mIdx === highlightIdx;

            return (
              <div
                key={p.sku || p.id}
                onMouseEnter={() => onHighlightIdx(mIdx)}
                onMouseDown={(e) => {
                  e.preventDefault();
                  onPickProduct(openRowDropdown, p);
                  onCloseDropdown();
                }}
                className={`flex items-start justify-between gap-3 px-3.5 py-2.5 border-b border-slate-100 last:border-none cursor-pointer transition-colors ${
                  isHighlighted ? 'bg-blue-50' : 'bg-white hover:bg-slate-50'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="bv2-num px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px] font-semibold border border-slate-200 shrink-0">
                      {p.sku}
                    </span>
                    <span className="text-[13px] font-medium text-slate-900 line-clamp-2 leading-snug">
                      {p.name}
                    </span>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div className="bv2-num text-[13.5px] font-bold text-slate-900 whitespace-nowrap">
                    ฿{formatMoney(pPrice)}
                  </div>
                  <div
                    className={`text-[11px] font-semibold whitespace-nowrap ${
                      pStock <= 0
                        ? 'text-red-500'
                        : pStock <= 3
                          ? 'text-amber-600'
                          : 'text-emerald-600'
                    }`}
                  >
                    {pStock <= 0 ? 'สินค้าหมด (0)' : `คงเหลือ ${pStock} ชิ้น`}
                  </div>
                </div>
              </div>
            );
          })}

          {/* Sticky Bottom Quick Actions (Custom Item + Quick SKU) */}
          <div className="sticky bottom-0 z-10 flex items-center justify-between gap-2 px-3 py-2 bg-slate-50 border-t border-slate-200 flex-wrap">
            {trimmedQuery ? (
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  onCommitCustomItem(openRowDropdown, activeRowQuery);
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[12px] font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 cursor-pointer"
              >
                <PenLine size={13} />
                ขาย &ldquo;{trimmedQuery}&rdquo; แบบพิมพ์เอง
              </button>
            ) : (
              <span className="text-[11.5px] text-slate-400">
                พิมพ์ชื่อเองได้เลยแม้ไม่มีในคลัง
              </span>
            )}

            {onOpenQuickSku && (
              <button
                type="button"
                onMouseDown={triggerQuickSku}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[12px] font-medium text-blue-700 bg-blue-50 border border-blue-200 hover:bg-blue-100 cursor-pointer"
              >
                <PackagePlus size={13} />
                + สร้าง / เปิดขาย SKU ด่วน
              </button>
            )}
          </div>
        </>
      )}
      </div>
    </>,
    document.body
  );
}
