import { useState, useEffect } from 'react';
import { fetchActivePromotionsCoupons } from '../firebase/promotionsCouponsService';

export const usePromotionsCoupons = () => {
  const [promotions, setPromotions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetchActivePromotionsCoupons().then((items) => {
      if (active) {
        setPromotions(Array.isArray(items) ? items : []);
        setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  return { promotions, loading };
};
