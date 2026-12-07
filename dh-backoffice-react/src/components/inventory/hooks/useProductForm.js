import { useState, useEffect, useRef } from 'react';
import { auth } from '../../../firebase/config';
import { userService } from '../../../firebase/userService';
import { pricingService } from '../../../firebase/pricingService';
import { settingsService } from '../../../firebase/settingsService';
import { categoryService } from '../../../firebase/categoryService';
import { inventoryService } from '../../../firebase/inventoryService';
import toast from 'react-hot-toast';

export const INITIAL_FORM = {
  sku: '', name: '', brand: '', category: 'Screen', unit: 'ชิ้น',
  Price: 0, retailPrice: 0, isAutoCalc: true,
  stockQuantity: 0, bufferStock: '', warehouseLocation: '',
  images: [], hiddenImages: [],
  compatibleModels: [], compatiblePartNumbers: [], 
  sellingModel: '', 
  substituteSkus: [], 
  landingPageUrl: '', 
  shortDescription: '', description: '',
  packageSize: { w: '', l: '', h: '' },
  tags: [], comment: '', internalComments: [],
  isActive: true,
  externalLinks: { shopee: '', lazada: '', tiktok: '', facebook: '' },
  variantOptions: [], // e.g., [{ name: 'สี', values: ['แดง', 'ดำ'] }]
  variants: [] // e.g., [{ id: '1', attributes: { สี: 'แดง' }, sku: 'SKU-R', retailPrice: 100, stockQuantity: 5 }]
};

export const DEFAULT_CATEGORIES = [
  { name: 'Cooling', type: 'Cooling' },
  { name: 'FAN', type: 'FAN' },
  { name: 'Panel', type: 'Panel' },
  { name: 'Screen', type: 'Screen' },
  { name: 'Adapter', type: 'Adapter' },
  { name: 'Battery', type: 'Battery' },
  { name: 'Keyboard', type: 'Keyboard' },
  { name: 'Cable', type: 'Cable' },
  { name: 'General', type: 'General' },
  { name: 'ลำโพง', type: 'ลำโพง' },
  { name: 'หน้าจอ', type: 'หน้าจอ' }
];

/**
 * 🛡️ Case-Insensitive Category Resolution
 * ป้องกันบั๊ก <select> เด้งไปตัวแรก (Cooling) เมื่อข้อมูลใน DB เป็นตัวพิมพ์เล็ก เช่น "adapter"
 * โดยจับคู่กับตัวเลือกมาตรฐานใน catMap ก่อนเสมอ
 */
export function resolveCategoryOptionsAndValue(rawCategory, categoriesData = []) {
  const catMap = new Map();

  // 1. Add Default core categories
  DEFAULT_CATEGORIES.forEach(c => {
    catMap.set(c.type.toLowerCase(), { id: c.type, name: c.name, type: c.type });
  });

  // 2. Add categoriesData (from database)
  if (Array.isArray(categoriesData) && categoriesData.length > 0) {
    categoriesData.forEach(c => {
      const val = typeof c === 'string' ? c : (c?.type || c?.name);
      if (val && typeof val === 'string' && val.trim()) {
        const cleanVal = val.trim();
        const key = cleanVal.toLowerCase();
        if (!catMap.has(key)) {
          catMap.set(key, { id: c?.id || cleanVal, name: cleanVal, type: cleanVal });
        }
      }
    });
  }

  // 3. Extract and normalize product's category (supports both string and legacy object)
  const extractedRaw = typeof rawCategory === 'object' && rawCategory !== null
    ? (rawCategory.type || rawCategory.name || '')
    : (rawCategory ?? '');
  const prodCat = String(extractedRaw).trim();

  let resolvedCategory = INITIAL_FORM.category;
  if (prodCat) {
    const key = prodCat.toLowerCase();
    if (catMap.has(key)) {
      resolvedCategory = catMap.get(key).type;
    } else {
      catMap.set(key, { id: `prod_${prodCat}`, name: prodCat, type: prodCat });
      resolvedCategory = prodCat;
    }
  }

  return {
    resolvedCategories: Array.from(catMap.values()),
    resolvedCategory
  };
}

export default function useProductForm(productData, isOpen, categoriesData = []) {
  const [form, setForm] = useState(INITIAL_FORM);
  const [isUploading, setIsUploading] = useState(false);
  const [isImageHealing, setIsImageHealing] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [activeImageUrl, setActiveImageUrl] = useState('');

  const [userRole, setUserRole] = useState('Staff');
  const [pricingConfig, setPricingConfig] = useState(null);
  const [categories, setCategories] = useState(DEFAULT_CATEGORIES);
  const [isAutoCalc, setIsAutoCalc] = useState(true);

  const [platformRegex, setPlatformRegex] = useState(null);
  const [linkValidation, setLinkValidation] = useState({ shopee: null, lazada: null, tiktok: null, facebook: null });

  const categoriesDataRef = useRef(categoriesData);
  useEffect(() => {
    categoriesDataRef.current = categoriesData;
  }, [categoriesData]);

  const checkUserRole = async () => {
    if (auth.currentUser) {
      const profile = await userService.getUserProfile(auth.currentUser.uid);
      if (profile) setUserRole(profile.role);
    }
  };

  const loadPricingConfig = async () => {
    const config = await pricingService.getPricingConfig();
    setPricingConfig(config);
  };

  const loadPlatformRegex = async () => {
    const regexRules = await settingsService.getPlatformRegex();
    setPlatformRegex(regexRules);
  };

  useEffect(() => {
    if (isOpen) {
      const initData = productData ? { ...INITIAL_FORM, ...productData } : INITIAL_FORM;

      // 🛡️ Description Parity: Support both canonical fullDescription and legacy description
      const resolvedDesc = initData.fullDescription || initData.description || '';
      initData.description = resolvedDesc;
      initData.fullDescription = resolvedDesc;

      // 🛡️ Robust Array & Object Null Guards (Prevent spreading undefined crashes)
      if (!Array.isArray(initData.images)) initData.images = [];
      if (!Array.isArray(initData.hiddenImages)) initData.hiddenImages = [];
      if (!Array.isArray(initData.compatibleModels)) initData.compatibleModels = [];
      if (!Array.isArray(initData.compatiblePartNumbers)) initData.compatiblePartNumbers = [];
      if (!Array.isArray(initData.substituteSkus)) initData.substituteSkus = [];
      if (!Array.isArray(initData.tags)) initData.tags = [];
      if (!Array.isArray(initData.internalComments)) initData.internalComments = [];
      if (!Array.isArray(initData.variantOptions)) initData.variantOptions = [];
      if (!Array.isArray(initData.variants)) initData.variants = [];
      if (!initData.externalLinks || typeof initData.externalLinks !== 'object') {
        initData.externalLinks = { shopee: '', lazada: '', tiktok: '', facebook: '' };
      }
      if (!initData.packageSize || typeof initData.packageSize !== 'object') {
        initData.packageSize = { w: '', l: '', h: '' };
      }
      if (!initData.sellingModel) initData.sellingModel = '';
      if (!initData.landingPageUrl) initData.landingPageUrl = '';
      initData._initialStock = Number(initData.stockQuantity || 0);
      const initialAutoCalc = initData.isAutoCalc !== false;
      initData.isAutoCalc = initialAutoCalc;
      setIsAutoCalc(initialAutoCalc);

      // 🛡️ Aggregate ALL categories & normalize initData.category case-insensitively BEFORE setForm
      const { resolvedCategories, resolvedCategory } = resolveCategoryOptionsAndValue(
        initData.category,
        categoriesDataRef.current
      );
      initData.category = resolvedCategory;
      setCategories(resolvedCategories);

      setForm(initData);
      setIsUploading(false);
      setUploadProgress(0);
      setActiveImageUrl(initData.images?.[0] || '');
      setLinkValidation({ shopee: null, lazada: null, tiktok: null, facebook: null });

      // 🛡️ Self-Healing Recovery: If cached product lacked images or externalLinks, fetch live doc from Firestore
      const hasLinks = initData.externalLinks && Object.values(initData.externalLinks).some(Boolean);
      const hasImages = Array.isArray(initData.images) && initData.images.length > 0;

      if (initData.sku && (!hasImages || !hasLinks)) {
        setIsImageHealing(!hasImages);
        inventoryService.getProductBySku(initData.sku).then(freshDoc => {
          if (freshDoc) {
            if (!hasImages && freshDoc.images?.length > 0) {
              setActiveImageUrl(freshDoc.image || freshDoc.images[0]);
            }
            if (freshDoc.isAutoCalc !== undefined) {
              setIsAutoCalc(freshDoc.isAutoCalc !== false);
            }
            setForm(prev => {
              if (prev.sku !== initData.sku) return prev;
              const updates = {};
              if (!hasImages && freshDoc.images?.length > 0) {
                updates.images = freshDoc.images;
                updates.image = freshDoc.image || freshDoc.images[0];
              }
              if (!hasLinks && freshDoc.externalLinks) {
                updates.externalLinks = {
                  shopee: freshDoc.externalLinks.shopee || '',
                  lazada: freshDoc.externalLinks.lazada || '',
                  tiktok: freshDoc.externalLinks.tiktok || '',
                  facebook: freshDoc.externalLinks.facebook || ''
                };
              }
              if (freshDoc.fullDescription && !prev.fullDescription) {
                updates.fullDescription = freshDoc.fullDescription;
                updates.description = freshDoc.fullDescription;
              }
              if (freshDoc.isAutoCalc !== undefined) {
                updates.isAutoCalc = freshDoc.isAutoCalc !== false;
              }
              return { ...prev, ...updates };
            });
          }
        }).catch(() => null).finally(() => {
          setIsImageHealing(false);
        });
      } else {
        setIsImageHealing(false);
      }

      checkUserRole();
      loadPricingConfig();
      loadPlatformRegex(); 
    }
  }, [isOpen, productData]);

  // 🛡️ Separate effect for categoriesData so reference updates never reset user's typed form
  useEffect(() => {
    if (isOpen && Array.isArray(categoriesData) && categoriesData.length > 0) {
      setCategories(prev => {
        const merged = [...prev, ...categoriesData];
        const { resolvedCategories } = resolveCategoryOptionsAndValue(null, merged);
        return resolvedCategories;
      });
    }
  }, [isOpen, categoriesData]);

  const isManagerOrOwner = ['Manager', 'Owner', 'manager', 'owner', 'admin', 'Admin', 'ผู้จัดการ', 'เจ้าของ', 'แอดมิน'].includes(userRole);

  const handleToggleAutoCalc = (checked) => {
    const nextChecked = Boolean(checked);
    setIsAutoCalc(nextChecked);
    setForm(prev => {
      const next = { ...prev, isAutoCalc: nextChecked };
      if (nextChecked && pricingConfig && Number(prev.Price) > 0) {
        const calc = pricingService.calculateRetailPrice(prev.Price, prev.category, pricingConfig);
        next.retailPrice = calc.calculatedPrice;
      }
      return next;
    });
  };

  const handlePriceChange = (val, field) => {
    const numVal = Number(val);
    if (field === 'retailPrice') {
      setIsAutoCalc(false);
    }
    setForm(prev => {
      const next = { ...prev, [field]: numVal };
      if (field === 'retailPrice') {
        next.isAutoCalc = false;
      } else if (field === 'Price' && isAutoCalc && pricingConfig) {
        const calc = pricingService.calculateRetailPrice(numVal, prev.category, pricingConfig);
        next.retailPrice = calc.calculatedPrice;
      }
      return next;
    });
  };

  const handleCategoryChange = (val) => {
    setForm(prev => {
      const next = { ...prev, category: val };
      if (isAutoCalc && pricingConfig && prev.Price > 0) {
        const calc = pricingService.calculateRetailPrice(prev.Price, val, pricingConfig);
        next.retailPrice = calc.calculatedPrice;
      }
      return next;
    });
  };

  const handleAddCategory = async (catNameInput) => {
    if (!catNameInput || typeof catNameInput !== 'string' || !catNameInput.trim()) {
      toast.error('กรุณาระบุชื่อหมวดหมู่');
      return;
    }

    const catName = catNameInput.trim();
    const existingCat = categories.find(c => 
      (c.name || '').trim().toLowerCase() === catName.toLowerCase() ||
      (c.type || '').trim().toLowerCase() === catName.toLowerCase()
    );

    if (existingCat) {
      const targetVal = existingCat.type || existingCat.name;
      handleCategoryChange(targetVal);
      toast.success(`เลือกหมวดหมู่ "${targetVal}" เรียบร้อยแล้ว`);
      return;
    }

    try {
      const loadingToast = toast.loading('กำลังบันทึกหมวดหมู่ใหม่...');
      const newCategoryData = { name: catName, type: catName, isActive: true };
      const savedDoc = await categoryService.createCategory(newCategoryData, null);
      
      const targetVal = savedDoc.type || savedDoc.name || catName;
      toast.success(`เพิ่มหมวดหมู่ "${targetVal}" สำเร็จ!`, { id: loadingToast });
      
      const newCatObj = { id: savedDoc.id, name: targetVal, type: targetVal };
      setCategories(prev => {
        if (prev.some(c => (c.type || c.name || '').toLowerCase() === targetVal.toLowerCase())) {
          return prev;
        }
        return [...prev, newCatObj];
      });
      handleCategoryChange(targetVal);
    } catch (err) {
      console.error('Error adding category:', err);
      toast.error(err?.message || 'เพิ่มหมวดหมู่ไม่สำเร็จ');
    }
  };

  const addArrayItem = (e, field, input, setInput) => {
    if (e.key === 'Enter' && input && input.trim()) {
      e.preventDefault();
      const val = field === 'substituteSkus' ? input.trim().toUpperCase().replace(/\//g, '-') : input.trim();
      setForm(prev => {
        const currentList = Array.isArray(prev[field]) ? prev[field] : [];
        if (currentList.includes(val)) return prev;
        return { ...prev, [field]: [...currentList, val] };
      });
      setInput('');
    }
  };

  const removeArrayItem = (field, item) => {
    setForm(prev => {
      const currentList = Array.isArray(prev[field]) ? prev[field] : [];
      return { ...prev, [field]: currentList.filter(i => i !== item) };
    });
  };

  const handleLinkChange = (platform, value) => {
    setForm(prev => ({
      ...prev,
      externalLinks: { ...(prev.externalLinks || {}), [platform]: value }
    }));

    if (!value.trim()) {
      setLinkValidation(prev => ({ ...prev, [platform]: null }));
      return;
    }

    if (platformRegex && platformRegex[platform]) {
      try {
        const regex = new RegExp(platformRegex[platform], 'i');
        setLinkValidation(prev => ({ ...prev, [platform]: regex.test(value) }));
      } catch (err) {
        console.error(`Invalid Regex for ${platform}:`, err);
        setLinkValidation(prev => ({ ...prev, [platform]: false }));
      }
    }
  };

  return {
    form, setForm,
    isUploading, setIsUploading,
    isImageHealing,
    uploadProgress, setUploadProgress,
    activeImageUrl, setActiveImageUrl,
    userRole,
    categories,
    isAutoCalc, setIsAutoCalc, handleToggleAutoCalc,
    linkValidation,
    isManagerOrOwner,
    handlePriceChange,
    handleCategoryChange,
    handleAddCategory,
    addArrayItem,
    removeArrayItem,
    handleLinkChange
  };
}
