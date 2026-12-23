import { useState, useEffect, useMemo } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../../../firebase/config';
import { DEFAULT_HERO_CONFIG } from '../../../firebase/storefrontSettingsService';
import { getRenderableImageUrl } from '../../../utils/imageUtils';
import { safeJsonParse } from 'dh-shared';
import { getCollectionPath } from 'dh-shared/src/firebase/pathUtils';

const CACHE_KEY = 'dh_hero_config_cache';
const HERO_DOC = 'hero_config';
const HERO_CACHE_TTL = 5 * 60 * 1000;

export const CLEAN_THAI_FALLBACK_BANNER = {
  id: 'default-clean',
  isActive: true,
  imageUrl: '/user-bg.webp',
  imageLayout: 'full',
  imageFit: 'cover',
  textAlignment: 'left',
  badge: { isActive: false, text: '', color: '#facc15' },
  title: 'ศูนย์รวมอะไหล่โน้ตบุ๊คและร้านซ่อมใกล้คุณ',
  subtitle: {
    isActive: true,
    text: 'เลือกดูอะไหล่ตรงรุ่นหรือติดต่อร้านซ่อมในเครือข่ายทั่วประเทศ'
  },
  primaryButton: {
    isActive: true,
    label: 'เลือกดูหมวดอะไหล่',
    link: '/categories',
    variant: 'solid'
  },
  secondaryButton: {
    isActive: true,
    label: 'ค้นหาช่างใกล้ฉัน',
    link: '/providers',
    variant: 'outline'
  },
  overlay: {
    enabled: true,
    color: '#132642',
    opacity: 82,
    direction: 'to-r'
  }
};

const sanitizeLink = (link, fallbackLink) => {
  if (!link || typeof link !== 'string') return fallbackLink;
  const trimmed = link.trim();
  if (trimmed === '/squad') return '/providers';
  return trimmed;
};

const sanitizeImageUrl = (rawUrl) => {
  if (!rawUrl || typeof rawUrl !== 'string') return '/user-bg.webp';
  const trimmed = rawUrl.trim();
  if (trimmed.endsWith('/user-bg.jpg')) return '/user-bg.webp';
  return getRenderableImageUrl(trimmed) || '/user-bg.webp';
};

const hasLegacyEnglishFallback = (banner) => {
  const titleStr = String(banner?.title || '');
  const primaryActive = banner?.primaryButton?.isActive;
  const secondaryActive = banner?.secondaryButton?.isActive;
  const primaryLabel = String(banner?.primaryButton?.label || '');
  const secondaryLabel = String(banner?.secondaryButton?.label || '');
  return (
    (primaryActive && primaryLabel === 'BOOK A SQUAD') ||
    (secondaryActive && secondaryLabel === 'SHOP SPARES') ||
    titleStr.includes('SPARES.')
  );
};

const sanitizeBanner = (banner) => {
  if (!banner || hasLegacyEnglishFallback(banner)) {
    return CLEAN_THAI_FALLBACK_BANNER;
  }

  return {
    ...banner,
    imageUrl: sanitizeImageUrl(banner.imageUrl),
    primaryButton: banner.primaryButton
      ? {
          ...banner.primaryButton,
          link: sanitizeLink(banner.primaryButton.link, '/categories')
        }
      : undefined,
    secondaryButton: banner.secondaryButton
      ? {
          ...banner.secondaryButton,
          link: sanitizeLink(banner.secondaryButton.link, '/providers')
        }
      : undefined
  };
};

const readCachedHeroConfig = () => {
  try {
    const cached = localStorage.getItem(CACHE_KEY);
    if (!cached) return null;
    const parsed = safeJsonParse(cached);
    return {
      data: parsed?.data || parsed || null,
      timestamp: parsed?.timestamp || 0
    };
  } catch {
    return null;
  }
};

/**
 * Isolated hook for HomePreview hero carousel.
 * Reads cached hero_config immediately and performs a single getDoc refresh without flashing legacy English fallback copy.
 */
export const usePreviewHeroConfig = () => {
  const initialCache = useMemo(() => readCachedHeroConfig(), []);
  const [config, setConfig] = useState(() => initialCache?.data || null);
  const [loading, setLoading] = useState(() => !initialCache?.data);

  useEffect(() => {
    let isMounted = true;
    const now = Date.now();

    if (!import.meta.env.DEV && initialCache?.data && now - initialCache.timestamp < HERO_CACHE_TTL) {
      setLoading(false);
      return;
    }

    const fetchHeroConfig = async () => {
      try {
        const docRef = doc(db, getCollectionPath('settings'), HERO_DOC);
        const docSnap = await getDoc(docRef);
        if (isMounted && docSnap.exists()) {
          const newConfig = { ...DEFAULT_HERO_CONFIG, ...docSnap.data() };
          setConfig(newConfig);
          try {
            localStorage.setItem(
              CACHE_KEY,
              JSON.stringify({
                data: newConfig,
                timestamp: Date.now()
              })
            );
          } catch {
            // ignore storage quota errors
          }
        } else if (isMounted && !initialCache?.data) {
          setConfig({ banners: [CLEAN_THAI_FALLBACK_BANNER], isActive: true });
        }
      } catch (error) {
        console.error('Error fetching preview hero config:', error);
        if (isMounted && !initialCache?.data) {
          setConfig({ banners: [CLEAN_THAI_FALLBACK_BANNER], isActive: true });
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchHeroConfig();

    return () => {
      isMounted = false;
    };
  }, [initialCache]);

  const banners = useMemo(() => {
    if (!config) return [CLEAN_THAI_FALLBACK_BANNER];
    if (config.isActive === false) return [CLEAN_THAI_FALLBACK_BANNER];

    if (Array.isArray(config.banners) && config.banners.length > 0) {
      const activeOnly = config.banners.filter((b) => b.isActive !== false);
      const selected = activeOnly.length > 0 ? activeOnly : [config.banners[0]];
      return selected.map(sanitizeBanner);
    }

    return [sanitizeBanner(config)];
  }, [config]);

  return {
    banners,
    loading,
    autoplay: config?.autoplay !== false && banners.length > 1,
    autoplaySpeed: config?.autoplaySpeed || 5000
  };
};
