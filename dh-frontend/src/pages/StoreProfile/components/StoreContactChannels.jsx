import React from 'react';
import { Link2, ArrowUpRight } from 'lucide-react';
import { resolveSocialLinks } from '../utils/storeUrlUtils';

const CHANNEL_ITEMS = [
  { key: 'lineUrl', label: 'LINE Official', img: '/images/line_logo.webp' },
  { key: 'messengerUrl', label: 'Messenger', img: '/images/messenger_logo.webp' },
  { key: 'websiteUrl', label: 'เว็บไซต์ร้าน', img: '/images/website_logo.webp' },
  { key: 'youtubeUrl', label: 'YouTube', img: '/images/youtube_logo.webp' },
  { key: 'tiktokUrl', label: 'TikTok', img: '/images/tiktok_logo.webp' },
  { key: 'shopeeUrl', label: 'Shopee', img: '/images/shopee_logo.webp' },
  { key: 'lazadaUrl', label: 'Lazada', img: '/images/lazada_logo.webp' }
];

const StoreContactChannels = ({ partner = {} }) => {
  const links = resolveSocialLinks(partner);
  if (!links.hasSocialLinks) return null;

  return (
    <div className="bg-white border border-[#D8D2C8] border-b-[4px] border-b-[#C6BEB2] rounded-[10px] p-5 shadow-[inset_0_1px_0_rgba(255,255,255,1),0_10px_22px_-12px_rgba(28,25,23,0.16),0_2px_6px_-1px_rgba(28,25,23,0.06)]">
      <div className="pb-3 mb-3.5 border-b border-[#E5DFD5]">
        <h3 className="font-heading text-base font-bold text-[#1C1917] flex items-center gap-2">
          <Link2 size={17} className="text-[#EA580C] shrink-0" />
          <span>ช่องทางการติดต่อ</span>
        </h3>
      </div>

      <div className="flex flex-col gap-2">
        {CHANNEL_ITEMS.map(({ key, label, img }) => {
          const url = links[key];
          if (!url) return null;
          return (
            <a
              key={key}
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between min-h-[44px] px-3 py-2 rounded-[8px] bg-[#FAF9F7] hover:bg-[#F4F1EB] border border-[#E5DFD5] hover:border-[#EA580C]/45 transition-colors group"
            >
              <span className="flex items-center gap-3 min-w-0">
                <img src={img} alt={label} className="w-7 h-7 object-contain shrink-0" />
                <span className="font-heading text-[13.5px] text-[#1C1917] group-hover:text-[#9A3412] font-medium truncate transition-colors">
                  {label}
                </span>
              </span>
              <ArrowUpRight
                size={16}
                className="text-stone-400 group-hover:text-[#EA580C] shrink-0 transition-colors"
              />
            </a>
          );
        })}
      </div>
    </div>
  );
};

export default React.memo(StoreContactChannels);
