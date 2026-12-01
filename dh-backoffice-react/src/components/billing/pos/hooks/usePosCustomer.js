import { useState, useMemo } from 'react';

const extractPhoneDigits = (text) => {
    const match = String(text || '').match(/0\d[\d\s-]{7,11}\d/);
    if (!match) return '';
    const digits = match[0].replace(/\D/g, '');
    return (digits.length >= 9 && digits.length <= 10) ? digits : '';
};

const normalizeDigits = (val) => String(val || '').replace(/\D/g, '');

const extractLeadingStoreKeyword = (text) => {
    const firstLine = String(text || '').split(/\r?\n/)[0].trim();
    // Cut before room/house number or "โทร" / "Tel"
    const cleaned = firstLine
        .replace(/(?:โทร|tel\.?|เบอร์)\s*[:.]?\s*0[\d\s-]+/gi, '')
        .replace(/\b(?:ห้อง|ชั้น|เลขที่|หมู่|ม\.|ถ\.|ถนน|ซ\.|ซอย|แขวง|ตำบล|ต\.|เขต|อำเภอ|อ\.).*/i, '')
        .replace(/\s+\d+(?:\/\d+)?\b.*/, '')
        .replace(/\(.*?\)/g, '')
        .trim();
    return cleaned.length >= 3 ? cleaned.toLowerCase() : '';
};

export function usePosCustomer(customers) {
    const [customerSearchText, setCustomerSearchText] = useState('');
    const [showCustDropdown, setShowCustDropdown] = useState(false);

    const filteredCustomers = useMemo(() => {
        const raw = customerSearchText.trim();
        if (!raw) return customers.slice(0, 10);
        const q = raw.toLowerCase();
        const qDigits = normalizeDigits(raw);

        // 1. Direct substring match
        const directMatches = customers.filter(c => {
            const phoneDigits = normalizeDigits(c.phone || c.phoneNumber || '');
            return (
                (c.accountName || '').toLowerCase().includes(q) ||
                (c.storeName || '').toLowerCase().includes(q) ||
                (c.branch || '').toLowerCase().includes(q) ||
                (c.firstName || '').toLowerCase().includes(q) ||
                (c.displayName || '').toLowerCase().includes(q) ||
                (c.email || '').toLowerCase().includes(q) ||
                (c.phone || '').includes(raw) ||
                (qDigits.length >= 6 && phoneDigits.includes(qDigits)) ||
                (c.uid || c.id || '').toLowerCase().includes(q) ||
                (c.accountId || '').toLowerCase().includes(q) ||
                (c.customerCode || '').toLowerCase().includes(q)
            );
        });
        if (directMatches.length > 0) return directMatches.slice(0, 15);

        // 2. Smart Paste Search: if staff pasted full LINE block (name + address + phone)
        const pastedPhone = extractPhoneDigits(raw);
        if (pastedPhone) {
            const phoneMatches = customers.filter(c => {
                const p1 = normalizeDigits(c.phone || c.phoneNumber || '');
                const phonesArr = Array.isArray(c.phones) ? c.phones.map(normalizeDigits) : [];
                return p1 === pastedPhone || phonesArr.includes(pastedPhone);
            });
            if (phoneMatches.length > 0) return phoneMatches.slice(0, 15);
        }

        // 3. Fallback: match by store name prefix (surfaces other branches of the same shop)
        const storeKeyword = extractLeadingStoreKeyword(raw);
        if (storeKeyword) {
            return customers.filter(c => {
                const name = (c.storeName || c.accountName || c.displayName || c.firstName || '').toLowerCase();
                return name && (name.includes(storeKeyword) || storeKeyword.includes(name));
            }).slice(0, 15);
        }

        return [];
    }, [customerSearchText, customers]);

    const determineCustomerType = (customer, priceMode) => {
        if (!customer) return 'RETAIL';
        if (customer.customerType === 'VIP') return 'VIP';
        if (customer.customerType === 'WHOLESALE' || customer.level === 'agent' || priceMode === 'wholesale') return 'WHOLESALE';
        return 'RETAIL';
    };

    return {
        customerSearchText, setCustomerSearchText,
        showCustDropdown, setShowCustDropdown,
        filteredCustomers,
        determineCustomerType
    };
}
