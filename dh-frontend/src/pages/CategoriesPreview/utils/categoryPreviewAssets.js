import { getCategoryMeta } from '../../Categories/utils/categoryIcons';

import speakerIcon from '../../HomePreview/assets/category-icons/speaker.webp';
import adapterIcon from '../../HomePreview/assets/category-icons/adapter.webp';
import displayIcon from '../../HomePreview/assets/category-icons/display.webp';
import cableIcon from '../../HomePreview/assets/category-icons/cable.webp';
import fanIcon from '../../HomePreview/assets/category-icons/fan.webp';
import otherIcon from '../../HomePreview/assets/category-icons/other.webp';
import hingeIcon from '../../HomePreview/assets/category-icons/hinge.webp';
import keyboardIcon from '../../HomePreview/assets/category-icons/keyboard.webp';
import coolingIcon from '../../HomePreview/assets/category-icons/cooling.webp';
import audioBarIcon from '../../HomePreview/assets/category-icons/audio_bar.webp';
import switchingIcon from '../../HomePreview/assets/category-icons/switching.webp';
import screenIcon from '../../HomePreview/assets/category-icons/screen.webp';

const ICON_KEY_TO_WEBP = {
  speaker: speakerIcon,
  adapter: adapterIcon,
  builtin: adapterIcon,
  display: displayIcon,
  cable: cableIcon,
  fan: fanIcon,
  other: otherIcon,
  hinge: hingeIcon,
  keyboard: keyboardIcon,
  cooling: coolingIcon,
  switching: switchingIcon,
  screen: screenIcon
};

const MINERAL_TOKENS = {
  cobalt: {
    dot: 'bg-[#214E87]',
    badgeBg: 'bg-[#EFF6FF]',
    badgeText: 'text-[#1E3A8A]',
    badgeBorder: 'border-[#BFDBFE]'
  },
  teal: {
    dot: 'bg-[#2B666B]',
    badgeBg: 'bg-[#F0FDFA]',
    badgeText: 'text-[#115E59]',
    badgeBorder: 'border-[#99F6E4]'
  },
  bronze: {
    dot: 'bg-[#9F5122]',
    badgeBg: 'bg-[#FFF7ED]',
    badgeText: 'text-[#9A3412]',
    badgeBorder: 'border-[#FED7AA]'
  },
  plum: {
    dot: 'bg-[#5D3D7B]',
    badgeBg: 'bg-[#FAF5FF]',
    badgeText: 'text-[#581C87]',
    badgeBorder: 'border-[#E9D5FF]'
  },
  obsidian: {
    dot: 'bg-[#272B33]',
    badgeBg: 'bg-[#F3F4F6]',
    badgeText: 'text-[#1F2937]',
    badgeBorder: 'border-[#D1D5DB]'
  },
  slate: {
    dot: 'bg-[#64748B]',
    badgeBg: 'bg-[#F8FAFC]',
    badgeText: 'text-[#334155]',
    badgeBorder: 'border-[#CBD5E1]'
  }
};

const ICON_KEY_TO_MINERAL = {
  display: 'cobalt',
  keyboard: 'cobalt',
  screen: 'cobalt',
  fan: 'teal',
  cooling: 'teal',
  adapter: 'bronze',
  switching: 'bronze',
  speaker: 'plum',
  builtin: 'plum',
  cable: 'obsidian',
  hinge: 'obsidian',
  other: 'slate'
};

const GROUP_SHORT_LABELS = {
  'screen-kb': 'จอ & คีย์บอร์ด',
  'power-cool': 'ไฟ & ระบายความร้อน',
  'cable-body': 'สายแพ & โครงเครื่อง'
};

/**
 * Resolves the 3D WebP hardware icon for a given category object.
 */
export const resolveCategory3DIcon = (cat = {}) => {
  const nameLower = String(cat.name || '').toLowerCase();
  const typeLower = String(cat.type || '').toLowerCase();
  if (
    (nameLower.includes('built') && nameLower.includes('audio')) ||
    (typeLower.includes('built') && typeLower.includes('audio'))
  ) {
    return audioBarIcon;
  }
  const { iconKey } = getCategoryMeta(cat);
  return ICON_KEY_TO_WEBP[iconKey] || otherIcon;
};

/**
 * Returns mineral accent tokens and short Thai group label harmonized with HomePreviewProductCard.
 */
export const getCategoryMineralMeta = (cat = {}) => {
  const { iconKey, group } = getCategoryMeta(cat);
  const mineralKey = ICON_KEY_TO_MINERAL[iconKey] || 'slate';
  return {
    iconKey,
    group,
    groupLabel: GROUP_SHORT_LABELS[group] || 'อะไหล่โน้ตบุ๊ก',
    ...(MINERAL_TOKENS[mineralKey] || MINERAL_TOKENS.slate)
  };
};
