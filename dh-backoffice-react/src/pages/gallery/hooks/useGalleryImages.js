import { useState, useEffect, useMemo, useCallback } from 'react';
import { collection, getDocs, query, where, updateDoc, doc, arrayUnion, limit } from 'firebase/firestore';
import { db } from '../../../firebase/config';
import { getOrFetchCatalog } from '../../../firebase/inventory/inventorySyncMetaService';
import { getCollectionPath } from 'dh-shared/src/firebase/pathUtils';

export const GALLERY_PAGE_SIZE = 40;

/**
 * Custom hook managing gallery images from the 3-tier catalog cache,
 * deterministic SKU sorting, search/filter, pagination, and upload linking.
 */
export function useGalleryImages() {
  const [images, setImages] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState('ALL');
  const [currentPage, setCurrentPage] = useState(1);

  const [compareList, setCompareList] = useState([]);
  const [showUpload, setShowUpload] = useState(false);
  const [showInspection, setShowInspection] = useState(false);

  const fetchImages = useCallback(async (forceRefresh = false) => {
    setIsLoading(true);
    try {
      const { catalog } = await getOrFetchCatalog({ forceRefresh });
      const items = Array.isArray(catalog) ? catalog : [];
      const allImages = [];

      items.forEach((item) => {
        if (!item || item.isActive === false) return;
        if (!Array.isArray(item.images) || item.images.length === 0) return;

        const metaList = Array.isArray(item.imageMetadata) ? item.imageMetadata : [];
        const productId = item.id || item.sku || '';
        const sku = item.sku || '';

        item.images.forEach((imgUrl, idx) => {
          if (typeof imgUrl !== 'string' || !imgUrl.trim()) return;
          const meta = metaList.find((m) => m && m.url === imgUrl) || {};
          allImages.push({
            id: `${productId}-${idx}`,
            productId,
            url: imgUrl,
            sku,
            title: item.name || 'ไม่มีชื่อสินค้า',
            description: meta.description || '',
            tags: [item.category, ...(Array.isArray(item.tags) ? item.tags : [])].filter(Boolean),
          });
        });
      });

      allImages.sort((a, b) => {
        const skuCompare = String(a.sku || '').localeCompare(String(b.sku || ''), undefined, {
          numeric: true,
          sensitivity: 'base',
        });
        if (skuCompare !== 0) return skuCompare;
        return String(a.title || '').localeCompare(String(b.title || ''), undefined, {
          numeric: true,
          sensitivity: 'base',
        });
      });

      setImages(allImages);
    } catch (error) {
      console.error('Error loading gallery images from catalog cache:', error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchImages(false);
  }, [fetchImages]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, filterType]);

  const filteredImages = useMemo(() => {
    const queryText = searchQuery.trim().toLowerCase();
    return images.filter((img) => {
      if (filterType === 'ORPHAN' && img.sku !== '') return false;
      if (filterType === 'HAS_SKU' && img.sku === '') return false;

      if (!queryText) return true;
      return (
        String(img.title || '').toLowerCase().includes(queryText) ||
        String(img.sku || '').toLowerCase().includes(queryText) ||
        String(img.description || '').toLowerCase().includes(queryText) ||
        (Array.isArray(img.tags) && img.tags.some((t) => String(t).toLowerCase().includes(queryText)))
      );
    });
  }, [images, searchQuery, filterType]);

  const totalPages = useMemo(
    () => Math.max(1, Math.ceil(filteredImages.length / GALLERY_PAGE_SIZE)),
    [filteredImages.length]
  );

  const safePage = Math.min(currentPage, totalPages);

  const paginatedImages = useMemo(() => {
    const startIdx = (safePage - 1) * GALLERY_PAGE_SIZE;
    return filteredImages.slice(startIdx, startIdx + GALLERY_PAGE_SIZE);
  }, [filteredImages, safePage]);

  const addToCompare = useCallback((img) => {
    setCompareList((prev) => {
      if (prev.find((c) => c.id === img.id)) {
        const updated = prev.filter((c) => c.id !== img.id);
        if (updated.length === 0) setShowInspection(false);
        return updated;
      }
      if (prev.length >= 3) {
        alert('เปรียบเทียบสูงสุดได้ 3 ภาพพร้อมกันครับ');
        return prev;
      }
      setShowInspection(true);
      return [...prev, img];
    });
  }, []);

  const removeFromCompare = useCallback((id) => {
    setCompareList((prev) => {
      const newList = prev.filter((c) => c.id !== id);
      if (newList.length === 0) setShowInspection(false);
      return newList;
    });
  }, []);

  const clearCompare = useCallback(() => {
    setCompareList([]);
    setShowInspection(false);
  }, []);

  const handleNewUpload = useCallback(async (newImageData) => {
    const tempImage = {
      id: `temp-${Date.now()}`,
      url: newImageData.url,
      sku: newImageData.sku || '',
      title: newImageData.title || 'ไม่มีชื่อสินค้า',
      description: newImageData.description || '',
      tags: Array.isArray(newImageData.tags) ? newImageData.tags : [],
    };
    setImages((prev) => [tempImage, ...prev]);

    if (newImageData.sku) {
      try {
        const q = query(
          collection(db, getCollectionPath('products')),
          where('sku', '==', newImageData.sku),
          limit(1)
        );
        const querySnapshot = await getDocs(q);

        if (!querySnapshot.empty) {
          const productDoc = querySnapshot.docs[0];
          await updateDoc(doc(db, getCollectionPath('products'), productDoc.id), {
            images: arrayUnion(newImageData.url),
            imageMetadata: arrayUnion({
              url: newImageData.url,
              description: newImageData.description || '',
              size: newImageData.size || 'thumbnail',
              uploadedAt: new Date().toISOString(),
            }),
          });
        }
      } catch (error) {
        console.error('Error updating product image in Firebase:', error);
      }
    }
  }, []);

  const refresh = useCallback(() => fetchImages(true), [fetchImages]);

  return {
    isLoading,
    searchQuery,
    setSearchQuery,
    filterType,
    setFilterType,
    currentPage: safePage,
    setCurrentPage,
    totalPages,
    totalCount: filteredImages.length,
    paginatedImages,
    pageSize: GALLERY_PAGE_SIZE,
    compareList,
    showUpload,
    setShowUpload,
    showInspection,
    setShowInspection,
    addToCompare,
    removeFromCompare,
    clearCompare,
    handleNewUpload,
    refresh,
  };
}
