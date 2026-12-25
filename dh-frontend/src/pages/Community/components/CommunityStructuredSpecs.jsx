import { Link } from 'react-router-dom';
import { Tag } from 'lucide-react';
import { getCategoryMeta } from '../../../utils/communitySchema';

const CommunityStructuredSpecs = ({ post, compact = false }) => {
  if (!post || !post.structuredData) return null;
  const meta = getCategoryMeta(post.categoryId);
  const data = post.structuredData;

  const entries = (meta.fields || [])
    .map((field) => ({
      ...field,
      value: data[field.key]
    }))
    .filter((item) => {
      if (Array.isArray(item.value)) return item.value.length > 0;
      return Boolean(String(item.value || '').trim());
    });

  if (entries.length === 0) return null;

  if (compact) {
    const nonTagEntries = entries.filter((e) => !e.isTags).slice(0, 3);
    const tagEntry = entries.find((e) => e.isTags);
    const tags = Array.isArray(tagEntry?.value) ? tagEntry.value.slice(0, 4) : [];

    return (
      <div className="bg-[#F5F3EF] border border-[#E6E1D8] rounded-md px-3 py-2.5 space-y-2">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
          {nonTagEntries.map((item) => (
            <div key={item.key} className="min-w-0">
              <span className="font-semibold text-[#1C1917]">{item.label}: </span>
              <span className="text-stone-700 line-clamp-1">
                {String(item.value).replace(/\n+/g, ' · ')}
              </span>
            </div>
          ))}
        </div>

        {tags.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[#E6E1D8]/80">
            <Tag size={12} className="text-[#C2410C] shrink-0" />
            {tags.map((tag) => (
              <Link
                key={tag}
                to={`/search?q=${encodeURIComponent(tag)}`}
                className="px-2 py-0.5 rounded-sm bg-white border border-slate-200 hover:border-[#C2410C] text-[11px] font-medium text-stone-700 hover:text-[#9A3412] transition-colors"
              >
                {tag}
              </Link>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <section
      aria-label="ข้อมูลโครงสร้างของโพสต์"
      className="bg-white border border-[#D8D2C8] border-l-4 border-l-[#C2410C] rounded-md p-4 space-y-3"
    >
      <div className="text-xs font-bold uppercase tracking-wide text-[#9A3412]">
        ข้อมูลสรุปหมวด: {meta.label}
      </div>

      <dl className="space-y-2.5 text-xs sm:text-sm">
        {entries.map((item) => (
          <div key={item.key} className="space-y-1">
            <dt className="font-heading font-bold text-[#1C1917]">{item.label}</dt>
            {item.isTags && Array.isArray(item.value) ? (
              <dd className="flex flex-wrap gap-1.5 pt-0.5">
                {item.value.map((tag) => (
                  <Link
                    key={tag}
                    to={`/search?q=${encodeURIComponent(tag)}`}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#FAF9F7] border border-slate-200 hover:border-[#C2410C] text-xs font-medium text-[#1C1917] hover:text-[#9A3412] transition-colors"
                  >
                    <Tag size={12} className="text-[#C2410C]" />
                    <span>{tag}</span>
                  </Link>
                ))}
              </dd>
            ) : (
              <dd className="text-stone-700 leading-relaxed whitespace-pre-line">
                {String(item.value)}
              </dd>
            )}
          </div>
        ))}
      </dl>
    </section>
  );
};

export default CommunityStructuredSpecs;
