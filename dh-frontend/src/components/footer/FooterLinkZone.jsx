import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { trackFooterClick } from '../../firebase/footerAnalyticsService';

const FooterLinkZone = ({ title, links, markerColor }) => {
  return (
    <div>
      <h3 className="font-heading text-[14.5px] font-semibold text-white mb-3 flex items-center">
        <span className={`w-1 h-3.5 rounded-xs mr-2 ${markerColor || 'bg-sky-400'}`}></span>
        <span>{title}</span>
      </h3>
      <ul className="space-y-2 text-[13px]">
        {(Array.isArray(links) ? links : [])
          .filter((item) => String(item?.label || '').trim() !== '')
          .map((item, index) => {
          const url = typeof item?.url === 'string' ? item.url.trim() : '';
          const isInternal = url.startsWith('/') && !url.startsWith('//');
          const linkClass =
            'inline-flex items-center text-slate-400 hover:text-sky-400 font-light transition-colors duration-150 group';

          return (
            <li key={item?.id || index}>
              {isInternal ? (
                <Link
                  to={url}
                  onClick={() => trackFooterClick(title, item.label, url)}
                  className={linkClass}
                >
                  <ChevronRight
                    size={13}
                    className="mr-1 opacity-40 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all shrink-0"
                  />
                  <span>{item.label}</span>
                </Link>
              ) : (
                <a
                  href={url || '#'}
                  onClick={() => trackFooterClick(title, item.label, url)}
                  className={linkClass}
                >
                  <ChevronRight
                    size={13}
                    className="mr-1 opacity-40 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all shrink-0"
                  />
                  <span>{item.label}</span>
                </a>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
};

export default FooterLinkZone;
