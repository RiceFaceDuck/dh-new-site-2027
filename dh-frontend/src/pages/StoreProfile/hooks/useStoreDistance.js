import { useState, useEffect, useCallback } from 'react';
import { calculateDistance } from '../../../utils/geoUtils';

const readStoredLocation = () => {
  try {
    const raw = sessionStorage.getItem('dh_user_location');
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const lat = Number(parsed?.lat);
    const lng = Number(parsed?.lng);
    if (Number.isFinite(lat) && Number.isFinite(lng) && lat !== 0 && lng !== 0) {
      return { lat, lng };
    }
  } catch {
    // ignore storage errors
  }
  return null;
};

const formatKm = (km) => {
  if (!Number.isFinite(km)) return null;
  return km < 1 ? `${Math.round(km * 1000)} เมตร` : `${Math.floor(km)} กม.`;
};

/**
 * SRP Hook for computing real GPS distance to a partner store (0 Firestore reads).
 * Reads sessionStorage('dh_user_location') and subscribes to 'dh:location_updated'.
 */
export const useStoreDistance = (partner) => {
  const storeLat = Number(partner?.latitude ?? partner?.storeProfile?.latitude ?? 0);
  const storeLng = Number(partner?.longitude ?? partner?.storeProfile?.longitude ?? 0);
  const hasStoreCoords =
    Number.isFinite(storeLat) &&
    Number.isFinite(storeLng) &&
    storeLat !== 0 &&
    storeLng !== 0;

  const [userCoords, setUserCoords] = useState(() => readStoredLocation());
  const [locating, setLocating] = useState(false);

  useEffect(() => {
    const handleLocationUpdate = (event) => {
      const detail = event?.detail;
      if (detail && Number.isFinite(Number(detail.lat)) && Number.isFinite(Number(detail.lng))) {
        setUserCoords({ lat: Number(detail.lat), lng: Number(detail.lng) });
      } else {
        setUserCoords(readStoredLocation());
      }
    };

    window.addEventListener('dh:location_updated', handleLocationUpdate);
    return () => window.removeEventListener('dh:location_updated', handleLocationUpdate);
  }, []);

  const requestGps = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation || locating) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const coords = {
          lat: position.coords.latitude,
          lng: position.coords.longitude
        };
        try {
          sessionStorage.setItem('dh_user_location', JSON.stringify(coords));
          window.dispatchEvent(new CustomEvent('dh:location_updated', { detail: coords }));
        } catch {
          // ignore storage errors
        }
        setUserCoords(coords);
        setLocating(false);
      },
      () => {
        // Calm UI: silent on denial or timeout
        setLocating(false);
      },
      { timeout: 10000, enableHighAccuracy: true, maximumAge: 300000 }
    );
  }, [locating]);

  const distanceText =
    hasStoreCoords && userCoords
      ? formatKm(calculateDistance(userCoords.lat, userCoords.lng, storeLat, storeLng))
      : null;

  return {
    hasStoreCoords,
    distanceText,
    locating,
    requestGps
  };
};

export default useStoreDistance;
