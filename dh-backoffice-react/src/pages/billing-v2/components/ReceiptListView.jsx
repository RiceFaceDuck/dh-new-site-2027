import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Calendar, Globe, Plus, RefreshCw, Search } from 'lucide-react';
import {
  classifyOrderStatus,
  formatMoney,
  formatOrderDateTH,
  isOrderFromWeb,
  isOrderTaxInvoice,
  isWebOrderUnassigned,
  resolveOrderCustomerName,
  resolveOrderCustomerPhone,
  resolveOrderNetTotal,
  resolvePaymentChannelLabel,
  resolveShippingLabel
} from '../utils/billingV2Formatters';

const toIsoDate = (d) => {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

export default function ReceiptListView({
  orders,
  filteredOrders,
  loading,
  isSearching,
  filter,
  setFilter,
  searchQuery,
  setSearchQuery,
  onTriggerServerSearch,
  setDateRange,
  periodPreset: controlledPeriodPreset,
  setPeriodPreset: setControlledPeriodPreset,
  onRefresh,
  onNewBill,
  onSelectOrder,
  onEditOrder
}) {
  const [localPeriodPreset, setLocalPeriodPreset] = useState('today'); // 'recent' | 'today' | 'month'
  const periodPreset = controlledPeriodPreset ?? localPeriodPreset;
  const setPeriodPreset = setControlledPeriodPreset ?? setLocalPeriodPreset;
  const [sortOrder, setSortOrder] = useState('desc'); // 'desc' | 'asc'

  const handleSelectPeriod = (preset) => {
    setPeriodPreset(preset);
    if (typeof setDateRange !== 'function') return;
    const now = new Date();
    const todayStr = toIsoDate(now);
    if (preset === 'today') {
      setDateRange({ start: todayStr, end: todayStr });
    } else if (preset === 'month') {
      const firstOfMonth = toIsoDate(new Date(now.getFullYear(), now.getMonth(), 1));
      setDateRange({ start: firstOfMonth, end: todayStr });
    } else {
      setDateRange({ start: '', end: '' });
    }
  };

  const sortedRows = useMemo(() => {
    const list = [...(filteredOrders || [])];
    list.sort((a, b) => {
      const idA = String(a.orderId || a.id || '');
      const idB = String(b.orderId || b.id || '');
      const cmp = idA.localeCompare(idB, undefined, { numeric: true, sensitivity: 'base' });
      return sortOrder === 'asc' ? cmp : -cmp;
    });
    return list.map((order) => {
      const orderId = order.orderId || order.id;
      const staffNick =
        order.staffNickname &&
        !['pos', 'system', 'frontend', 'web'].includes(
          String(order.staffNickname).toLowerCase()
        )
          ? order.staffNickname
          : null;
      return {
        order,
        orderId,
        statusInfo: classifyOrderStatus(order),
        fromWeb: isOrderFromWeb(order),
        needsTax: isOrderTaxInvoice(order),
        unassignedWeb: isWebOrderUnassigned(order),
        netTotal: resolveOrderNetTotal(order),
        customerName: resolveOrderCustomerName(order),
        customerPhone: resolveOrderCustomerPhone(order),
        shippingLabel: resolveShippingLabel(order),
        refText: order.trackingNumber || order.transactionRef || '',
        bankLabel: resolvePaymentChannelLabel(order),
        dateLabel: formatOrderDateTH(order),
        staffNick
      };
    });
  }, [filteredOrders, sortOrder]);
  const { countAll, countPaid, countDraft, countVoid } = useMemo(() => {
    let all = 0;
    let paid = 0;
    let draft = 0;
    let voided = 0;
    const list = orders || [];
    for (let i = 0; i < list.length; i += 1) {
      const o = list[i];
      if (String(o.orderStatus || o.status || '').toLowerCase() === 'superseded') continue;
      all += 1;
      const key = classifyOrderStatus(o).key;
      if (key === 'paid') paid += 1;
      else if (key === 'draft') draft += 1;
      else if (key === 'void') voided += 1;
    }
    return { countAll: all, countPaid: paid, countDraft: draft, countVoid: voided };
  }, [orders]);

  const filterTabs = [
    { id: 'All', label: `ทั้งหมด (${countAll})` },
    { id: 'Paid', label: `ชำระแล้ว (${countPaid})` },
    { id: 'Draft', label: `ฉบับร่าง (${countDraft})` },
    { id: 'Cancelled', label: `ยกเลิก (${countVoid})` }
  ];

  return (
    <div className="flex flex-col flex-1 min-h-0 bg-white">
      {/* Top Header */}
      <div className="flex items-center justify-between gap-4 px-7 py-4 border-b border-slate-200 shrink-0">
        <div className="flex items-baseline gap-3">
          <h1 className="text-[20px] font-semibold text-slate-900 tracking-tight">
            ใบเสร็จการขาย ทั้งหมด
          </h1>
          <span className="text-[13px] text-slate-500 bv2-num">
            ({filteredOrders.length} รายการ)
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            className="bv2-btn bv2-btn-secondary bv2-btn-sm"
            onClick={onRefresh}
            disabled={loading}
            title="อัปเดตรายการล่าสุดจากเซิร์ฟเวอร์"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            รีเฟรช
          </button>
          <button type="button" className="bv2-btn bv2-btn-primary" onClick={onNewBill}>
            <Plus size={16} strokeWidth={2.5} />
            ใหม่
          </button>
        </div>
      </div>

      {/* Filter Tabs + Search Bar */}
      <div className="flex items-center justify-between gap-4 flex-wrap px-7 py-3 border-b border-slate-200 bg-slate-50/70 shrink-0">
        <div className="flex items-center gap-1.5 flex-wrap" role="tablist">
          {filterTabs.map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 rounded-md text-[13px] font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-blue-50 text-blue-600 border border-blue-200'
                    : 'text-slate-600 hover:bg-slate-200/60 border border-transparent'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2.5 flex-wrap w-full sm:w-auto">
          {/* Period Scope Selector: Recent 50 / Today / This Month (Prevents unbounded scans) */}
          <div className="inline-flex items-center bg-white border border-slate-300 rounded-md p-0.5 text-[12px]">
            <span className="px-2 text-slate-400 inline-flex items-center">
              <Calendar size={13} />
            </span>
            {[
              { id: 'recent', label: 'ล่าสุด (50)' },
              { id: 'today', label: 'วันนี้' },
              { id: 'month', label: 'เดือนนี้' }
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => handleSelectPeriod(p.id)}
                className={`px-2.5 py-1 rounded text-[12px] font-medium transition-colors cursor-pointer ${
                  periodPreset === p.id
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="relative flex-1 sm:w-72">
            <Search
              size={15}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
            />
            <input
              type="text"
              className="bv2-input"
              style={{ paddingLeft: '34px' }}
              placeholder="ค้นหาเลขบิล, ชื่อลูกค้า, SKU... (กด Enter ค้นบิลเก่า)"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && typeof onTriggerServerSearch === 'function') {
                  e.preventDefault();
                  onTriggerServerSearch();
                }
              }}
            />
            {isSearching && (
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] text-blue-600">
                ค้นหา...
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Full-Width Zoho Ledger Table */}
      <div className="flex-1 overflow-auto min-h-0">
        <table className="bv2-zoho-table">
          <thead>
            <tr>
              <th>
                <button
                  type="button"
                  onClick={() => setSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'))}
                  className="inline-flex items-center gap-1.5 font-semibold text-slate-700 hover:text-blue-600 cursor-pointer select-none"
                  title="คลิกเพื่อสลับเรียงลำดับหมายเลขใบเสร็จ (เฉพาะรายการในช่วงที่เลือก)"
                >
                  <span>หมายเลขใบเสร็จการขาย</span>
                  {sortOrder === 'desc' ? (
                    <ArrowDown size={13} className="text-blue-600" />
                  ) : (
                    <ArrowUp size={13} className="text-blue-600" />
                  )}
                </button>
              </th>
              <th>สถานะ</th>
              <th className="text-right">จำนวนเงินสุทธิ</th>
              <th>วันที่ใบเสร็จ</th>
              <th>การจัดส่ง / อ้างอิง</th>
              <th>ชื่อลูกค้า</th>
              <th>โหมดการชำระเงิน</th>
              <th>สร้างโดย</th>
              <th className="text-right" style={{ width: '124px' }}>
                จัดการ
              </th>
            </tr>
          </thead>
          <tbody>
            {loading && sortedRows.length === 0 ? (
              <tr>
                <td colSpan={9} className="text-center py-14 text-slate-400">
                  กำลังโหลดรายการใบเสร็จการขาย...
                </td>
              </tr>
            ) : sortedRows.length === 0 ? (
              <tr>
                <td colSpan={9} className="text-center py-14">
                  <div className="flex flex-col items-center gap-2 text-slate-500">
                    <strong className="text-slate-800 text-[15px]">
                      ไม่พบใบเสร็จการขายตามเงื่อนไขที่ค้นหา
                    </strong>
                    <p className="text-[13px]">
                      ลองเปลี่ยนคำค้นหา หรือล้างตัวกรองสถานะเพื่อดูรายการทั้งหมด
                    </p>
                    {(filter !== 'All' || searchQuery || periodPreset !== 'recent') && (
                      <button
                        type="button"
                        className="bv2-btn bv2-btn-secondary bv2-btn-sm mt-1"
                        onClick={() => {
                          setFilter('All');
                          setSearchQuery('');
                          handleSelectPeriod('recent');
                        }}
                      >
                        ล้างตัวกรอง
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ) : (
              sortedRows.map(({
                order,
                orderId,
                statusInfo,
                fromWeb,
                needsTax,
                unassignedWeb,
                netTotal,
                customerName,
                customerPhone,
                shippingLabel,
                refText,
                bankLabel,
                dateLabel,
                staffNick
              }) => {
                return (
                  <tr
                    key={order.id || orderId}
                    onClick={() => onSelectOrder(order)}
                    className={`${fromWeb ? 'bv2-web-row' : ''} ${
                      unassignedWeb ? 'bv2-web-unassigned' : ''
                    }`}
                  >
                    <td>
                      <div className="flex items-center gap-1.5 whitespace-nowrap">
                        <span className="text-blue-600 font-semibold bv2-num">{orderId}</span>
                        {needsTax && (
                          <span
                            title="ต้องออกใบกำกับภาษี"
                            className="inline-flex items-center px-1.5 py-[1px] rounded text-[10px] font-semibold tracking-wide bg-purple-100 text-purple-700 border border-purple-200 leading-tight shrink-0"
                          >
                            TAX
                          </span>
                        )}
                      </div>
                      {fromWeb && (
                        <div className="inline-flex items-center gap-1 text-[11px] text-sky-600 font-medium mt-0.5">
                          <Globe size={11} />
                          ออเดอร์ออนไลน์
                        </div>
                      )}
                    </td>

                    <td>
                      <span className={`bv2-status ${statusInfo.className}`}>
                        {statusInfo.label}
                      </span>
                      {order.isStockDeducted && statusInfo.key === 'paid' && (
                        <span className="text-[11.5px] text-slate-400 ml-1">• ตัดสต็อกแล้ว</span>
                      )}
                    </td>

                    <td className="text-right font-semibold text-slate-900 bv2-num whitespace-nowrap">
                      ฿ {formatMoney(netTotal)}
                    </td>

                    <td className="text-slate-600 bv2-num whitespace-nowrap">
                      {dateLabel}
                    </td>

                    <td>
                      <div className="text-slate-800">{shippingLabel}</div>
                      {refText && (
                        <div className="text-[11.5px] text-slate-400 bv2-num">{refText}</div>
                      )}
                    </td>

                    <td>
                      <div className="font-medium text-slate-900 max-w-[240px] truncate">
                        {customerName}
                      </div>
                      <div className="text-[11.5px] text-slate-500 bv2-num">{customerPhone}</div>
                    </td>

                    <td className="text-slate-700 whitespace-nowrap">{bankLabel}</td>

                    <td>
                      {staffNick ? (
                        <span className="text-slate-700">{staffNick}</span>
                      ) : (
                        <span className="text-amber-600 font-medium text-[12.5px]">
                          ยังไม่ตรวจสอบ
                        </span>
                      )}
                    </td>

                    <td
                      className="text-right whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        className="bv2-btn bv2-btn-ghost bv2-btn-sm"
                        onClick={() => onSelectOrder(order)}
                        title="ดูตัวอย่างใบเสร็จ A5"
                      >
                        A5
                      </button>
                      <button
                        type="button"
                        className="bv2-btn bv2-btn-ghost-muted bv2-btn-sm"
                        onClick={() => onEditOrder(order)}
                        title="เปิดแก้ไขบิล"
                      >
                        แก้ไข
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
