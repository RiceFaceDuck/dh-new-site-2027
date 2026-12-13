import { useCallback, useEffect, useState } from 'react';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { safeJsonParse } from 'dh-shared';
import { getCollectionPath } from 'dh-shared/src/firebase/pathUtils';
import { unwrapCreditConfig } from 'dh-shared/src/utils/creditUtils';

import { db } from '../../../firebase/config';
import { catalogHydrationService } from '../../../firebase/catalogHydrationService';
import { promotionService } from '../../../firebase/promotionService';
import { freebieService } from '../../../firebase/freebieService';
import { shippingService } from '../../../firebase/shippingService';
import { getActiveStaffDirectory } from '../../../firebase/userStaffService';
import { fetchAndCacheRoleTiers, setCachedTiers } from '../../../firebase/credit/creditFormatService';
import { DEFAULT_WARRANTY_TERMS } from '../utils/billingV2Formatters';

const MARKETING_CACHE_KEY_PROMOS = 'dh_pos_promos_cache_v1';
const MARKETING_CACHE_KEY_FREEBIES = 'dh_pos_freebies_cache_v1';
const MARKETING_CACHE_KEY_TIME = 'dh_pos_marketing_cache_time_v1';
const CREDIT_CONFIG_CACHE_KEY = 'dh_pos_credit_config_cache_v1';
const ROLE_TIERS_CACHE_KEY = 'dh_pos_role_tiers_cache_v1';
const CREDIT_CACHE_TIME_KEY = 'dh_pos_credit_cache_time_v1';
const SHIPPING_RULES_CACHE_KEY = 'dh_pos_shipping_rules_cache_v1';
const SHIPPING_CONFIG_CACHE_KEY = 'dh_pos_shipping_config_cache_v1';
const SHIPPING_CACHE_TIME_KEY = 'dh_pos_shipping_cache_time_v1';
const BILLING_TERMS_CACHE_KEY = 'dh_pos_billing_terms_cache_v1';
const BILLING_TERMS_CACHE_TIME_KEY = 'dh_pos_billing_terms_cache_time_v1';
const STAFF_DIR_CACHE_KEY = 'dh_pos_staff_directory_cache_v5';
const STAFF_DIR_CACHE_TIME_KEY = 'dh_pos_staff_directory_cache_time_v5';
const CACHE_TTL = 10 * 60 * 1000;

function readSessionCache(timeKey, keys) {
  try {
    const ts = Number(sessionStorage.getItem(timeKey) || 0);
    if (!ts || Date.now() - ts >= CACHE_TTL) return null;
    const out = {};
    keys.forEach((k) => {
      out[k] = safeJsonParse(sessionStorage.getItem(k));
    });
    return out;
  } catch {
    return null;
  }
}

function writeSessionCache(timeKey, entries) {
  try {
    Object.entries(entries).forEach(([k, val]) => {
      if (val !== undefined) {
        sessionStorage.setItem(k, JSON.stringify(val));
      }
    });
    sessionStorage.setItem(timeKey, String(Date.now()));
  } catch {
    // Ignore storage write errors
  }
}

export function useBillingV2Catalogs() {
  const [products, setProducts] = useState([]);
  const [activePromotions, setActivePromotions] = useState([]);
  const [activeFreebies, setActiveFreebies] = useState([]);
  const [creditConfig, setCreditConfig] = useState(null);
  const [shippingRules, setShippingRules] = useState([]);
  const [defaultShippingFee, setDefaultShippingFee] = useState(60);
  const [staffDirectory, setStaffDirectory] = useState(() => {
    const cached = readSessionCache(STAFF_DIR_CACHE_TIME_KEY, [STAFF_DIR_CACHE_KEY]);
    return Array.isArray(cached?.[STAFF_DIR_CACHE_KEY]) ? cached[STAFF_DIR_CACHE_KEY] : [];
  });
  const [isLoadingStaff, setIsLoadingStaff] = useState(false);
  const [defaultTermsConfig, setDefaultTermsConfig] = useState(() => {
    const cached = readSessionCache(BILLING_TERMS_CACHE_TIME_KEY, [BILLING_TERMS_CACHE_KEY]);
    if (cached && cached[BILLING_TERMS_CACHE_KEY]?.defaultTerms) {
      return cached[BILLING_TERMS_CACHE_KEY];
    }
    return {
      defaultTerms: DEFAULT_WARRANTY_TERMS,
      updatedAtMs: null,
      updatedByName: '',
      updatedByUid: ''
    };
  });

  // 1. Hydrate Product Catalog (L1 Memory -> L2 IndexedDB -> L3 Chunks <= 8 reads)
  useEffect(() => {
    let active = true;
    catalogHydrationService
      .hydrateCatalog()
      .then((res) => {
        const list = Array.isArray(res) ? res : res?.products;
        if (active && Array.isArray(list)) setProducts(list);
      })
      .catch((err) => console.warn('[BillingV2] Catalog hydration warning:', err));
    return () => {
      active = false;
    };
  }, []);

  // 2. Hydrate Promotions & Freebies (SessionStorage 10-min TTL Cache -> 0 Read warm)
  useEffect(() => {
    let active = true;
    const loadMarketing = async () => {
      const cached = readSessionCache(MARKETING_CACHE_KEY_TIME, [
        MARKETING_CACHE_KEY_PROMOS,
        MARKETING_CACHE_KEY_FREEBIES
      ]);
      if (
        cached &&
        Array.isArray(cached[MARKETING_CACHE_KEY_PROMOS]) &&
        Array.isArray(cached[MARKETING_CACHE_KEY_FREEBIES])
      ) {
        if (active) {
          setActivePromotions(cached[MARKETING_CACHE_KEY_PROMOS]);
          setActiveFreebies(cached[MARKETING_CACHE_KEY_FREEBIES]);
        }
        return;
      }

      try {
        const [promos, freebies] = await Promise.all([
          promotionService.getActivePromotions?.() || [],
          freebieService.getActiveFreebies?.() || []
        ]);
        const safeP = Array.isArray(promos) ? promos : [];
        const safeF = Array.isArray(freebies) ? freebies : [];
        writeSessionCache(MARKETING_CACHE_KEY_TIME, {
          [MARKETING_CACHE_KEY_PROMOS]: safeP,
          [MARKETING_CACHE_KEY_FREEBIES]: safeF
        });
        if (active) {
          setActivePromotions(safeP);
          setActiveFreebies(safeF);
        }
      } catch (err) {
        console.warn('[BillingV2] Marketing fetch warning:', err);
      }
    };
    loadMarketing();
    return () => {
      active = false;
    };
  }, []);

  // 3. Hydrate Credit Config & Role Tiers (SessionStorage 10-min TTL Cache -> 0 Read warm)
  useEffect(() => {
    let active = true;
    const loadCredit = async () => {
      const cached = readSessionCache(CREDIT_CACHE_TIME_KEY, [
        CREDIT_CONFIG_CACHE_KEY,
        ROLE_TIERS_CACHE_KEY
      ]);
      if (cached) {
        const rawTiers = cached[ROLE_TIERS_CACHE_KEY];
        if (Array.isArray(rawTiers) && rawTiers.length > 0) setCachedTiers(rawTiers);
        if (cached[CREDIT_CONFIG_CACHE_KEY]) {
          if (active) setCreditConfig(cached[CREDIT_CONFIG_CACHE_KEY]);
          return;
        }
      }

      try {
        const [cfgSnap, tiers] = await Promise.all([
          getDoc(doc(db, getCollectionPath('settings'), 'credit_config')),
          fetchAndCacheRoleTiers()
        ]);
        const resolvedCfg = cfgSnap.exists() ? unwrapCreditConfig(cfgSnap.data()) : { earningRate: 100 };
        writeSessionCache(CREDIT_CACHE_TIME_KEY, {
          [CREDIT_CONFIG_CACHE_KEY]: resolvedCfg,
          ...(Array.isArray(tiers) ? { [ROLE_TIERS_CACHE_KEY]: tiers } : {})
        });
        if (active) setCreditConfig(resolvedCfg);
      } catch (err) {
        console.warn('[BillingV2] Credit config warning:', err);
      }
    };
    loadCredit();
    return () => {
      active = false;
    };
  }, []);

  // 4. Hydrate Shipping Rules & Default Fee (SessionStorage 10-min TTL Cache -> 0 Read warm)
  useEffect(() => {
    let active = true;
    const loadShipping = async () => {
      const cached = readSessionCache(SHIPPING_CACHE_TIME_KEY, [
        SHIPPING_RULES_CACHE_KEY,
        SHIPPING_CONFIG_CACHE_KEY
      ]);
      if (cached && Array.isArray(cached[SHIPPING_RULES_CACHE_KEY])) {
        if (active) {
          setShippingRules(cached[SHIPPING_RULES_CACHE_KEY]);
          const cachedCfg = cached[SHIPPING_CONFIG_CACHE_KEY];
          if (cachedCfg && cachedCfg.defaultShippingFee !== undefined) {
            const parsed = Number(cachedCfg.defaultShippingFee);
            setDefaultShippingFee(Number.isFinite(parsed) && parsed >= 0 ? parsed : 60);
          }
        }
        return;
      }

      try {
        const [rules, cfg] = await Promise.all([
          shippingService.getActiveShippingRules?.() || [],
          shippingService.getShippingConfig?.() || { defaultShippingFee: 60 }
        ]);
        const safeRules = Array.isArray(rules) ? rules : [];
        const parsedFee = Number(cfg?.defaultShippingFee);
        const safeDefaultFee = Number.isFinite(parsedFee) && parsedFee >= 0 ? parsedFee : 60;
        writeSessionCache(SHIPPING_CACHE_TIME_KEY, {
          [SHIPPING_RULES_CACHE_KEY]: safeRules,
          [SHIPPING_CONFIG_CACHE_KEY]: { defaultShippingFee: safeDefaultFee }
        });
        if (active) {
          setShippingRules(safeRules);
          setDefaultShippingFee(safeDefaultFee);
        }
      } catch (err) {
        console.warn('[BillingV2] Shipping rules warning:', err);
      }
    };
    loadShipping();
    return () => {
      active = false;
    };
  }, []);

  // 5. Hydrate Default Billing Terms (SessionStorage 10-min TTL Cache -> Cold 1 Read / Warm 0 Read)
  useEffect(() => {
    let active = true;
    const loadTerms = async () => {
      const cached = readSessionCache(BILLING_TERMS_CACHE_TIME_KEY, [BILLING_TERMS_CACHE_KEY]);
      if (cached && cached[BILLING_TERMS_CACHE_KEY]?.defaultTerms) {
        if (active) setDefaultTermsConfig(cached[BILLING_TERMS_CACHE_KEY]);
        return;
      }
      try {
        const snap = await getDoc(doc(db, getCollectionPath('settings'), 'billing_terms'));
        const data = snap.exists() ? snap.data() || {} : {};
        const rawUpdatedAtMs =
          Number(data.updatedAtMs) ||
          data.updatedAt?.toMillis?.() ||
          (data.updatedAt?.seconds ? data.updatedAt.seconds * 1000 : null);
        const resolved = {
          defaultTerms:
            typeof data.defaultTerms === 'string' && data.defaultTerms.trim()
              ? data.defaultTerms.trim()
              : DEFAULT_WARRANTY_TERMS,
          updatedAtMs: rawUpdatedAtMs || null,
          updatedByName: data.updatedByName || '',
          updatedByUid: data.updatedByUid || ''
        };
        writeSessionCache(BILLING_TERMS_CACHE_TIME_KEY, {
          [BILLING_TERMS_CACHE_KEY]: resolved
        });
        if (active) setDefaultTermsConfig(resolved);
      } catch (err) {
        console.warn('[BillingV2] Billing terms fetch warning:', err);
      }
    };
    loadTerms();
    return () => {
      active = false;
    };
  }, []);

  const saveDefaultTerms = useCallback(async (newTerms, actorName, actorUid) => {
    const cleanText = String(newTerms || '').trim();
    if (!cleanText) return null;
    const nowMs = Date.now();
    const payload = {
      defaultTerms: cleanText,
      updatedAtMs: nowMs,
      updatedByName: actorName || 'พนักงาน',
      updatedByUid: actorUid || ''
    };
    await setDoc(
      doc(db, getCollectionPath('settings'), 'billing_terms'),
      { ...payload, updatedAt: serverTimestamp() },
      { merge: true }
    );
    writeSessionCache(BILLING_TERMS_CACHE_TIME_KEY, {
      [BILLING_TERMS_CACHE_KEY]: payload
    });
    setDefaultTermsConfig(payload);
    return payload;
  }, []);

  const upsertLocalProduct = useCallback((product) => {
    if (!product || !product.sku) return;
    const upperSku = String(product.sku).trim().toUpperCase();
    setProducts((prev) => {
      const exists = prev.some((p) => String(p?.sku || '').trim().toUpperCase() === upperSku);
      if (exists) {
        return prev.map((p) =>
          String(p?.sku || '').trim().toUpperCase() === upperSku ? { ...p, ...product } : p
        );
      }
      return [product, ...prev];
    });
  }, []);

  const loadStaffDirectory = useCallback(async (forceRefresh = false) => {
    if (!forceRefresh) {
      const cached = readSessionCache(STAFF_DIR_CACHE_TIME_KEY, [STAFF_DIR_CACHE_KEY]);
      if (Array.isArray(cached?.[STAFF_DIR_CACHE_KEY]) && cached[STAFF_DIR_CACHE_KEY].length > 0) {
        setStaffDirectory(cached[STAFF_DIR_CACHE_KEY]);
        return cached[STAFF_DIR_CACHE_KEY];
      }
    }
    setIsLoadingStaff(true);
    try {
      const list = await getActiveStaffDirectory();
      const safeList = Array.isArray(list) ? list : [];
      writeSessionCache(STAFF_DIR_CACHE_TIME_KEY, {
        [STAFF_DIR_CACHE_KEY]: safeList
      });
      setStaffDirectory(safeList);
      return safeList;
    } catch (err) {
      console.warn('[BillingV2] Staff directory fetch warning:', err);
      return [];
    } finally {
      setIsLoadingStaff(false);
    }
  }, []);

  const refreshShippingRules = useCallback(async () => {
    try {
      const [rules, cfg] = await Promise.all([
        shippingService.getActiveShippingRules?.() || [],
        shippingService.getShippingConfig?.() || { defaultShippingFee: 60 }
      ]);
      const safeRules = Array.isArray(rules) ? rules : [];
      const parsedFee = Number(cfg?.defaultShippingFee);
      const safeDefaultFee = Number.isFinite(parsedFee) && parsedFee >= 0 ? parsedFee : 60;
      writeSessionCache(SHIPPING_CACHE_TIME_KEY, {
        [SHIPPING_RULES_CACHE_KEY]: safeRules,
        [SHIPPING_CONFIG_CACHE_KEY]: { defaultShippingFee: safeDefaultFee }
      });
      setShippingRules(safeRules);
      setDefaultShippingFee(safeDefaultFee);
    } catch (err) {
      console.warn('[BillingV2] Refresh shipping rules warning:', err);
    }
  }, []);

  const refreshFreebies = useCallback(async () => {
    try {
      const freebies = await (freebieService.getActiveFreebies?.() || []);
      const safeF = Array.isArray(freebies) ? freebies : [];
      writeSessionCache(MARKETING_CACHE_KEY_TIME, {
        [MARKETING_CACHE_KEY_PROMOS]: activePromotions,
        [MARKETING_CACHE_KEY_FREEBIES]: safeF
      });
      setActiveFreebies(safeF);
    } catch (err) {
      console.warn('[BillingV2] Refresh freebies warning:', err);
    }
  }, [activePromotions]);

  return {
    products,
    activePromotions,
    activeFreebies,
    refreshFreebies,
    creditConfig,
    shippingRules,
    defaultShippingFee,
    refreshShippingRules,
    defaultTermsConfig,
    saveDefaultTerms,
    upsertLocalProduct,
    staffDirectory,
    isLoadingStaff,
    loadStaffDirectory
  };
}
