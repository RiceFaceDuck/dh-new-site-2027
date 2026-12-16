import React from 'react';
import { Link2, ArrowUpRight } from 'lucide-react';
import { resolveSocialLinks } from '../utils/storeUrlUtils';

const CHANNEL_ITEMS = [
  { key: 'lineUrl', label: 'LINE Official', img: '/images/line_logo.webp', hoverText: 'group-hover:text-emerald-700' },
  { key: 'messengerUrl', label: 'Messenger', img: '/images/messenger_logo.webp', hoverText: 'group-hover:text-blue-700' },
  { key: 'websiteUrl', label: 'เว็บไซต์ร้าน', img: '/images/website_logo.webp', hoverText: 'group-hover:text-slate-900' },
  { key: 'youtubeUrl', label: 'YouTube', img: '/images/youtube_logo.webp', hoverText: 'group-hover:text-rose-700' },
  { key: 'tiktokUrl', label: 'TikTok', img: '/images/tiktok_logo.webp', hoverText: 'group-hover:text-slate-900' },
  { key: 'shopeeUrl', label: 'Shopee', img: '/images/shopee_logo.webp', hoverText: 'group-hover:text-orange-700' },
  { key: 'lazadaUrl', label: 'Lazada', img: '/images/lazada_logo.webp', hoverText: 'group-hover:text-indigo-700' }
];

const StoreContactChannels = ({ partner = {} }) => {
  const links = resolveSocialLinks(partner);
  if (!links.hasSocialLinks) return null;

  return (
    <div className="bg-white rounded-[10px] shadow-xs border border-slate-200 p-5 sm:p-6">
      <div className="pb-3 mb-3.5 border-b border-slate-200">
        <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
          <Link2 size={17} className="text-[#0870B8] shrink-0" />
          <span>ช่องทางการติดต่อ</span>
        </h3>
      </div>

      <div className="flex flex-col gap-1.5">
        {CHANNEL_ITEMS.map(({ key, label, img, hoverText }) => {
          const url = links[key];
          if (!url) return null;
          return (
            <a
              key={key}
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between px-3 py-2.5 rounded-lg border border-transparent hover:bg-slate-50 hover:border-slate-200 transition-colors group"
            >
              <span className="flex items-center gap-3 min-w-0">
                <img src={img} alt={label} className="w-7 h-7 object-contain shrink-0" />
                <span className={`text-[13.5px] text-slate-700 font-medium truncate ${hoverText}`}>
                  {label}
                </span>
              </span>
              <ArrowUpRight size={15} className="text-slate-400 group-hover:text-[#0870B8] shrink-0 transition-colors" />
            </a>
          );
        })}
      </div>
    </div>
  );
};

export default React.memo(StoreContactChannels);
