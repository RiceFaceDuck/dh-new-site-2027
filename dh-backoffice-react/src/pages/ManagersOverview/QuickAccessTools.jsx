import { useState, useEffect, useMemo } from 'react';
import {
  Settings, History, Users, Calculator, Mail, Crown,
  Megaphone, Search, Code, ShieldCheck, AlertTriangle,
  ArrowRightLeft, HardHat, Code2, ShieldBan, CreditCard, CloudUpload,
  Box, LayoutTemplate, LinkIcon, ImageIcon, LayoutPanelTop, BookOpen, Tags, Gift, RefreshCcw, Wallet, Scan,
  Truck, Archive, ChevronRight, ChevronDown, ArrowUpRight, Sparkles, MessageSquare
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { menuConfigService } from '../../firebase/menuConfigService';
import { AVAILABLE_MENUS } from './components/MenuLayoutManager';
import WarrantyCheckModal from '../../components/common/WarrantyCheckModal';

const iconMap = {
  Settings, History, Users, Calculator, Mail, Crown,
  Megaphone, Search, Code, ShieldCheck, AlertTriangle,
  ArrowRightLeft, HardHat, Code2, ShieldBan, CreditCard, CloudUpload,
  Box, LayoutTemplate, LinkIcon, ImageIcon, LayoutPanelTop, BookOpen, Tags, Gift, RefreshCcw, Wallet, Scan,
  Truck, Archive, MessageSquare
};

// 🌟 4 เมนูด่วนสำคัญ (Spotlight Executive Modules)
const SPOTLIGHT_IDS = ['vip', 'staff', 'refund', 'pricing'];

// 🎨 3D Clay Cutout Icon พร้อม Fallback กลับไปใช้ Lucide อัตโนมัติถ้ายังไม่มีไฟล์ PNG
function Icon3D({ menuId, iconName, alt, className = 'w-12 h-12' }) {
  const [imgFailed, setImgFailed] = useState(false);

  if (imgFailed) {
    const FallbackIcon = iconMap[iconName] || Settings;
    return (
      <div className={`${className} rounded-[12px] bg-slate-100 text-blue-600 flex items-center justify-center shrink-0`}>
        <FallbackIcon className="w-6 h-6" />
      </div>
    );
  }

  return (
    <img
      src={`/assets/manager-icons/${menuId}.png`}
      alt={alt}
      loading="lazy"
      draggable={false}
      onError={() => setImgFailed(true)}
      className={`${className} object-contain shrink-0 select-none drop-shadow-[0_4px_8px_rgba(15,23,42,0.10)] transition-transform duration-300 group-hover:scale-108`}
    />
  );
}

/**
 * 🛠️ ส่วนแผงเครื่องมือควบคุม (Quick Access Tools) แบบ Dynamic Layout + Formal Bright 3D
 */
const QuickAccessTools = ({
  searchQuery = '',
  onNavigatePricing,
  onNavigateStaff,
  onNavigateHistory,
  onOpenEmailSetup,
  onOpenDrivePanel,
  onOpenVipModal,
  onNavigateAds,
  onNavigateCredit,
  onOpenScannerModal,
  pendingStaffCount,
  refreshTrigger
}) => {
  const [layout, setLayout] = useState({ zones: [] });
  const [isLoading, setIsLoading] = useState(true);
  const [activeZoneId, setActiveZoneId] = useState('all');
  const [showComingSoon, setShowComingSoon] = useState(false);
  const [isWarrantyModalOpen, setIsWarrantyModalOpen] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchLayout = async () => {
      setIsLoading(true);
      const data = await menuConfigService.getMenuLayout(!!refreshTrigger);

      // 🛡️ Automatic Fallback Guard: Guarantee 'payment' is always rendered
      if (data?.zones && !data.zones.some((z) => z.menuIds && z.menuIds.includes('payment'))) {
        const targetZone =
          data.zones.find((z) => z.id === 'zone-3' || z.title?.includes('การตลาด') || z.title?.includes('ขาย')) ||
          data.zones.find((z) => z.id === 'zone-5' || z.title?.includes('หน้าบ้าน')) ||
          data.zones[0];
        if (targetZone) {
          targetZone.menuIds = [...(targetZone.menuIds || []), 'payment'];
        }
      }

      // 🛡️ Automatic Fallback Guard: Guarantee 'info_help' is shown in zone-5
      if (data?.zones && !data.zones.some((z) => z.menuIds && z.menuIds.includes('info_help'))) {
        const zone5 = data.zones.find((z) => z.id === 'zone-5' || z.title?.includes('หน้าบ้าน')) || data.zones[0];
        if (zone5) {
          const nextIds = [...(zone5.menuIds || [])];
          const footerIdx = nextIds.indexOf('footer');
          if (footerIdx >= 0) {
            nextIds.splice(footerIdx + 1, 0, 'info_help');
          } else {
            nextIds.push('info_help');
          }
          zone5.menuIds = nextIds;
        }
      }

      // 🛡️ Automatic Fallback Guard: Guarantee 'guides_cms' is shown in zone-5
      if (data?.zones && !data.zones.some((z) => z.menuIds && z.menuIds.includes('guides_cms'))) {
        const zone5 = data.zones.find((z) => z.id === 'zone-5' || z.title?.includes('หน้าบ้าน')) || data.zones[0];
        if (zone5) {
          const nextIds = [...(zone5.menuIds || [])];
          const infoIdx = nextIds.indexOf('info_help');
          if (infoIdx >= 0) {
            nextIds.splice(infoIdx + 1, 0, 'guides_cms');
          } else {
            nextIds.push('guides_cms');
          }
          zone5.menuIds = nextIds;
        }
      }

      // 🛡️ Automatic Fallback Guard: Guarantee 'community_mod' is shown in zone-5
      if (data?.zones && !data.zones.some((z) => z.menuIds && z.menuIds.includes('community_mod'))) {
        const zone5 = data.zones.find((z) => z.id === 'zone-5' || z.title?.includes('หน้าบ้าน')) || data.zones[0];
        if (zone5) {
          const nextIds = [...(zone5.menuIds || [])];
          const guidesIdx = nextIds.indexOf('guides_cms');
          if (guidesIdx >= 0) {
            nextIds.splice(guidesIdx + 1, 0, 'community_mod');
          } else {
            nextIds.push('community_mod');
          }
          zone5.menuIds = nextIds;
        }
      }

      setLayout(data || { zones: [] });
      setIsLoading(false);
    };
    fetchLayout();
  }, [refreshTrigger]);

  const getClickHandler = (menuId) => {
    switch (menuId) {
      case 'vip': return onOpenVipModal;
      case 'staff': return onNavigateStaff;
      case 'rbac': return () => navigate('/managers/rbac');
      case 'pricing': return onNavigatePricing;
      case 'history': return onNavigateHistory;
      case 'email': return onOpenEmailSetup;
      case 'drive': return onOpenDrivePanel;
      case 'ads': return onNavigateAds;
      case 'credit': return onNavigateCredit;
      case 'promotions': return () => navigate('/managers/promotions');
      case 'freebie': return () => navigate('/managers/freebie');
      case 'refund': return () => navigate('/managers/refund');
      case 'shipping': return () => navigate('/managers/shipping');
      case 'payment': return () => navigate('/managers/payment');
      case 'inventory_adjustment': return () => navigate('/managers/inventory-adjustment');
      case 'core_settings': return () => navigate('/managers/core-settings');
      case 'role_tier': return () => navigate('/managers/role-tier');
      case 'buffer': return () => navigate('/managers/buffer');
      case 'category': return () => navigate('/managers/category');
      case 'regex': return () => navigate('/managers/regex');
      case 'warranty': return () => navigate('/managers/warranty');
      case 'ads_config': return () => navigate('/managers/ads-config');
      case 'theme': return () => navigate('/managers/theme');
      case 'footer': return () => navigate('/managers/footer-settings');
      case 'info_help': return () => navigate('/managers/info-help');
      case 'guides_cms': return () => navigate('/managers/guides');
      case 'community_mod': return () => navigate('/managers/community');
      case 'privacy': return () => navigate('/managers/privacy-cookies');
      case 'redirect': return () => navigate('/managers/redirect');
      case 'scanner': return onOpenScannerModal;
      case 'data_repair': return () => navigate('/managers/data-repair');
      case 'warranty_checker': return () => setIsWarrantyModalOpen(true);
      case 'yearly_archive': return () => navigate('/managers/yearly-archive');
      default: return undefined;
    }
  };

  const getBadge = (menuId) => {
    if (menuId === 'staff') return pendingStaffCount;
    return 0;
  };

  // แยกเมนูใช้งานจริง vs รอพัฒนา
  const { activeZones, comingSoonMenus, totalActiveCount } = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const comingSoonList = [];
    const seenComingSoon = new Set();
    let count = 0;

    const zones = (layout.zones || [])
      .filter((z) => activeZoneId === 'all' || z.id === activeZoneId)
      .map((zone) => {
        const items = [];
        (zone.menuIds || []).forEach((menuId) => {
          const def = AVAILABLE_MENUS[menuId];
          if (!def) return;

          if (def.isComingSoon) {
            if (!seenComingSoon.has(menuId)) {
              seenComingSoon.add(menuId);
              comingSoonList.push({ id: menuId, ...def });
            }
            return;
          }

          const matchesSearch =
            !q ||
            def.title.toLowerCase().includes(q) ||
            def.subtitle.toLowerCase().includes(q) ||
            menuId.toLowerCase().includes(q);

          if (!matchesSearch) return;

          // ซ่อนตัวที่อยู่บน Spotlight ตอนแสดงหน้า "ทั้งหมด" และไม่ได้ค้นหา เพื่อไม่ซ้ำซ้อน
          if (activeZoneId === 'all' && !q && SPOTLIGHT_IDS.includes(menuId)) {
            count += 1;
            return;
          }

          count += 1;
          items.push({ id: menuId, ...def });
        });
        return { ...zone, items };
      })
      .filter((z) => z.items.length > 0);

    return { activeZones: zones, comingSoonMenus: comingSoonList, totalActiveCount: count };
  }, [layout.zones, activeZoneId, searchQuery]);

  const showSpotlight = activeZoneId === 'all' && !searchQuery.trim();
  const spotlightItems = useMemo(
    () =>
      SPOTLIGHT_IDS.map((id) => (AVAILABLE_MENUS[id] ? { id, ...AVAILABLE_MENUS[id] } : null)).filter(Boolean),
    []
  );

  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center font-semibold text-sm text-slate-400">
        กำลังโหลดแผงเมนู...
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Category Tabs Bar (แสดงครบทุกแท็บแบบ Wrap ไม่ตัดขอบ) */}
      <div className="px-5 py-2.5 bg-white/95 dark:bg-slate-900 border-b border-slate-200/80 dark:border-slate-800 shrink-0">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={() => setActiveZoneId('all')}
            className={`px-3 py-1.5 rounded-[10px] text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
              activeZoneId === 'all'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            ทั้งหมด
          </button>
          {(layout.zones || []).map((zone) => {
            if (!zone.menuIds || zone.menuIds.length === 0) return null;
            const isActive = activeZoneId === zone.id;
            return (
              <button
                key={zone.id}
                onClick={() => setActiveZoneId(zone.id)}
                className={`px-3 py-1.5 rounded-[10px] text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                  isActive
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                {zone.title}
              </button>
            );
          })}
        </div>
      </div>

      {/* Scrollable Content */}
      <div className="flex-1 overflow-y-auto mac-scrollbar scroll-smooth p-5 space-y-6">
        {/* 🌟 HERO: 4 Spotlight Modules */}
        {showSpotlight && spotlightItems.length > 0 && (
          <div>
            <div className="flex items-center justify-between mb-3 px-0.5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                เมนูด่วนสำคัญ
              </h2>
              <span className="text-[11px] font-medium text-slate-400">
                {totalActiveCount} เมนูพร้อมใช้งาน
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {spotlightItems.map((item) => {
                const badge = getBadge(item.id);
                return (
                  <button
                    key={item.id}
                    onClick={getClickHandler(item.id)}
                    className="group relative overflow-hidden rounded-[16px] p-4 text-left bg-white dark:bg-slate-800 border border-white dark:border-slate-700 shadow-[0_10px_24px_-6px_rgba(15,23,42,0.12),0_2px_6px_-2px_rgba(15,23,42,0.06)] hover:shadow-[0_18px_34px_-8px_rgba(37,99,235,0.20)] hover:border-blue-200/80 hover:-translate-y-0.5 transition-all duration-300 cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-2 mb-3.5">
                      <Icon3D menuId={item.id} iconName={item.iconName} alt={item.title} className="w-14 h-14" />
                      {badge > 0 ? (
                        <span className="px-2 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-bold">
                          {badge} รอตรวจ
                        </span>
                      ) : (
                        <ArrowUpRight className="w-4 h-4 text-slate-300 group-hover:text-blue-600 transition-colors" />
                      )}
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-blue-700 transition-colors">
                      {item.title}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {item.subtitle}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* 🎨 Dynamic Zones & Menu Tiles */}
        {activeZones.length === 0 && !showSpotlight ? (
          <div className="py-16 text-center">
            <Search className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              ไม่พบเมนูที่ค้นหา &ldquo;{searchQuery}&rdquo;
            </p>
            <p className="text-xs text-slate-400 mt-1">ลองพิมพ์คำอื่น หรือเปลี่ยนแท็บหมวดหมู่</p>
          </div>
        ) : (
          activeZones.map((zone) => (
            <div key={zone.id}>
              <div className="flex items-center justify-between mb-3 px-0.5">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  {zone.title}
                </h2>
                <span className="text-[11px] font-semibold text-slate-400">{zone.items.length}</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 2xl:grid-cols-3 gap-3">
                {zone.items.map((item) => {
                  const badge = getBadge(item.id);
                  const clickHandler = getClickHandler(item.id);
                  const isDisabled = !clickHandler;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={isDisabled}
                      onClick={clickHandler}
                      className={`group relative overflow-hidden flex items-center gap-3.5 p-3.5 rounded-[14px] text-left bg-white dark:bg-slate-800 border border-slate-200/60 dark:border-slate-700 shadow-[0_4px_12px_-3px_rgba(15,23,42,0.09),0_1px_3px_rgba(15,23,42,0.05)] transition-all duration-250 ${
                        isDisabled
                          ? 'opacity-75 cursor-default'
                          : 'hover:shadow-[0_14px_26px_-8px_rgba(37,99,235,0.18)] hover:border-blue-300 hover:-translate-y-0.5 cursor-pointer'
                      }`}
                    >
                      <Icon3D menuId={item.id} iconName={item.iconName} alt={item.title} className="w-12 h-12" />

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className={`text-[13px] font-bold text-slate-800 dark:text-white truncate transition-colors ${!isDisabled ? 'group-hover:text-blue-700' : ''}`}>
                            {item.title}
                          </span>
                          {badge > 0 && (
                            <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-bold leading-none">
                              {badge}
                            </span>
                          )}
                          {isDisabled && (
                            <span className="px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-500 text-[10px] font-semibold leading-none shrink-0">
                              เร็วๆ นี้
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          {item.subtitle}
                        </p>
                      </div>

                      {!isDisabled && (
                        <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-blue-600 group-hover:translate-x-0.5 transition-all shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))
        )}

        {/* Collapsible Coming Soon Section */}
        {comingSoonMenus.length > 0 && !searchQuery.trim() && (
          <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800">
            <button
              onClick={() => setShowComingSoon((v) => !v)}
              className="flex items-center justify-between w-full px-3 py-2.5 rounded-[12px] text-xs font-semibold text-slate-500 hover:bg-white/70 hover:text-slate-800 transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <Sparkles className="w-3.5 h-3.5 text-slate-400" />
                ฟีเจอร์ที่อยู่ระหว่างพัฒนา ({comingSoonMenus.length} รายการ)
              </span>
              <ChevronDown className={`w-4 h-4 transition-transform ${showComingSoon ? 'rotate-180' : ''}`} />
            </button>

            {showComingSoon && (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 mt-2.5">
                {comingSoonMenus.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center gap-3 p-3 rounded-[12px] bg-white/60 dark:bg-slate-800/60 text-slate-500 border border-slate-200/60"
                  >
                    <img
                      src="/assets/manager-icons/coming_soon.png"
                      alt={item.title}
                      className="w-9 h-9 object-contain opacity-60 grayscale-25 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-600 dark:text-slate-300 truncate">{item.title}</div>
                      <div className="text-[11px] text-slate-400 truncate">{item.subtitle}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <WarrantyCheckModal
        isOpen={isWarrantyModalOpen}
        onClose={() => setIsWarrantyModalOpen(false)}
      />
    </div>
  );
};

export default QuickAccessTools;
