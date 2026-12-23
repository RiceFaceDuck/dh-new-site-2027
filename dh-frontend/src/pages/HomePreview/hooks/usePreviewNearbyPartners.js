import { useState, useEffect, useCallback, useMemo } from 'react';
import { fetchAllActivePartners } from '../../../firebase/partnerLocationService';
import { calculateDistance } from '../../../utils/geoUtils';
import { squadConfigService } from '../../../firebase/squadConfigService';
import { PROVIDER_SERVICE_FILTERS } from '../../Providers/hooks/useProvidersList';

const matchesServiceFilter = (partner, filterId) => {
  if (!filterId || filterId === 'all') return true;
  const filterObj = PROVIDER_SERVICE_FILTERS.find((f) => f.id === filterId);
  if (!filterObj || filterObj.keywords.length === 0) return true;
  const haystack = `${partner?.storeName || ''} ${partner?.services || ''} ${partner?.description || ''}`.toLowerCase();
  return filterObj.keywords.some((kw) => haystack.includes(kw.toLowerCase()));
};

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
    // ignore invalid sessionStorage
  }
  return null;
};

/**
 * Isolated providers hook for HomePreview.
 * Renders cached/bundled active partners immediately without blocking on geolocation permission.
 */
export const usePreviewNearbyPartners = () => {
  const [allPartners, setAllPartners] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isActive, setIsActive] = useState(true);
  const [userLocation, setUserLocation] = useState(() => readStoredLocation());
  const [locating, setLocating] = useState(false);
  const [selectedService, setSelectedService] = useState('all');

  useEffect(() => {
    let isMounted = true;

    const loadInitial = async () => {
      try {
        setLoading(true);
        const [config, activePartners] = await Promise.all([
          squadConfigService.getConfig(),
          fetchAllActivePartners()
        ]);

        if (!isMounted) return;
        setIsActive(config?.isActive !== false);
        setAllPartners(Array.isArray(activePartners) ? activePartners : []);
      } catch (error) {
        console.error('Error loading preview partners:', error);
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    loadInitial();

    // Silent non-blocking background GPS refresh if browser already granted permission
    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          if (!isMounted) return;
          const { latitude, longitude } = position.coords;
          try {
            sessionStorage.setItem(
              'dh_user_location',
              JSON.stringify({ lat: latitude, lng: longitude })
            );
            window.dispatchEvent(
              new CustomEvent('dh:location_updated', {
                detail: { lat: latitude, lng: longitude }
              })
            );
          } catch {
            // ignore storage errors
          }
          setUserLocation({ lat: latitude, lng: longitude });
        },
        () => {
          // Calm UI: silent on permission denial or timeout
        },
        { timeout: 8000, enableHighAccuracy: false, maximumAge: 300000 }
      );
    }

    return () => {
      isMounted = false;
    };
  }, []);

  const requestLocation = useCallback(() => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        try {
          sessionStorage.setItem(
            'dh_user_location',
            JSON.stringify({ lat: latitude, lng: longitude })
          );
          window.dispatchEvent(
            new CustomEvent('dh:location_updated', {
              detail: { lat: latitude, lng: longitude }
            })
          );
        } catch {
          // ignore storage errors
        }
        setUserLocation({ lat: latitude, lng: longitude });
        setLocating(false);
      },
      () => {
        // Calm UI: silent on permission denial or timeout
        setLocating(false);
      },
      { timeout: 10000, enableHighAccuracy: true }
    );
  }, []);

  const serviceCounts = useMemo(() => {
    const counts = {};
    PROVIDER_SERVICE_FILTERS.forEach((filter) => {
      counts[filter.id] = allPartners.filter((p) => matchesServiceFilter(p, filter.id)).length;
    });
    return counts;
  }, [allPartners]);

  const filteredPartners = useMemo(() => {
    const filtered =
      selectedService === 'all'
        ? [...allPartners]
        : allPartners.filter((p) => matchesServiceFilter(p, selectedService));

    const withDistances = filtered.map((partner) => {
      let distanceKm = null;
      let formattedDistance = null;
      const lat = Number(partner.latitude ?? partner.lat);
      const lng = Number(partner.longitude ?? partner.lng);

      if (userLocation && Number.isFinite(lat) && Number.isFinite(lng) && lat !== 0 && lng !== 0) {
        distanceKm = calculateDistance(userLocation.lat, userLocation.lng, lat, lng);
        formattedDistance =
          distanceKm < 1
            ? `${Math.round(distanceKm * 1000)} เมตร`
            : `${Math.floor(distanceKm)} กม.`;
      }

      return { ...partner, distanceKm, formattedDistance };
    });

    if (userLocation) {
      withDistances.sort((a, b) => {
        const distA = typeof a.distanceKm === 'number' ? a.distanceKm : Infinity;
        const distB = typeof b.distanceKm === 'number' ? b.distanceKm : Infinity;
        if (distA !== distB) return distA - distB;
        return (b.points || 0) - (a.points || 0);
      });
    } else {
      withDistances.sort((a, b) => (b.points || 0) - (a.points || 0));
    }

    return withDistances;
  }, [allPartners, selectedService, userLocation]);

  const visiblePartners = useMemo(() => filteredPartners.slice(0, 6), [filteredPartners]);

  const resetFilter = useCallback(() => {
    setSelectedService('all');
  }, []);

  return {
    isActive,
    loading,
    locating,
    userLocation,
    requestLocation,
    selectedService,
    setSelectedService,
    serviceCounts,
    filteredPartners,
    visiblePartners,
    allPartnersCount: allPartners.length,
    totalFilteredCount: filteredPartners.length,
    resetFilter
  };
};
