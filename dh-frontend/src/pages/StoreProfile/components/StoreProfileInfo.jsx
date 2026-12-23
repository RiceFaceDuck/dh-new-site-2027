import React, { useState } from 'react';
import StoreProfileDetails from './StoreProfileDetails';
import StoreContactChannels from './StoreContactChannels';
import StoreLocationCard from './StoreLocationCard';
import StoreCertifications from './StoreCertifications';
import PartnerReviews from './PartnerReviews';
import GalleryLightbox from './GalleryLightbox';

const StoreProfileInfo = ({ partner, currentUser }) => {
  const [activeImageIndex, setActiveImageIndex] = useState(null);

  if (!partner) return null;

  return (
    <>
      <div className="mt-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* 1. Service Details & Masonry Gallery */}
        <div className="lg:col-span-8">
          <StoreProfileDetails
            partner={partner}
            onOpenLightbox={(idx) => setActiveImageIndex(idx)}
          />
        </div>

        {/* 2. Contact, Location & Certifications (Sticky Right Rail on Desktop) */}
        <aside className="space-y-5 lg:col-span-4 lg:col-start-9 lg:row-start-1 lg:row-span-2 lg:sticky lg:top-6">
          <StoreContactChannels partner={partner} />
          <StoreLocationCard partner={partner} />
          <StoreCertifications partner={partner} />
        </aside>

        {/* 3. Reviews & Ratings Section (Single Mount) */}
        <div className="lg:col-span-8 lg:col-start-1 lg:row-start-2">
          <PartnerReviews
            partnerId={partner.id}
            ownerId={partner.ownerId}
            currentUser={currentUser}
          />
        </div>
      </div>

      {/* Native <dialog> Lightbox */}
      {activeImageIndex !== null && (
        <GalleryLightbox
          images={partner.galleryImages || []}
          initialIndex={activeImageIndex}
          onClose={() => setActiveImageIndex(null)}
        />
      )}
    </>
  );
};

export default React.memo(StoreProfileInfo);
