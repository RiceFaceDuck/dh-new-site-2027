import { extractProvinceFromPartner, extractDistrictFromAddress } from './thaiProvinces';

export const SITE_URL = 'https://dh-servicehub.com';
export const SITE_NAME = 'DH-Servicehub (DH Notebook)';
export const DEFAULT_OG_IMAGE = `${SITE_URL}/logo.png`;
export const CONTACT_LINKS = [
  'https://www.dhnotebook.com/',
  'https://www.facebook.com/dhnotebookonlineshop',
  'https://line.me/R/ti/p/@dhnotebook',
  'https://m.me/dhnotebook'
];

/**
 * Build a clean canonical URL without query strings or hash fragments.
 * @param {string} pathname
 * @returns {string}
 */
export const buildCanonicalUrl = (pathname = '/') => {
  const raw = String(pathname || '/').split('?')[0].split('#')[0].trim();
  const normalized = raw.startsWith('/') ? raw : `/${raw}`;
  if (normalized === '/') return `${SITE_URL}/`;
  return `${SITE_URL}${normalized.replace(/\/+$/, '')}`;
};

export const buildOrganizationJsonLd = () => ({
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: 'DH Notebook (DH-Servicehub)',
  alternateName: ['DH Notebook', 'DH-Servicehub'],
  url: `${SITE_URL}/`,
  logo: DEFAULT_OG_IMAGE,
  description:
    'ศูนย์รวมร้านซ่อมคอมพิวเตอร์-โน๊ตบุ๊คทั่วไทย และคลังอะไหล่โน๊ตบุ๊คคุณภาพครบวงจร พร้อมโปรแกรมเช็คสเปคช่วยเทียบอะไหล่',
  areaServed: {
    '@type': 'Country',
    name: 'Thailand'
  },
  sameAs: CONTACT_LINKS
});

export const buildWebSiteJsonLd = () => ({
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: SITE_NAME,
  url: `${SITE_URL}/`
});

/**
 * Build BreadcrumbList schema from [{ name, path }] items.
 * @param {Array<{ name: string, path: string }>} items
 */
export const buildBreadcrumbJsonLd = (items = []) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: items.map((item, idx) => ({
    '@type': 'ListItem',
    position: idx + 1,
    name: item.name,
    item: buildCanonicalUrl(item.path)
  }))
});

export const buildHomeFaqJsonLd = () => ({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: [
    {
      '@type': 'Question',
      name: 'หาร้านซ่อมคอมหรือร้านซ่อมโน๊ตบุ๊คใกล้ฉันบน DH-Servicehub ได้อย่างไร?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'เข้าหน้าค้นหาช่าง (/providers) แล้วกดปุ่ม "เรียงตามร้านใกล้ฉัน" เพื่อใช้พิกัด GPS เรียงร้านซ่อมคอมและโน๊ตบุ๊คพาร์ทเนอร์ที่ใกล้ที่สุด พร้อมกรองตามอาการเสียได้ทันที'
      }
    },
    {
      '@type': 'Question',
      name: 'ไม่รู้รุ่นอะไหล่โน๊ตบุ๊คที่ต้องใช้ จะเช็คยังไง?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'สามารถใช้โปรแกรมสแกนเช็คสเปคโน๊ตบุ๊คฟรีที่หน้า /hardware-scanner เพื่อตรวจสอบรุ่นเครื่องและสเปค หรือทัก LINE OA @dhnotebook เพื่อส่งรูปให้ทีมช่างช่วยเทียบอะไหล่ที่ตรงสเปกหรือใกล้เคียงที่ใช้แทนกันได้'
      }
    },
    {
      '@type': 'Question',
      name: 'DH Notebook มีอะไหล่โน๊ตบุ๊คประเภทไหนบ้าง?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'มีอะไหล่โน๊ตบุ๊คครบวงจร เช่น หน้าจอโน๊ตบุ๊ค คีย์บอร์ด สายชาร์จ อะแดปเตอร์ พัดลมระบายความร้อน บานพับ สายแพรจอ และลำโพง พร้อมจัดส่งทั่วประเทศไทย'
      }
    },
    {
      '@type': 'Question',
      name: 'ร้านซ่อมคอมพาร์ทเนอร์ใน DH-Servicehub ติดต่อโดยตรงได้ไหม?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'ติดต่อได้โดยตรงทุกร้าน ในหน้าโปรไฟล์ร้านค้า (/store/:id) มีเบอร์โทรศัพท์ ปุ่มเปิด Google Maps, LINE และ Messenger ของร้านนั้นๆ ครบถ้วน'
      }
    }
  ]
});

export const buildProvidersFaqJsonLd = () => ({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: [
    {
      '@type': 'Question',
      name: 'ค้นหาร้านซ่อมคอมใกล้ฉันใน DH-Servicehub ใช้ยังไง?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'กดปุ่ม "เรียงตามร้านใกล้ฉัน" เพื่อคำนวณระยะทางจริงจากพิกัด GPS และเลือกดูร้านซ่อมคอมที่ใกล้บ้านที่สุดได้ทันที'
      }
    },
    {
      '@type': 'Question',
      name: 'มีบริการซ่อมอาการอะไรบ้าง?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'รองรับการกรองร้านตามอาการ เช่น ซ่อมเมนบอร์ด เปิดไม่ติด, เปลี่ยนจอโน๊ตบุ๊ค, ซ่อม MacBook, ซ่อมปริ้นเตอร์, อัปเกรด SSD/RAM ลงโปรแกรม และซ่อมมือถือ'
      }
    },
    {
      '@type': 'Question',
      name: 'ติดต่อร้านซ่อมคอมและดูพิกัดร้านได้อย่างไร?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'กดเข้าไปที่หน้าร้านแต่ละร้านเพื่อดูเบอร์โทร ลิงก์นำทาง Google Maps ช่องทาง LINE/Messenger และรีวิวจากผู้ใช้งานจริง'
      }
    }
  ]
});

export const buildHardwareScannerFaqJsonLd = () => ({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: [
    {
      '@type': 'Question',
      name: 'วิธีเช็กรุ่นหน้าจอโน๊ตบุ๊ค (Part Number / Pin / Hz) ก่อนสั่งซื้อทำอย่างไร?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'ใช้โปรแกรม DH Hardware Scanner บนหน้า /hardware-scanner เพื่ออ่านรหัส Panel หน้าจอได้โดยไม่ต้องแกะเครื่อง แล้วนำรหัสไปค้นหาหรือทัก LINE @dhnotebook ให้ทีมช่างเทียบสเปก 30 Pin / 40 Pin และความถี่ Hz ที่ใช้แทนกันได้'
      }
    },
    {
      '@type': 'Question',
      name: 'วิธีดูสเปกสายชาร์จโน๊ตบุ๊ค (โวลต์ V / แอมป์ A / ขนาดหัวแจ็ค) ให้เหมาะกับเครื่อง?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'ดูค่า Output (เช่น 19V 3.42A) บนฉลากอะแดปเตอร์ตัวเดิมหรือใต้เครื่องโน๊ตบุ๊ค พร้อมเทียบขนาดหัวแจ็ค แล้วเลือกดูในหมวดสายชาร์จ (/category/adapter) หรือส่งรูปให้แอดมินช่วยเช็กให้ได้'
      }
    },
    {
      '@type': 'Question',
      name: 'ไม่ทราบรหัสคีย์บอร์ดหรือพัดลมระบายความร้อนโน๊ตบุ๊ค ต้องเช็กอย่างไร?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'สามารถใช้ชื่อรุ่นโน๊ตบุ๊คที่สติกเกอร์ใต้เครื่องค้นหาในหมวดคีย์บอร์ด (/category/keyboard) หรือพัดลม (/category/cooling) หรือถ่ายรูปแป้นพิมพ์และใต้เครื่องส่งให้ทีมงานช่วยเทียบ'
      }
    },
    {
      '@type': 'Question',
      name: 'ซื้ออะไหล่แล้วต้องการให้ช่างช่วยเปลี่ยน หาร้านซ่อมโน๊ตบุ๊คใกล้บ้านได้อย่างไร?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'เข้าไปที่หน้าค้นหาร้านซ่อมคอมใกล้ฉัน (/providers) แล้วกดเรียงตามร้านใกล้ฉันด้วย GPS หรือเลือกตามจังหวัดเพื่อติดต่อร้านซ่อมพาร์ทเนอร์ใกล้บ้านได้โดยตรง'
      }
    }
  ]
});

/**
 * Build ItemList JSON-LD for active repair shops (up to 30 items).
 * @param {Array<Object>} partners
 */
export const buildProvidersItemListJsonLd = (partners = []) => {
  const validPartners = Array.isArray(partners) ? partners.slice(0, 30).filter((p) => p && p.id) : [];
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'รายชื่อร้านซ่อมคอมและร้านซ่อมโน๊ตบุ๊คพาร์ทเนอร์ DH-Servicehub',
    numberOfItems: validPartners.length,
    itemListElement: validPartners.map((p, index) => {
      const storeUrl = buildCanonicalUrl(`/store/${encodeURIComponent(p.id)}`);
      const item = {
        '@type': 'ComputerRepair',
        name: p.storeName || p.partnerName || 'ร้านซ่อมคอมพาร์ทเนอร์',
        url: storeUrl,
        ...(p.services || p.description ? { description: p.services || p.description } : {}),
        ...(p.phone ? { telephone: p.phone } : {}),
        ...(p.address
          ? {
              address: {
                '@type': 'PostalAddress',
                streetAddress: p.address,
                ...(extractDistrictFromAddress(p.address)
                  ? { addressLocality: extractDistrictFromAddress(p.address) }
                  : {}),
                ...(extractProvinceFromPartner(p)
                  ? { addressRegion: extractProvinceFromPartner(p) }
                  : {}),
                addressCountry: 'TH'
              }
            }
          : {})
      };
      return {
        '@type': 'ListItem',
        position: index + 1,
        url: storeUrl,
        item
      };
    })
  };
};

/**
 * Build ComputerRepair JSON-LD for a single store profile.
 * @param {Object} partner
 */
export const buildStoreJsonLd = (partner) => {
  if (!partner) return null;
  const storeId = partner.id || partner.partnerId;
  const storeUrl = buildCanonicalUrl(`/store/${encodeURIComponent(storeId || '')}`);
  const lat = Number(partner.latitude);
  const lng = Number(partner.longitude);
  const hasGeo = Number.isFinite(lat) && Number.isFinite(lng) && lat !== 0 && lng !== 0;

  const sameAs = [
    partner.websiteUrl,
    partner.youtubeUrl,
    partner.tiktokUrl,
    partner.shopeeUrl,
    partner.lazadaUrl,
    partner.messengerUrl,
    partner.lineUrl
  ].filter((u) => typeof u === 'string' && u.startsWith('http'));

  const image =
    typeof partner.storeImage === 'string' && partner.storeImage.startsWith('http')
      ? partner.storeImage
      : DEFAULT_OG_IMAGE;

  return {
    '@context': 'https://schema.org',
    '@type': 'ComputerRepair',
    name: partner.storeName || partner.displayName || 'ร้านซ่อมคอมพาร์ทเนอร์',
    url: storeUrl,
    image,
    description:
      partner.richDescription ||
      partner.services ||
      partner.description ||
      'บริการซ่อมคอมพิวเตอร์ โน๊ตบุ๊ค และเปลี่ยนอะไหล่โน๊ตบุ๊ค',
    ...(partner.phone ? { telephone: partner.phone } : {}),
    ...(partner.address
      ? {
          address: {
            '@type': 'PostalAddress',
            streetAddress: partner.address,
            ...(extractDistrictFromAddress(partner.address)
              ? { addressLocality: extractDistrictFromAddress(partner.address) }
              : {}),
            ...(extractProvinceFromPartner(partner)
              ? { addressRegion: extractProvinceFromPartner(partner) }
              : {}),
            addressCountry: 'TH'
          }
        }
      : {}),
    ...(hasGeo
      ? {
          geo: {
            '@type': 'GeoCoordinates',
            latitude: lat,
            longitude: lng
          }
        }
      : {}),
    ...(partner.googleMapLink ? { hasMap: partner.googleMapLink } : {}),
    ...(partner.openHours ? { openingHours: partner.openHours } : {}),
    ...(sameAs.length > 0 ? { sameAs } : {})
  };
};
