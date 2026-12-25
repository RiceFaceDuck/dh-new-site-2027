import { useEffect } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link, useNavigate } from 'react-router-dom';
import { FileQuestion, Home, Search, Wrench, ArrowLeft } from 'lucide-react';

const NOT_FOUND_TITLE = 'ไม่พบหน้าที่ต้องการ (404) | DH-Servicehub';

const PORCELAIN_CARD_CLASS =
  'bg-white border border-[#D8D2C8] border-b-[4px] border-b-[#C6BEB2] rounded-[10px] overflow-hidden shadow-[inset_0_1px_0_rgba(255,255,255,1),0_10px_22px_-12px_rgba(28,25,23,0.16),0_2px_6px_-1px_rgba(28,25,23,0.06)]';

const NotFound = () => {
  const navigate = useNavigate();

  useEffect(() => {
    if (typeof document === 'undefined' || !document.head) return undefined;

    const prevTitle = document.title;
    document.title = NOT_FOUND_TITLE;

    // Strip any inherited static homepage <link rel="canonical"> so 404 routes never act as Soft 404s.
    document.head.querySelectorAll('link[rel="canonical"]').forEach((el) => el.remove());

    let robotsMeta = document.head.querySelector('meta[name="robots"]');
    let prevRobotsContent = null;
    let createdRobots = false;

    if (robotsMeta) {
      prevRobotsContent = robotsMeta.getAttribute('content');
      robotsMeta.setAttribute('content', 'noindex, nofollow');
    } else {
      robotsMeta = document.createElement('meta');
      robotsMeta.setAttribute('name', 'robots');
      robotsMeta.setAttribute('content', 'noindex, nofollow');
      robotsMeta.setAttribute('data-notfound-robots', 'true');
      document.head.appendChild(robotsMeta);
      createdRobots = true;
    }

    return () => {
      if (createdRobots && robotsMeta?.isConnected) {
        robotsMeta.remove();
      } else if (robotsMeta?.isConnected) {
        if (prevRobotsContent !== null) {
          robotsMeta.setAttribute('content', prevRobotsContent);
        } else {
          robotsMeta.remove();
        }
      }
      if (document.title === NOT_FOUND_TITLE && prevTitle && prevTitle !== NOT_FOUND_TITLE) {
        document.title = prevTitle;
      }
    };
  }, []);

  return (
    <>
      <div
        aria-hidden="true"
        className="fixed inset-0 z-0 pointer-events-none"
        style={{
          backgroundColor: '#F1EFEA',
          backgroundImage: [
            'radial-gradient(ellipse 90% 45% at 50% 0%, rgba(255, 255, 255, 0.72) 0%, rgba(241, 239, 234, 0) 72%)',
            'linear-gradient(180deg, #F5F3EF 0%, #ECE9E2 100%)'
          ].join(', ')
        }}
      />

      <div className="relative z-10 w-full py-6">
        <Helmet>
          <title>{NOT_FOUND_TITLE}</title>
          <meta name="robots" content="noindex, nofollow" />
        </Helmet>

        <div
          className={`${PORCELAIN_CARD_CLASS} min-h-[58vh] py-14 px-6 flex flex-col items-center justify-center text-center`}
        >
          <div className="w-16 h-16 rounded-md bg-[#FAF9F7] border border-[#D8D2C8] flex items-center justify-center mb-4">
            <FileQuestion size={34} className="text-stone-400" />
          </div>

          <p className="text-xs font-semibold tracking-widest uppercase text-[#EA580C] mb-1">
            Error 404
          </p>

          <h1 className="font-heading text-xl sm:text-2xl font-bold mb-2 text-[#1C1917]">
            ไม่พบหน้าที่คุณกำลังค้นหา
          </h1>

          <p className="text-sm text-stone-500 mb-8 max-w-md leading-relaxed">
            ลิงก์นี้อาจถูกย้าย ลบไปแล้ว หรือพิมพ์ที่อยู่เว็บไม่ถูกต้อง
            <br />
            เลือกไปยังหน้าที่ต้องการด้านล่างได้เลยค่ะ
          </p>

          <div className="flex flex-wrap gap-3 justify-center">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="min-h-[44px] px-4 bg-white border border-[#D8D2C8] text-[#1C1917] font-heading text-sm font-semibold rounded-md hover:bg-[#FAF9F7] inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <ArrowLeft size={16} />
              ย้อนกลับ
            </button>

            <Link
              to="/"
              className="min-h-[44px] px-5 bg-[#23272E] hover:bg-[#EA580C] text-white font-heading text-sm font-semibold rounded-md inline-flex items-center gap-2 transition-colors"
            >
              <Home size={16} />
              กลับหน้าแรก
            </Link>

            <Link
              to="/categories"
              className="min-h-[44px] px-4 bg-white border border-[#D8D2C8] text-[#1C1917] font-heading text-sm font-semibold rounded-md hover:bg-[#FAF9F7] inline-flex items-center gap-2 transition-colors"
            >
              <Search size={16} />
              ดูหมวดหมู่อะไหล่
            </Link>

            <Link
              to="/providers"
              className="min-h-[44px] px-4 bg-white border border-[#D8D2C8] text-[#1C1917] font-heading text-sm font-semibold rounded-md hover:bg-[#FAF9F7] inline-flex items-center gap-2 transition-colors"
            >
              <Wrench size={16} />
              ค้นหาร้านซ่อมใกล้ฉัน
            </Link>
          </div>
        </div>
      </div>
    </>
  );
};

export default NotFound;
