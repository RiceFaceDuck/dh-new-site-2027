import { Link } from 'react-router-dom';
import { ChevronDown, Cpu, MapPin } from 'lucide-react';

const CategorySeoBox = ({ brandEntry, seoContent, canonicalCategory }) => {
  if (!brandEntry || !seoContent) return null;

  const series = Array.isArray(brandEntry.popularSeries) ? brandEntry.popularSeries : [];
  const faqs = Array.isArray(seoContent.faqs) ? seoContent.faqs : [];

  return (
    <section
      aria-label={`ข้อมูลและคำถามที่พบบ่อยเกี่ยวกับ ${seoContent.h1}`}
      className="mt-8 md:mt-10 bg-white border border-slate-200 rounded-md p-5 sm:p-6 space-y-5 shadow-2xs"
    >
      <div className="space-y-2">
        <h2 className="text-base sm:text-lg font-bold text-slate-900">
          วิธีเทียบสเปก{seoContent.h1}ให้เหมาะกับเครื่อง
        </h2>
        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
          {seoContent.directAnswer}
        </p>
      </div>

      {series.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <span className="text-xs font-semibold text-slate-500 mr-1">ซีรีส์ยอดนิยม:</span>
          {series.map((item) => (
            <span
              key={item}
              className="px-2.5 py-0.5 rounded-md text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200"
            >
              {item}
            </span>
          ))}
        </div>
      )}

      {faqs.length > 0 && (
        <div className="space-y-2 pt-2 border-t border-slate-100">
          <h3 className="text-sm font-bold text-slate-800">คำถามที่พบบ่อย</h3>
          <div className="divide-y divide-slate-100">
            {faqs.map((faq, idx) => (
              <details key={idx} className="group py-2.5">
                <summary className="flex items-center justify-between gap-2 cursor-pointer list-none text-xs sm:text-sm font-semibold text-slate-800 hover:text-brand">
                  <span>{faq.question}</span>
                  <ChevronDown size={16} className="text-slate-400 shrink-0 transition-transform group-open:rotate-180" />
                </summary>
                <p className="mt-2 text-xs sm:text-sm text-slate-600 leading-relaxed">
                  {faq.answer}
                </p>
              </details>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2.5 pt-3 border-t border-slate-100">
        <Link
          to="/hardware-scanner"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs sm:text-sm font-semibold bg-slate-900 text-white hover:bg-slate-800 transition-colors"
        >
          <Cpu size={15} />
          <span>สแกนเช็กรุ่นฟรี</span>
        </Link>
        <Link
          to="/providers"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs sm:text-sm font-semibold bg-slate-50 text-slate-800 border border-slate-200 hover:bg-slate-100 transition-colors"
        >
          <MapPin size={15} />
          <span>ค้นหาร้านซ่อมคอมใกล้ฉัน</span>
        </Link>
        {canonicalCategory && (
          <Link
            to={`/category/${encodeURIComponent(canonicalCategory)}`}
            className="text-xs sm:text-sm font-medium text-brand hover:underline ml-auto"
          >
            ดูทุกยี่ห้อในหมวดนี้
          </Link>
        )}
      </div>
    </section>
  );
};

export default CategorySeoBox;
