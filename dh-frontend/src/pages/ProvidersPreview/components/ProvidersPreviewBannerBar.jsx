import { Link } from 'react-router-dom';
import { ArrowLeft, Home } from 'lucide-react';

const ProvidersPreviewBannerBar = () => {
  return (
    <div
      role="status"
      aria-label="แถบสถานะตัวอย่างหน้าค้นหาช่าง"
      className="bg-[#22262E] text-stone-200 border border-white/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_6px_16px_-8px_rgba(17,20,26,0.3)] rounded-md px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs mb-4"
    >
      <div className="flex items-center gap-2 min-w-0">
        <span className="bg-[#EA580C] text-white px-1.5 py-0.5 rounded-xs font-heading text-[10px] font-bold tracking-wider shrink-0">
          PREVIEW
        </span>
        <span className="leading-snug text-stone-200">
          ตัวอย่างหน้าค้นหาช่างโฉมใหม่ (แยกจากหน้าจริง — ใช้ข้อมูลร้านและ GPS จริงในระบบ)
        </span>
      </div>
      <div className="flex items-center gap-3 shrink-0">
        <Link
          to="/dev-preview/home-redesign"
          className="inline-flex items-center gap-1 font-heading font-medium text-stone-300 hover:text-white hover:underline whitespace-nowrap"
        >
          <Home size={13} />
          <span>ดูหน้าแรก Preview</span>
        </Link>
        <Link
          to="/providers"
          className="inline-flex items-center gap-1 font-heading font-semibold text-[#FDBA74] hover:text-white hover:underline whitespace-nowrap"
        >
          <ArrowLeft size={13} />
          <span>เปรียบเทียบหน้าเดิม (/providers)</span>
        </Link>
      </div>
    </div>
  );
};

export default ProvidersPreviewBannerBar;
