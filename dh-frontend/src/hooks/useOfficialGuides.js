import { useState, useEffect, useCallback } from 'react';
import { SEO_GUIDES } from '../utils/seoGuidesCatalog';
import officialGuidesClientService from '../firebase/officialGuidesClientService';

export function useOfficialGuides({ isPreview = false } = {}) {
  const [guides, setGuides] = useState(SEO_GUIDES);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (isPreview) return;
    let active = true;
    setIsLoading(true);
    officialGuidesClientService
      .getPublishedGuides()
      .then((items) => {
        if (active && Array.isArray(items) && items.length > 0) {
          setGuides(items);
        }
      })
      .catch(() => {
        // fallback already in state
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isPreview]);

  const getGuideBySlug = useCallback(
    (slug = '') => {
      const normalized = String(slug || '').trim().toLowerCase();
      if (!normalized) return null;
      return guides.find((g) => String(g.slug || '').toLowerCase() === normalized) || null;
    },
    [guides]
  );

  const getRelatedGuides = useCallback(
    (slug = '', limit = 3) => {
      const normalized = String(slug || '').trim().toLowerCase();
      const current = getGuideBySlug(normalized);
      const others = guides.filter((g) => String(g.slug || '').toLowerCase() !== normalized);
      if (!current) return others.slice(0, limit);
      const sameCategory = others.filter((g) => g.categoryId === current.categoryId);
      const diffCategory = others.filter((g) => g.categoryId !== current.categoryId);
      return [...sameCategory, ...diffCategory].slice(0, limit);
    },
    [guides, getGuideBySlug]
  );

  return { guides, isLoading, getGuideBySlug, getRelatedGuides };
}
