import { Link } from 'react-router-dom';
import { ArrowRight, MapPin, Navigation } from 'lucide-react';
import { PROVIDER_SERVICE_FILTERS } from '../../Providers/hooks/useProvidersList';
import HomePreviewPartnerCard from './HomePreviewPartnerCard';

const HomeProvidersHub = ({ partnersState }) => {
  const {
    isActive,
    loading,
    locating,
    userLocation,
    requestLocation,
    selectedService,
    setSelectedService,
    serviceCounts,
    visiblePartners,
    allPartnersCount,
    resetFilter
  } = partnersState;

  if (!loading && !isActive) {
    return null;
  }

  return (
    <section aria-label="ค้นหาช่างและร้านซ่อมใกล้คุณ" className="w-full">
      {/* Header + Controls */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 mb-3">
        <div>
          <h2 className="font-heading text-lg md:text-xl font-bold text-slate-900 leading-tight">
            ค้นหาช่างและร้านซ่อมใกล้คุณ
          </h2>
          <p className="text-xs md:text-[13px] text-slate-500 font-light mt-0.5">
            กรองตามอาการซ่อมหรือกดเปิด GPS เพื่อเรียงร้านที่ใกล้คุณที่สุด
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={requestLocation}
            disabled={locating}
            aria-pressed={Boolean(userLocation)}
            className={`inline-flex items-center justify-center gap-1.5 min-h-[40px] sm:min-h-[38px] px-3.5 rounded-md font-heading text-xs sm:text-[13px] font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
              userLocation
                ? 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]'
                : 'bg-[#FFF4ED] text-[#9A3412] border-[#FDBA74]/70 hover:bg-[#FFE8D6]'
            }`}
          >
            {userLocation ? (
              <>
                <MapPin size={14} className="shrink-0" />
                <span>เรียงตามระยะทางแล้ว</span>
              </>
            ) : (
              <>
                <Navigation size={14} className="shrink-0" />
                <span>{locating ? 'กำลังค้นหาพิกัด...' : 'เรียงตามร้านใกล้ฉัน'}</span>
              </>
            )}
          </button>

          <Link
            to="/providers"
            className="group inline-flex items-center justify-center gap-1.5 min-h-[40px] sm:min-h-[38px] px-3.5 bg-[#FAF9F7] hover:border-[#EA580C]/40 text-[#1C1917] hover:text-[#C2410C] font-heading font-medium text-xs sm:text-[13px] rounded-md border border-[#1C1917]/[0.10] shadow-[inset_0_1px_0_rgba(255,255,255,1),0_3px_8px_-3px_rgba(28,25,23,0.12)] transition-colors whitespace-nowrap"
          >
            <span>
              ดูช่างทั้งหมด{allPartnersCount > 0 ? ` (${allPartnersCount})` : ''}
            </span>
            <ArrowRight
              size={14}
              className="text-[#EA580C] group-hover:translate-x-0.5 transition-transform"
            />
          </Link>
        </div>
      </div>

      {/* Quick Service Filter Chips */}
      <div
        role="group"
        aria-label="กรองร้านซ่อมตามประเภทบริการ"
        className="flex items-center gap-1.5 overflow-x-auto sm:flex-wrap hide-scrollbar py-1 mb-3.5"
      >
        {PROVIDER_SERVICE_FILTERS.map((filter) => {
          const active = selectedService === filter.id;
          const count = serviceCounts[filter.id];
          return (
            <button
              key={filter.id}
              type="button"
              aria-pressed={active}
              onClick={() => setSelectedService(filter.id)}
              className={`inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-md border text-xs whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                active
                  ? 'bg-[#23272E] text-white border-[#23272E] font-medium shadow-sm'
                  : 'bg-[#FAF9F7] text-stone-700 border-[#1C1917]/[0.10] hover:border-[#EA580C]/40 hover:text-[#C2410C]'
              }`}
            >
              <span>{filter.label}</span>
              {typeof count === 'number' && !loading && (
                <span
                  className={`font-heading text-[11px] px-1.5 py-0.2 rounded-xs ${
                    active ? 'bg-white/20 text-slate-100' : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 md:gap-3.5 animate-pulse">
          {[...Array(3)].map((_, i) => (
            <div
              key={i}
              className="bg-white rounded-md border border-slate-200 overflow-hidden flex min-h-[132px] shadow-xs"
            >
              <div className="w-[100px] sm:w-[116px] bg-slate-200 shrink-0" />
              <div className="flex-1 min-w-0 p-3 flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="h-4 bg-slate-200 rounded-sm w-3/4" />
                  <div className="h-3 bg-slate-100 rounded-sm w-full" />
                </div>
                <div className="flex items-center justify-between pt-2">
                  <div className="h-5 bg-slate-100 rounded-sm w-20" />
                  <div className="h-7 bg-slate-200 rounded-sm w-20" />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : visiblePartners.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 md:gap-3.5 items-stretch">
          {visiblePartners.map((partner) => (
            <HomePreviewPartnerCard
              key={partner.id || partner.userId}
              partner={partner}
            />
          ))}
        </div>
      ) : (
        <div className="bg-white p-6 rounded-md text-center border border-dashed border-slate-300 flex flex-col items-center gap-2.5">
          <p className="text-sm text-slate-600">
            ไม่พบร้านซ่อมในหมวดบริการที่เลือกในขณะนี้
          </p>
          {selectedService !== 'all' ? (
            <button
              type="button"
              onClick={resetFilter}
              className="min-h-[38px] px-4 rounded-md bg-[#23272E] hover:bg-[#EA580C] text-white font-heading text-xs font-semibold transition-colors cursor-pointer"
            >
              แสดงร้านทั้งหมด
            </button>
          ) : null}
        </div>
      )}
    </section>
  );
};

export default HomeProvidersHub;
