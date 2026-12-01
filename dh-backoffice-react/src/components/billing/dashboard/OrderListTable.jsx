import React, { useState, useEffect, useMemo } from 'react';
import { Search, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, ArrowUp, ArrowDown, ArrowUpDown } from 'lucide-react';
import { TableVirtuoso } from 'react-virtuoso';
import OrderTableRow from './OrderTableRow';

const getOrderTimestamp = (order) => {
    const src = order?.createdAt || order?.updatedAt || order?.date;
    if (!src) return 0;
    if (typeof src.toDate === 'function') return src.toDate().getTime();
    if (typeof src.seconds === 'number') return src.seconds * 1000;
    const ms = new Date(src).getTime();
    return Number.isNaN(ms) ? 0 : ms;
};

export default function OrderListTable({ orders, rawOrdersCount, loading, isSearching, limitAmount, setLimitAmount, setSelectedOrder }) {
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(21);
    const [sortConfig, setSortConfig] = useState({ key: 'createdAt', dir: 'desc' });

    const handleToggleSort = (key) => {
        setSortConfig(prev => (
            prev.key === key
                ? { key, dir: prev.dir === 'desc' ? 'asc' : 'desc' }
                : { key, dir: 'desc' }
        ));
        setCurrentPage(1);
    };

    const sortedOrders = useMemo(() => {
        if (!Array.isArray(orders) || orders.length <= 1) return orders || [];
        const mult = sortConfig.dir === 'asc' ? 1 : -1;
        return [...orders].sort((a, b) => {
            if (sortConfig.key === 'orderId') {
                const idA = String(a?.orderId || a?.id || '');
                const idB = String(b?.orderId || b?.id || '');
                return idA.localeCompare(idB, undefined, { numeric: true, sensitivity: 'base' }) * mult;
            }
            const tA = getOrderTimestamp(a);
            const tB = getOrderTimestamp(b);
            if (tA !== tB) return (tA - tB) * mult;
            return String(a?.orderId || '').localeCompare(String(b?.orderId || ''), undefined, { numeric: true }) * mult;
        });
    }, [orders, sortConfig]);

    const renderSortIcon = (key) => {
        if (sortConfig.key !== key) return <ArrowUpDown size={11} className="opacity-50" />;
        return sortConfig.dir === 'asc' ? <ArrowUp size={11} className="text-amber-300" /> : <ArrowDown size={11} className="text-amber-300" />;
    };

    // 🚀 Performance Optimization: Memoize Table Components to prevent full unmount on re-render
    const virtuosoComponents = React.useMemo(() => ({
        Table: ({ style, ...props }) => <table {...props} style={style} className="w-full text-left border-collapse" />,
        TableHead: React.forwardRef((props, ref) => <thead {...props} ref={ref} className="bg-(--dh-text-main) sticky top-0 z-20 shadow-md" />),
        TableBody: React.forwardRef((props, ref) => <tbody {...props} ref={ref} />),
        TableRow: (props) => {
            const order = props.item;
            if (!order) return <tr {...props} />;
            const itemIndex = props['data-item-index'];
            const isEven = typeof itemIndex === 'number' ? (itemIndex % 2 === 0) : null;

            // 🎨 Corporate Navy & Crisp White: Row 0 is Crisp White, Row 1 is Soft Cool Slate
            const stripeBg = isEven !== null
                ? (isEven ? 'bg-white dark:bg-slate-900' : 'bg-[#F4F6F9] dark:bg-slate-800/50')
                : 'odd:bg-white even:bg-[#F4F6F9] dark:odd:bg-slate-900 dark:even:bg-slate-800/50';

            return (
                <tr 
                    {...props}
                    onClick={() => setSelectedOrder(order)} 
                    className={`group ${stripeBg} hover:bg-blue-50/70 dark:hover:bg-slate-700/60 border-b border-slate-200/75 dark:border-slate-800/80 transition-colors duration-150 cursor-pointer ${props.className || ''}`}
                />
            );
        },
        EmptyPlaceholder: () => (
            <tbody>
                <tr>
                    <td colSpan="7" className="p-16 text-center text-(--dh-text-muted)">
                        <div className="flex flex-col items-center justify-center gap-4">
                            <div className="w-16 h-16 bg-(--dh-bg-base) rounded-full flex items-center justify-center shadow-inner dh-inner-shadow">
                                <Search className="opacity-40" size={32}/>
                            </div>
                            <div className="text-center">
                                <span className="font-black text-lg block dh-text-glow">ไม่พบข้อมูลบิล</span>
                            </div>
                        </div>
                    </td>
                </tr>
            </tbody>
        )
    }), [setSelectedOrder]);

    // Reset to page 1 only when search toggles (preserve current page when loading more items)
    useEffect(() => {
        setCurrentPage(1);
    }, [isSearching]);

    const totalItems = sortedOrders.length;
    const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
    const validPage = Math.min(Math.max(1, currentPage), totalPages);
    const effectiveRawCount = typeof rawOrdersCount === 'number' ? rawOrdersCount : sortedOrders.length;
    const hasMoreFromServer = !isSearching && effectiveRawCount >= limitAmount && typeof setLimitAmount === 'function';

    const startIndex = (validPage - 1) * pageSize;
    const endIndex = Math.min(startIndex + pageSize, totalItems);
    const paginatedOrders = sortedOrders.slice(startIndex, endIndex);

    const handleNextPage = () => {
        if (validPage < totalPages) {
            setCurrentPage(prev => prev + 1);
        } else if (hasMoreFromServer) {
            setLimitAmount(prev => prev + 100);
            setCurrentPage(prev => prev + 1);
        }
    };

    const handlePrevPage = () => {
        setCurrentPage(prev => Math.max(1, prev - 1));
    };

    return (
        <div className="flex flex-col flex-1 w-full h-full min-h-[300px] relative z-0 bg-(--dh-bg-surface) overflow-hidden">
            <div className="flex-1 w-full h-full relative overflow-hidden">
                {((loading || isSearching) && orders.length === 0) ? (
                    <table className="w-full text-left border-collapse">
                        <thead className="bg-(--dh-text-main) sticky top-0 z-20 shadow-md">
                            <tr className="border-b-4 border-(--dh-accent) text-(--dh-bg-base)">
                                <th className="py-3 px-6 text-[12px] font-black uppercase tracking-wider w-[18%]">เลขที่บิล / วันที่</th>
                                <th className="py-3 px-4 text-[12px] font-black uppercase tracking-wider text-center w-[12%]">สถานะ</th>
                                <th className="py-3 px-4 text-[12px] font-black uppercase tracking-wider w-[20%]">ชื่อร้าน / ลูกค้า</th>
                                <th className="py-3 px-4 text-[12px] font-black uppercase tracking-wider w-[13%]">เจ้าหน้าที่</th>
                                <th className="py-3 px-4 text-[12px] font-black uppercase tracking-wider w-[12%]">การจัดส่ง</th>
                                <th className="py-3 px-4 text-[12px] font-black uppercase tracking-wider w-[13%]">บริการหลังการขาย</th>
                                <th className="py-3 px-6 text-[12px] font-black uppercase tracking-wider text-right w-[12%]">ยอดสุทธิ (NET)</th>
                            </tr>
                        </thead>
                        <tbody>
                            {Array.from({ length: 5 }).map((_, idx) => (
                                <tr key={`skeleton-${idx}`} className={`border-b border-slate-200/75 dark:border-slate-800/80 ${idx % 2 === 0 ? 'bg-white dark:bg-slate-900' : 'bg-[#F4F6F9] dark:bg-slate-800/50'} animate-pulse`}>
                                    <td className="py-4 px-6"><div className="h-4 bg-(--dh-border) rounded-sm w-3/4 mb-2"></div><div className="h-3 bg-(--dh-border)/50 rounded-sm w-1/2"></div></td>
                                    <td className="py-4 px-4 text-center"><div className="h-6 bg-(--dh-border) rounded-full w-20 mx-auto"></div></td>
                                    <td className="py-4 px-4"><div className="h-4 bg-(--dh-border) rounded-sm w-full mb-2"></div><div className="h-3 bg-(--dh-border)/50 rounded-sm w-1/3"></div></td>
                                    <td className="py-4 px-4"><div className="h-4 bg-(--dh-border) rounded-sm w-2/3"></div></td>
                                    <td className="py-4 px-4"><div className="h-4 bg-(--dh-border) rounded-sm w-2/3"></div></td>
                                    <td className="py-4 px-4"><div className="h-4 bg-(--dh-border) rounded-sm w-2/3"></div></td>
                                    <td className="py-4 px-6 text-right"><div className="h-5 bg-(--dh-border) rounded-sm w-1/2 ml-auto"></div></td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                ) : (
                    <TableVirtuoso
                        data={paginatedOrders}
                        className="custom-scrollbar w-full h-full flex-1"
                        components={virtuosoComponents}
                        fixedHeaderContent={() => (
                            <tr className="border-b-4 border-(--dh-accent) text-(--dh-bg-base)">
                                <th className="py-3 px-6 text-[12px] font-black uppercase tracking-wider w-[18%]">
                                    <div className="inline-flex items-center gap-1.5">
                                        <button
                                            type="button"
                                            onClick={() => handleToggleSort('orderId')}
                                            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-xs transition-colors hover:bg-white/15 cursor-pointer ${sortConfig.key === 'orderId' ? 'bg-white/15 text-amber-200' : ''}`}
                                            title="คลิกเพื่อจัดเรียงตามเลขที่บิล"
                                        >
                                            <span>เลขที่บิล</span>
                                            {renderSortIcon('orderId')}
                                        </button>
                                        <span className="opacity-40">/</span>
                                        <button
                                            type="button"
                                            onClick={() => handleToggleSort('createdAt')}
                                            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-xs transition-colors hover:bg-white/15 cursor-pointer ${sortConfig.key === 'createdAt' ? 'bg-white/15 text-amber-200' : ''}`}
                                            title="คลิกเพื่อจัดเรียงตามวันที่"
                                        >
                                            <span>วันที่</span>
                                            {renderSortIcon('createdAt')}
                                        </button>
                                    </div>
                                </th>
                                <th className="py-3 px-4 text-[12px] font-black uppercase tracking-wider text-center w-[12%]">สถานะ</th>
                                <th className="py-3 px-4 text-[12px] font-black uppercase tracking-wider w-[20%]">ชื่อร้าน / ลูกค้า</th>
                                <th className="py-3 px-4 text-[12px] font-black uppercase tracking-wider w-[13%]">เจ้าหน้าที่</th>
                                <th className="py-3 px-4 text-[12px] font-black uppercase tracking-wider w-[12%]">การจัดส่ง</th>
                                <th className="py-3 px-4 text-[12px] font-black uppercase tracking-wider w-[13%]">บริการหลังการขาย</th>
                                <th className="py-3 px-6 text-[12px] font-black uppercase tracking-wider text-right w-[12%]">ยอดสุทธิ (NET)</th>
                            </tr>
                        )}
                        itemContent={(index, order) => (
                            <OrderTableRow 
                                order={order} 
                                setSelectedOrder={setSelectedOrder} 
                            />
                        )}
                    />
                )}
            </div>

            {/* 📄 Pagination Bar (แถบเปลี่ยนหน้า 21 รายการ/หน้า) */}
            {!loading && totalItems > 0 && (
                <div className="pl-6 pr-20 py-2.5 bg-(--dh-bg-base) border-t border-(--dh-border) flex flex-wrap items-center justify-between gap-3 shrink-0 text-sm shadow-xs relative z-10">
                    <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-(--dh-text-muted)">
                        <div>
                            แสดง <span className="text-(--dh-accent) font-bold">{totalItems === 0 ? 0 : startIndex + 1} - {endIndex}</span> จากทั้งหมด <span className="text-(--dh-text-main) font-bold">{totalItems.toLocaleString()}</span> รายการ
                        </div>
                        <div className="flex items-center gap-1.5 border-l border-(--dh-border) pl-4">
                            <span className="text-(--dh-text-muted) text-xs">แสดงหน้าละ:</span>
                            <select
                                value={pageSize}
                                onChange={e => {
                                    const newPageSize = Math.max(10, Number(e.target.value) || 10);
                                    setPageSize(newPageSize);
                                    setCurrentPage(1);
                                    if (newPageSize > limitAmount && typeof setLimitAmount === 'function') {
                                        setLimitAmount(newPageSize);
                                    }
                                }}
                                className="px-2 py-1 bg-(--dh-bg-surface) border border-(--dh-border) rounded-md text-xs font-bold text-(--dh-text-main) focus:outline-none focus:border-(--dh-accent) cursor-pointer"
                            >
                                <option value={21}>21 รายการ</option>
                                <option value={50}>50 รายการ</option>
                                <option value={100}>100 รายการ</option>
                                <option value={250}>250 รายการ</option>
                            </select>
                        </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                        <button
                            onClick={() => setCurrentPage(1)}
                            disabled={validPage <= 1}
                            className="px-2 py-1.5 bg-(--dh-bg-surface) border border-(--dh-border) hover:border-(--dh-accent) text-(--dh-text-main) hover:text-(--dh-accent) rounded-md font-bold text-xs flex items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed transition-all shadow-xs active:scale-95 cursor-pointer"
                            title="หน้าแรก"
                        >
                            <ChevronsLeft size={14} />
                        </button>

                        <button
                            onClick={handlePrevPage}
                            disabled={validPage <= 1}
                            className="px-3 py-1.5 bg-(--dh-bg-surface) border border-(--dh-border) hover:border-(--dh-accent) text-(--dh-text-main) hover:text-(--dh-accent) rounded-md font-bold text-xs flex items-center gap-1 disabled:opacity-40 disabled:cursor-not-allowed transition-all shadow-xs active:scale-95 cursor-pointer"
                            title="หน้าก่อนหน้า"
                        >
                            <ChevronLeft size={14} />
                            <span className="hidden sm:inline">ย้อนกลับ</span>
                        </button>

                        <div className="flex items-center gap-1 px-2 py-1 bg-(--dh-bg-surface) border border-(--dh-border) rounded-md text-xs font-bold text-(--dh-text-main)">
                            <span>หน้า</span>
                            <select
                                value={validPage}
                                onChange={e => setCurrentPage(Math.max(1, Number(e.target.value) || 1))}
                                className="bg-transparent border-none text-(--dh-accent) font-bold outline-none cursor-pointer appearance-none text-center px-1 hover:bg-(--dh-bg-base) rounded"
                            >
                                {Array.from({ length: totalPages || 1 }, (_, i) => i + 1).map(pageNum => (
                                    <option key={pageNum} value={pageNum}>{pageNum}</option>
                                ))}
                            </select>
                            <span>/ {totalPages}</span>
                        </div>

                        <button
                            onClick={handleNextPage}
                            disabled={validPage >= totalPages && !hasMoreFromServer}
                            className="px-3 py-1.5 bg-(--dh-bg-surface) border border-(--dh-border) hover:border-(--dh-accent) text-(--dh-text-main) hover:text-(--dh-accent) rounded-md font-bold text-xs flex items-center gap-1 disabled:opacity-40 disabled:cursor-not-allowed transition-all shadow-xs active:scale-95 cursor-pointer"
                            title="หน้าถัดไป"
                        >
                            <span className="hidden sm:inline">ถัดไป</span>
                            <ChevronRight size={14} />
                        </button>

                        <button
                            onClick={() => setCurrentPage(totalPages)}
                            disabled={validPage >= totalPages}
                            className="px-2 py-1.5 bg-(--dh-bg-surface) border border-(--dh-border) hover:border-(--dh-accent) text-(--dh-text-main) hover:text-(--dh-accent) rounded-md font-bold text-xs flex items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed transition-all shadow-xs active:scale-95 cursor-pointer"
                            title="หน้าสุดท้าย"
                        >
                            <ChevronsRight size={14} />
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
