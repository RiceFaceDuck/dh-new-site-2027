/**
 * Parser for raw Thai address and customer information pastes.
 * Accurately extracts customer store/account name, contact/recipient person,
 * phone, email, lineId, facebook, postal code/zipcode, subdistrict,
 * district, province, courier preference, and shipping notes.
 * 
 * Single Source of Truth (SSOT) across DH Notebook modules.
 * Dual-Key Output for 100% schema parity across Billing and Customers.
 * 
 * @param {string} rawInput - Raw text pasted by cashier or customer
 * @returns {Object} Structured customer and address payload
 */
export const parseCustomerAddress = (rawInput) => {
    if (!rawInput || typeof rawInput !== 'string') {
        return {
            accountName: '',
            contactName: '',
            storeName: '',
            phone: '',
            formattedPhone: '',
            email: '',
            lineId: '',
            facebook: '',
            facebookUrl: '',
            addressLine: '',
            subDistrict: '',
            district: '',
            province: '',
            postalCode: '',
            zipCode: '',
            taxId: '',
            branch: '',
            preferredCourier: '',
            logisticProvider: '',
            shippingNotes: '',
            logisticNote: '',
            rawText: ''
        };
    }

    const text = rawInput.trim();
    let workingText = text;
    let phone = '';
    let email = '';
    let postalCode = '';
    let lineId = '';
    let facebook = '';
    let preferredCourier = '';
    let shippingNotes = '';
    let subDistrict = '';
    let district = '';
    let province = '';
    let storeName = '';
    let contactName = '';
    let taxId = '';
    let branch = '';

    // 0. Tax ID (13 digits) & Branch extraction BEFORE phone extraction (prevents 13-digit Tax ID from matching 10-digit phone)
    const taxIdLabelRegex = /(?:เลขประจำตัวผู้เสียภาษี(?:อากร)?|ประจำตัวผู้เสียภาษี(?:อากร)?|เลขที่ผู้เสียภาษี(?:อากร)?|เลขผู้เสียภาษี(?:อากร)?|ผู้เสียภาษี(?:อากร)?|เลขภาษี|เลขทะเบียนนิติบุคคล|ทะเบียนนิติบุคคล|เลขที่นิติบุคคล|เลขนิติบุคคล|เลขทะเบียนการค้า|ทะเบียนการค้า|เลขประจำตัวประชาชน|เลขบัตร(?:ประจำตัว)?ประชาชน|tax(?:\s*id|\s*no\.?)?|vat(?:\s*id|\s*no\.?)?|juristic(?:\s*id|\s*no\.?)?|tin)\s*[:.#-]?\s*([0-9][0-9\-\s]{11,16}[0-9])/i;
    const taxIdMatch = workingText.match(taxIdLabelRegex);
    if (taxIdMatch) {
        const digits = taxIdMatch[1].replace(/\D/g, '');
        if (digits.length === 13) {
            taxId = digits;
            workingText = workingText.replace(taxIdMatch[0], ' ');
        }
    }
    // Fallback: standalone 13-digit Tax ID / National ID without label (e.g. "0105559046972" or "0-1055-59046-97-2")
    if (!taxId) {
        const standalone13Match = workingText.match(/(?<!\d)(\d{13}|\d-\d{4}-\d{5}-\d{2}-\d)(?!\d)/);
        if (standalone13Match) {
            const digits = standalone13Match[1].replace(/\D/g, '');
            if (digits.length === 13) {
                taxId = digits;
                workingText = workingText.replace(standalone13Match[0], ' ');
            }
        }
    }

    const branchParenMatch = workingText.match(/\(\s*(สำนักงานใหญ่|สาขา[^)]*|head\s*office|branch[^)]*)\s*\)/i);
    if (branchParenMatch) {
        branch = branchParenMatch[1].trim();
        workingText = workingText.replace(branchParenMatch[0], ' ');
    }

    // 1. Phone extraction (+66 or 0 prefix, 9-10 digits) - Multi-phone preservation
    const phoneMatches = workingText.match(/(?:\+?66|0)[- ]?\d{1,2}[- ]?\d{3,4}[- ]?\d{3,4}/g);
    const phones = [];
    if (phoneMatches && phoneMatches.length > 0) {
        for (const rawPhone of phoneMatches) {
            let cleaned = rawPhone.replace(/\D/g, '');
            if (cleaned.startsWith('66') && cleaned.length >= 10) {
                cleaned = '0' + cleaned.substring(2);
            }
            if (cleaned.length >= 9 && cleaned.length <= 10 && !phones.includes(cleaned)) {
                phones.push(cleaned);
            }
        }

        if (phones.length > 0) {
            // Prioritize mobile phone (08x, 09x, 06x) as primary contact phone
            const mobile = phones.find(p => /^(08|09|06)/.test(p));
            phone = mobile || phones[0];

            // Clean extracted phone numbers from working text
            for (const p of phoneMatches) {
                workingText = workingText.replace(p, ' ');
            }
            workingText = workingText.replace(/(?:เบอร์โทรศัพท์|เบอร์โทร|เบอร์|โทร|tel|phone|mobile)\.?\s*:?/gi, ' ');
            // Only strip standalone slashes (e.g. phone separators "081... / 082...") — preserve house numbers like "466/227"
            workingText = workingText.replace(/(?<!\d)\/(?!\d)/g, ' ');
            workingText = workingText.replace(/[\,\;]/g, ' ');
        }
    }

    let formattedPhone = phone;
    if (phone.length === 10) {
        formattedPhone = `${phone.substring(0, 3)}-${phone.substring(3, 6)}-${phone.substring(6)}`;
    } else if (phone.length === 9) {
        formattedPhone = `${phone.substring(0, 2)}-${phone.substring(2, 5)}-${phone.substring(5)}`;
    }

    // 2. Email extraction
    const emailMatches = workingText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g);
    if (emailMatches && emailMatches.length > 0) {
        email = emailMatches[0];
        workingText = workingText.replace(email, ' ');
        workingText = workingText.replace(/(?:อีเมล|email|e-mail)\s*:?/gi, ' ');
    }

    // 3. Preferred courier identification
    const couriers = [
        { name: 'Flash', regex: /(?:ขนส่ง\s*)?flash(?:\s*express)?/i },
        { name: 'Kerry', regex: /(?:ขนส่ง\s*)?kerry(?:\s*express)?/i },
        { name: 'KEX', regex: /(?:ขนส่ง\s*)?\bkex\b/i },
        { name: 'J&T', regex: /(?:ขนส่ง\s*)?j&t(?:\s*express)?/i },
        { name: 'ไปรษณีย์ไทย', regex: /(?:ขนส่ง\s*)?(?:ไปรษณีย์ไทย|\bปณ\b|ems)/i },
        { name: 'Nim Express', regex: /(?:ขนส่ง\s*)?nim\s*express/i },
        { name: 'Shopee Express', regex: /(?:ขนส่ง\s*)?(?:shopee\s*express|\bspx\b)/i },
        { name: 'Best Express', regex: /(?:ขนส่ง\s*)?best\s*express/i }
    ];
    for (const c of couriers) {
        const match = workingText.match(c.regex);
        if (match) {
            preferredCourier = c.name;
            workingText = workingText.replace(match[0], ' ');
            break;
        }
    }

    // 4. Line by line parsing for explicit labels, social media, shipping notes
    const rawLines = workingText.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    const retainedLines = [];

    for (const line of rawLines) {
        let currentLine = line;

        // Check explicit Store label
        const storeLabelMatch = currentLine.match(/^(?:ชื่อร้าน|ชื่อบริษัท|ร้านค้า)\s*:?\s*([^\n\r]+)/i);
        if (storeLabelMatch && storeLabelMatch[1]) {
            storeName = storeLabelMatch[1].trim();
            continue;
        }

        // Check explicit Contact / Recipient label
        const contactLabelMatch = currentLine.match(/^(?:ชื่อผู้รับ|ชื่อผู้ติดต่อ|ผู้รับ|ผู้ติดต่อ|ชื่อ-สกุล)\s*:?\s*([^\n\r]+)/i);
        if (contactLabelMatch && contactLabelMatch[1]) {
            contactName = contactLabelMatch[1].trim();
            continue;
        }

        // Social media
        const lower = currentLine.toLowerCase();
        if (lower.includes('line:') || lower.includes('line id:') || lower.startsWith('line ') || (lower.startsWith('@') && !lower.includes(' '))) {
            const m = currentLine.match(/(?:line\s*id\s*:?|line\s*:?|@)\s*([^\s,]+)/i);
            if (m && m[1]) {
                lineId = m[1].startsWith('@') ? m[1] : (currentLine.includes('@') ? `@${m[1]}` : m[1]);
                continue;
            }
        }
        if (lower.includes('facebook') || lower.includes('fb:') || lower.includes('fb page') || lower.includes('facebook.com')) {
            const m = currentLine.match(/(?:facebook\s*:?|fb\s*:?)\s*([^\s,]+)/i);
            if (m && m[1]) {
                facebook = m[1];
                continue;
            }
        }
        if (lower.includes('หมายเหตุ') || lower.includes('โน้ต') || lower.startsWith('ฝาก') || lower.includes('ห้าม')) {
            shippingNotes = currentLine.replace(/^(หมายเหตุ|โน้ต)\s*:?\s*/i, '').trim();
            continue;
        }

        retainedLines.push(currentLine);
    }

    workingText = retainedLines.join('\n');

    // 5. Postal code extraction (5 digits starting with 1-9)
    const postalMatches = workingText.match(/\b[1-9]\d{4}\b/g);
    if (postalMatches && postalMatches.length > 0) {
        postalCode = postalMatches[postalMatches.length - 1];
        workingText = workingText.replace(new RegExp(`\\b${postalCode}\\b`), ' ');
    }

    // 6. Province, District, SubDistrict extraction
    // Bangkok / Krung Thep special detection (supports กทม, กรุงเทพ, กรุงเทพฯ, กรุงเทพมหานคร without จ. prefix)
    const bkkMatch = workingText.match(/(?:^|\s+)(?:จ\.|จังหวัด\s*)?(กรุงเทพมหานคร|กรุงเทพฯ|กรุงเทพ|กทม)(?:\s+|$)/i);
    if (bkkMatch) {
        province = 'กรุงเทพมหานคร';
        workingText = workingText.replace(bkkMatch[0], ' ');
    } else {
        const provMatch = workingText.match(/(?<=^|[\s,/])(?:จ\.|จังหวัด)\s*([^\s,1-9\n\r]+)/);
        if (provMatch && provMatch[1] && !/\.\S/.test(provMatch[1])) {
            province = provMatch[1].trim();
            workingText = workingText.replace(provMatch[0], ' ');
        }
    }

    const distMatch = workingText.match(/(?<=^|[\s,/])(?:อ\.|อำเภอ|เขต)\s*([^\s,1-9\n\r]+)/);
    if (distMatch && distMatch[1] && !/\.\S/.test(distMatch[1])) {
        district = distMatch[1].trim();
        workingText = workingText.replace(distMatch[0], ' ');
    }

    // Multiple subdistrict or adjacent handling
    const subDistRegex = /(?<=^|[\s,/])(?:ต\.|ตำบล|แขวง)\s*([^\s,1-9\n\r]+)/g;
    const subDistMatches = [...workingText.matchAll(subDistRegex)].filter(
        (m) => m[1] && !/\.\S/.test(m[1])
    );
    if (subDistMatches.length > 0) {
        // Prefer the last subdistrict if multiple (in Thai addresses, the real one is usually right before district)
        const chosenSubDist = subDistMatches[subDistMatches.length - 1];
        subDistrict = chosenSubDist[1].trim();
        workingText = workingText.replace(chosenSubDist[0], ' ');
    }

    // Clean address labels
    workingText = workingText.replace(/(?:\s+|^|\n)\s*(?:ที่อยู่จัดส่ง|ที่อยู่ส่งสินค้า|ที่อยู่|จัดส่ง|ส่งที่|ส่งถึง)\s*:?/gi, '\n');

    // 7. Separation of Store Name, Contact Person, and Address Line
    const addressPrefixRegex = /(?:^|\s+)(บ้านเลขที่|เลขที่|\d+\/\d+|ม\.|หมู่|ถ\.|ถนน|ซ\.|ซอย|อาคาร|ตึก|ชั้น|โครงการ|ห้อง|\d+\s*(?:ม\.|หมู่))/i;
    const personHonorificRegex = /^(?:นาย|นาง|น\.ส\.|นางสาว|คุณ|ช่าง|อ\.|ดร\.|ทพ\.|พญ\.|นพ\.|พ\.ต\.|ด\.ต\.|ร\.ต\.|ร\.อ\.|ว่าที่ร้อยตรี|ม\.ล\.|ม\.ร\.ว\.|Mr\.|Mrs\.|Ms\.|Miss\b|Dr\.|Khun\b)/i;
    const storePrefixRegex = /^(?:ร้าน|บจก\.|บริษัท|หจก\.|ห้างหุ้นส่วนจำกัด|คลินิก|อู่|ฟาร์ม|ศูนย์|สำนักงาน|เพจ|กลุ่ม|สตูดิโอ|บมจ\.)/i;
    // Leading legacy customer code before store/customer name (e.g. "9868 ร้าน it support", "9868 อีซี่เทค")
    // Numbers BEFORE name = part of store name; numbers AFTER name remain normal (house no. / phone / zip)
    const leadingCodeStoreRegex = /^\d{2,6}\s+(?:ร้าน|บจก\.|บริษัท|หจก\.|ห้างหุ้นส่วนจำกัด|คลินิก|อู่|ฟาร์ม|ศูนย์|สำนักงาน|เพจ|กลุ่ม|สตูดิโอ|บมจ\.|[a-zA-Z\u0E00-\u0E7F]{2,})/i;
    const personHonorificInTextRegex = /(?:^|\s+)(?:นาย|นาง|น\.ส\.|นางสาว|คุณ|ช่าง|อ\.|ดร\.|ทพ\.|พญ\.|นพ\.|พ\.ต\.|ด\.ต\.|ร\.ต\.|ร\.อ\.|ว่าที่ร้อยตรี|ม\.ล\.|ม\.ร\.ว\.|Mr\.|Mrs\.|Ms\.|Miss|Dr\.|Khun)(?:\s+|$)/i;
    const storePrefixInTextRegex = /(?:^|\s+)(?:ร้าน|บจก\.|บริษัท|หจก\.|ห้างหุ้นส่วนจำกัด|คลินิก|อู่|ฟาร์ม|ศูนย์|สำนักงาน|เพจ|กลุ่ม|สตูดิโอ|บมจ\.)(?:\s+|$)/i;

    const splitCompoundName = (text) => {
        if (!text) return null;

        // Detect "StoreName (ContactPerson)" pattern (e.g. "Micro computer & Service (โปษยา ผั่งวิภาส)")
        const parenMatch = text.match(/^([^(]+)\s*\(([^)]+)\)$/);
        if (parenMatch) {
            return {
                store: parenMatch[1].trim(),
                contact: parenMatch[2].trim()
            };
        }

        const s = storePrefixInTextRegex.exec(text);
        const p = personHonorificInTextRegex.exec(text);
        if (s && p) {
            if (s.index < p.index) {
                return {
                    store: text.substring(s.index, p.index).trim(),
                    contact: text.substring(p.index).trim()
                };
            } else {
                return {
                    contact: text.substring(p.index, s.index).trim(),
                    store: text.substring(s.index).trim()
                };
            }
        }
        return null;
    };

    const linesAfterGeog = workingText.split(/\r?\n/)
        .map(l => l.replace(/[,;:]+/g, ' ').replace(/\s+/g, ' ').trim())
        .filter(Boolean);

    let addressLines = [];

    for (let i = 0; i < linesAfterGeog.length; i++) {
        let line = linesAfterGeog[i];

        // Check if line contains an address indicator
        const addrMatch = line.match(addressPrefixRegex);

        if (addrMatch) {
            const splitIdx = addrMatch.index;
            let beforeAddr = line.substring(0, splitIdx).trim();
            let fromAddr = line.substring(splitIdx).trim();

            // If beforeAddr ends with a trailing house number (e.g. "Mr.Kyaw Thu Zin 466" before "ถนน ..."),
            // move that house number into fromAddr so the customer name stays clean.
            const trailingHouseNumMatch = beforeAddr.match(/^([^\d]+?)\s+(\d+(?:\/\d+)?)$/);
            if (trailingHouseNumMatch && trailingHouseNumMatch[1].trim().length >= 2) {
                beforeAddr = trailingHouseNumMatch[1].trim();
                fromAddr = `${trailingHouseNumMatch[2]} ${fromAddr}`.trim();
            }

            if (beforeAddr) {
                const compound = splitCompoundName(beforeAddr);
                if (compound) {
                    if (!storeName) storeName = compound.store;
                    if (!contactName) contactName = compound.contact;
                    if (fromAddr) addressLines.push(fromAddr);
                } else if ((storePrefixRegex.test(beforeAddr) || leadingCodeStoreRegex.test(beforeAddr)) && !storeName) {
                    storeName = beforeAddr;
                    if (fromAddr) addressLines.push(fromAddr);
                } else if (personHonorificRegex.test(beforeAddr) && !contactName) {
                    contactName = beforeAddr;
                    if (fromAddr) addressLines.push(fromAddr);
                } else if (!storeName && !contactName && !/\d/.test(beforeAddr)) {
                    contactName = beforeAddr;
                    if (fromAddr) addressLines.push(fromAddr);
                } else {
                    // It's part of the address (e.g. house number "88" before "ซ.รามคำแหง")
                    addressLines.push(line);
                }
            } else {
                if (fromAddr) addressLines.push(fromAddr);
            }
        } else {
            // Line does NOT contain explicit address prefix
            const compound = splitCompoundName(line);
            if (compound) {
                if (!storeName) storeName = compound.store;
                if (!contactName) contactName = compound.contact;
            } else if ((storePrefixRegex.test(line) || leadingCodeStoreRegex.test(line)) && !storeName) {
                storeName = line;
            } else if (personHonorificRegex.test(line) && !contactName) {
                contactName = line;
            } else if (!contactName && linesAfterGeog.length > 1 && i === 0 && !storeName) {
                // First line with no address prefix is likely contact or store
                contactName = line;
            } else if (storeName && !contactName) {
                contactName = line;
            } else if (contactName && !storeName && storePrefixRegex.test(line)) {
                storeName = line;
            } else {
                addressLines.push(line);
            }
        }
    }

    // Clean prefixes from names
    if (storeName) {
        storeName = storeName.replace(/^(?:ชื่อร้าน|ชื่อบริษัท|ร้านค้า)\s*:?\s*/i, '').trim();
    }
    if (contactName) {
        contactName = contactName.replace(/^(?:ชื่อผู้รับ|ชื่อผู้ติดต่อ|ผู้รับ|ผู้ติดต่อ|ชื่อ-สกุล|ชื่อ)\s*:?\s*/i, '').trim();
    }

    // Resolve accountName vs contactName
    let finalAccountName = '';
    let finalContactName = '';

    if (storeName && contactName) {
        finalAccountName = storeName;
        finalContactName = contactName;
    } else if (storeName && !contactName) {
        finalAccountName = storeName;
        finalContactName = storeName;
    } else if (!storeName && contactName) {
        finalAccountName = contactName;
        finalContactName = contactName;
    } else {
        if (addressLines.length > 1 && !addressPrefixRegex.test(addressLines[0])) {
            const potentialName = addressLines.shift();
            finalAccountName = potentialName;
            finalContactName = potentialName;
        } else if (addressLines.length > 0) {
            // Try extracting leading name before house number on single-line input (e.g. "Mr.Kyaw Thu Zin 466/227 ...")
            const leadingNameMatch = addressLines[0].match(/^([^\d]{2,}?)\s+(\d+(?:\/\d+)?\b.*)$/);
            if (leadingNameMatch && !addressPrefixRegex.test(leadingNameMatch[1].trim())) {
                finalAccountName = leadingNameMatch[1].trim();
                finalContactName = finalAccountName;
                addressLines[0] = leadingNameMatch[2].trim();
            } else {
                // Never fabricate placeholder text 'ลูกค้าใหม่' — leave empty so user/UI prompts cleanly
                finalAccountName = '';
                finalContactName = '';
            }
        } else {
            finalAccountName = '';
            finalContactName = '';
        }
    }

    // Clean address line
    let cleanAddress = addressLines.join(' ')
        .replace(/\s+/g, ' ')
        .replace(/[.,\s]+$/, '')
        .trim();

    if (!cleanAddress && addressLines.length > 0) {
        cleanAddress = addressLines.join(' ').trim();
    }

    const formattedPhones = phones.map(p => {
        if (p.length === 10) return `${p.substring(0, 3)}-${p.substring(3, 6)}-${p.substring(6)}`;
        if (p.length === 9) return `${p.substring(0, 2)}-${p.substring(2, 5)}-${p.substring(5)}`;
        return p;
    });

    return {
        accountName: finalAccountName,
        contactName: finalContactName,
        storeName: storeName || finalAccountName,
        phone,
        phoneNumber: phone,
        phones: phones.length > 0 ? phones : (phone ? [phone] : []),
        formattedPhone,
        formattedPhones,
        email,
        lineId,
        facebook,
        facebookUrl: facebook,
        addressLine: cleanAddress,
        subDistrict,
        district,
        province,
        postalCode,
        zipCode: postalCode,
        taxId,
        branch,
        preferredCourier,
        logisticProvider: preferredCourier,
        shippingNotes,
        logisticNote: shippingNotes,
        rawText: text,
        rawAddress: cleanAddress
    };
};

// Aliases for multi-module compatibility
export const parseThaiAddress = parseCustomerAddress;
export default parseCustomerAddress;
