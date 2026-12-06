import React, { useState, useEffect } from 'react';
import { Wrench, ArrowLeftRight, Check, Copy, Undo2 } from 'lucide-react';
import { getWarrantyInfo, getSLAIndicator, getStatusDisplay } from '../../utils/claimFormatters';
import { userService } from '../../../../firebase/userService';
import { getCustomerDisplayName } from 'dh-shared/src/utils/customerUtils';
import { calculateItemWarranty } from 'dh-shared/src/utils/warrantyUtils';

const customerCache = {};

const CustomerDisplay = ({ uid, payloadName, customerProfile }) => {
  const [customer, setCustomer] = useState(customerProfile || customerCache[uid] || null);

  useEffect(() => {
    if (customerProfile) {
      customerCache[uid] = customerProfile;
      setCustomer(customerProfile);
      return;
    }
    if (!uid || uid === 'Walk-in' || uid.includes('WALK-IN')) return;
    if (customerCache[uid]) return;

    let isMounted = true;
    const fetchUser = async () => {
      try {
        const profile = await userService.getUserProfile(uid);
        if (profile && isMounted) {
          customerCache[uid] = profile;
          setCustomer(profile);
        } else if (isMounted) {
          customerCache[uid] = { notFound: true };
          setCustomer({ notFound: true });
        }
      } catch (err) {
        console.error('Error fetching customer:', err);
      }
    };
    fetchUser();

    return () => { isMounted = false; };
  }, [uid, customerProfile]);

  let displayName = payloadName && !payloadName.includes('ทั่วไป') ? payloadName : 'ไม่พบข้อมูลในระบบ';
  if (customer && !customer.notFound) {
    displayName = getCustomerDisplayName(customer, displayName);
  }

  return (
    <span
      className={`text-[13px] font-bold truncate block w-full ${
        displayName === 'ไม่พบข้อมูลในระบบ' ? 'text-slate-400 italic text-[11px] font-normal' : 'text-slate-900 dark:text-white'
      }`}
      title={displayName}
    >
      {displayName}
    </span>
  );
};

const truncateText = (text, maxLength = 65) => {
  if (!text) return '';
  const str = String(text).trim();
  return str.length > maxLength ? `${str.slice(0, maxLength)}...` : str;
};

const ClaimTableRow = React.memo(function ClaimTableRow({
  req,
  index = 0,
  setSelectedRequest,
  copiedText,
  handleQuickCopy,
  warrantyConfig,
  customerProfile
}) {
  const payload = req.payload || {};
  const dateObj = req.createdAt?.toDate ? new Date(req.createdAt.toDate()) : null;

  const rawRef = String(payload.claimId || payload.returnId || payload.exchangeId || '').toUpperCase();
  const isClaim = rawRef.startsWith('CLM') || req.type === 'CLAIM_APPROVAL' || req.originalType === 'CLAIM_APPROVAL';
  const isExchange = !isClaim && (rawRef.startsWith('EXC') || req.type === 'EXCHANGE_APPROVAL' || req.originalType === 'EXCHANGE_APPROVAL' || req.type === 'SWAP_SKU' || !!payload.isSwapSku);
  const isSwap = !isClaim && (!!payload.isSwapSku || (isExchange && !!payload.swapSku));
  const isReturn = !isClaim && !isExchange && (rawRef.startsWith('RTN') || req.type === 'RETURN_APPROVAL' || req.originalType === 'RETURN_APPROVAL' || payload.actionType?.includes('คืน'));

  let badgeLabel = 'เคลมสินค้า';
  let badgeStyle = 'bg-orange-50 text-orange-700 dark:bg-orange-500/15 dark:text-orange-300';
  let TypeIcon = Wrench;
  let indicatorColor = 'bg-orange-400';

  if (isExchange) {
    badgeLabel = 'เปลี่ยนสินค้า';
    badgeStyle = 'bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300';
    TypeIcon = ArrowLeftRight;
    indicatorColor = 'bg-sky-400';
  } else if (isReturn) {
    badgeLabel = 'คืนสินค้า';
    badgeStyle = 'bg-purple-50 text-purple-700 dark:bg-purple-500/15 dark:text-purple-300';
    TypeIcon = Undo2;
    indicatorColor = 'bg-purple-400';
  }

  const wStatus = calculateItemWarranty(
    { category: payload.category, sku: payload.sku },
    payload.purchaseDate,
    warrantyConfig
  );
  const warrantyDays = wStatus ? (isReturn ? wStatus.returnDays : wStatus.claimDays) : 365;
  const warranty = getWarrantyInfo(payload.purchaseDate, req.createdAt, warrantyDays);

  const stripeBg = index % 2 === 0
    ? 'bg-white dark:bg-slate-900'
    : 'bg-[#e9eff8] dark:bg-slate-800/80';

  const refId = payload.claimId || payload.returnId || payload.exchangeId;

  return (
    <tr
      onClick={() => setSelectedRequest(req)}
      className={`group ${stripeBg} hover:bg-blue-100/70 dark:hover:bg-slate-700/75 transition-colors cursor-pointer relative`}
    >
      <td className="px-4 py-3 align-middle relative">
        <div className={`absolute left-0 top-1.5 bottom-1.5 w-[3px] opacity-0 group-hover:opacity-100 transition-opacity rounded-r-full ${indicatorColor}`} />
        {dateObj ? (
          <div className="flex flex-col truncate">
            <span className="text-xs font-bold text-slate-800 dark:text-slate-100 tabular-nums truncate">
              {dateObj.toLocaleDateString('th-TH')}
            </span>
            <span className="text-[11px] text-slate-400 font-mono tabular-nums truncate">
              {dateObj.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })}
            </span>
          </div>
        ) : '-'}
      </td>

      <td className="px-3 py-3 align-middle">
        <div className="flex flex-col items-start gap-1 overflow-hidden w-full">
          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold truncate ${badgeStyle}`}>
            <TypeIcon className="w-3 h-3 shrink-0" />
            <span className="truncate">{badgeLabel}</span>
          </span>
          <div className="group/copy flex items-center gap-1 font-mono text-[11px] font-semibold text-slate-500 relative w-full overflow-hidden">
            <span className="truncate">{refId}</span>
            <button
              type="button"
              onClick={(e) => handleQuickCopy(e, refId)}
              className="opacity-0 group-hover/copy:opacity-100 text-slate-400 hover:text-blue-600 transition-opacity shrink-0 cursor-pointer"
            >
              {copiedText === refId ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
            </button>
          </div>
        </div>
      </td>

      <td className="px-3 py-3 align-middle">
        <div className="flex flex-col gap-0.5 overflow-hidden w-full">
          <CustomerDisplay uid={payload.customerUid} payloadName={payload.customerName} customerProfile={customerProfile} />
          <div className="group/copy flex items-center gap-1 text-[11px] text-slate-500 relative w-full overflow-hidden">
            <span className="font-mono group-hover/copy:text-blue-600 transition-colors truncate">{payload.orderId}</span>
            <button
              type="button"
              onClick={(e) => handleQuickCopy(e, payload.orderId)}
              className="opacity-0 group-hover/copy:opacity-100 text-slate-400 hover:text-blue-600 transition-opacity shrink-0 cursor-pointer"
            >
              {copiedText === payload.orderId ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
            </button>
          </div>
        </div>
      </td>

      <td className="px-3 py-3 align-middle">
        {payload.purchaseDate && !isNaN(new Date(payload.purchaseDate)) ? (
          <div className="flex flex-col truncate">
            <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 tabular-nums truncate">
              {new Date(payload.purchaseDate).toLocaleDateString('th-TH')}
            </span>
            {warranty && (
              <span className="text-[10px] text-slate-400 truncate">
                ซื้อมา {warranty.usedDays} วัน
              </span>
            )}
          </div>
        ) : (
          <span className="text-[11px] text-slate-400 italic">ไม่ระบุวันที่</span>
        )}
      </td>

      <td className="px-3 py-3 align-middle">
        {warranty ? (
          <div
            className="flex flex-col gap-1 w-full overflow-hidden"
            title={`ซื้อเมื่อ: ${payload.purchaseDate && !isNaN(new Date(payload.purchaseDate)) ? new Date(payload.purchaseDate).toLocaleDateString('th-TH') : 'ไม่ระบุ'}\nผ่านไปแล้ว: ${warranty.usedDays} วัน (รวมประกัน ${warranty.warrantyPeriod} วัน)`}
          >
            <span className={`text-[11px] font-bold ${warranty.textColor} truncate block`}>{warranty.label}</span>
            <div className="w-full bg-slate-200/80 dark:bg-slate-700 rounded-full h-1.5 overflow-hidden">
              <div className={`h-full ${warranty.color} transition-all duration-700 ease-out`} style={{ width: `${warranty.percentUsed}%` }} />
            </div>
          </div>
        ) : (
          <span className="text-[11px] text-slate-400 italic">ไม่ระบุวันที่</span>
        )}
      </td>

      <td className="px-3 py-3 align-middle">
        <div className="flex flex-col gap-1 overflow-hidden w-full">
          <div className="overflow-hidden w-full">
            {isSwap ? (
              <span
                className="inline-flex items-center gap-1 text-xs font-bold text-slate-900 dark:text-white truncate max-w-full"
                title={`${payload.productName || payload.sku} ➔ ${payload.swapProductName || payload.swapSku}`}
              >
                <span className="truncate">{truncateText(payload.productName || payload.sku, 28)}</span>
                <span className="text-sky-600 shrink-0">➔</span>
                <span className="text-sky-600 truncate">{truncateText(payload.swapProductName || payload.swapSku, 28)}</span>
              </span>
            ) : (
              <span
                className="text-xs font-bold text-slate-900 dark:text-white truncate block w-full group-hover:text-blue-600 transition-colors"
                title={payload.productName || payload.sku}
              >
                {truncateText(payload.productName || payload.sku, 65)}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 overflow-hidden w-full text-[11px]">
            <span className="font-mono font-semibold text-blue-600 bg-blue-50 dark:bg-blue-500/15 dark:text-blue-300 px-1.5 py-0.5 rounded-md shrink-0">
              {payload.sku}
            </span>
            <span className="text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 px-1.5 py-0.5 rounded-md font-bold shrink-0">
              ×{payload.qty || 1}
            </span>
            <span className="text-slate-500 truncate block" title={isClaim ? (payload.symptomCode || payload.symptomDetails) : (payload.returnReason || payload.returnDetails)}>
              • {isClaim ? (payload.symptomCode || payload.symptomDetails || 'ไม่ระบุอาการ') : (payload.returnReason || payload.returnDetails || 'ไม่ระบุเหตุผล')}
            </span>
          </div>
        </div>
      </td>

      <td className="px-4 py-3 align-middle text-center">
        <div className="flex flex-col items-center justify-center text-center w-full">
          {getStatusDisplay(req)}
          {getSLAIndicator(req.createdAt, req.status)}
        </div>
      </td>
    </tr>
  );
});

export default ClaimTableRow;
