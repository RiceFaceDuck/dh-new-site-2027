import { useState, useEffect, useMemo } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link, useLocation } from 'react-router-dom';
import { getAuth, onAuthStateChanged } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../../firebase/config';
import { hardwareService } from '../../firebase/hardwareService';
import AuthForm from '../../components/profile/AuthForm';
import {
  Monitor,
  Battery,
  HardDrive,
  Cpu,
  Download,
  Copy,
  CheckCircle,
  Info,
  ShieldCheck,
  LayoutGrid,
  Laptop,
  Search,
  MessageCircle,
  AlertTriangle,
  LogIn,
  Fan,
  Keyboard,
  Volume2,
  Sparkles,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { useCookieConsent } from '../../hooks/useCookieConsent';
import { parseConsentText } from '../../utils/textParser';
import { getCollectionPath } from 'dh-shared';
import { DEFAULT_OG_IMAGE, buildBreadcrumbJsonLd, buildCanonicalUrl, buildHardwareScannerFaqJsonLd } from '../../utils/seoConfig';
import { trackGenerateLead } from '../../firebase/productAnalyticsService';

const SCANNER_TITLE = 'โปรแกรมสแกนเช็คสเปคโน๊ตบุ๊ค ช่วยเทียบอะไหล่ฟรี | DH-Servicehub';
const SCANNER_DESC =
  'ดาวน์โหลด DH Hardware Scanner ฟรี เพื่อตรวจสอบรุ่นเครื่อง หน้าจอ เมนบอร์ด แรม และฮาร์ดดิสก์ สำหรับเทียบหาอะไหล่โน๊ตบุ๊คที่ตรงสเปกหรือใกล้เคียงที่ใช้แทนกันได้';

const DOWNLOAD_URL = '/downloads/DH-Hardware-Scanner.exe';
const LINE_OA_URL = 'https://line.me/R/ti/p/@dhnotebook';

const PART_OPTIONS = [
  { id: 'all', label: 'ทั้งหมด', searchKeyword: '', promptLabel: 'อะไหล่หลักที่สำคัญ (หน้าจอ, พัดลม, คีย์บอร์ด, ลำโพง)' },
  { id: 'screen', label: 'หน้าจอ', searchKeyword: 'หน้าจอ', promptLabel: 'หน้าจอโน๊ตบุ๊ค (LCD/LED Panel)' },
  { id: 'fan', label: 'พัดลม', searchKeyword: 'พัดลม', promptLabel: 'พัดลมระบายความร้อน (Cooling Fan)' },
  { id: 'keyboard', label: 'คีย์บอร์ด', searchKeyword: 'คีย์บอร์ด', promptLabel: 'คีย์บอร์ดโน๊ตบุ๊ค (Keyboard)' },
  { id: 'speaker', label: 'ลำโพง', searchKeyword: 'ลำโพง', promptLabel: 'ลำโพงโน๊ตบุ๊ค (Internal Speaker)' }
];

const detectNonWindowsDevice = () => {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return !/Windows/i.test(ua);
};

const copyTextSafely = async (text) => {
  if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
};

// แยกข้อความหน้าจอที่คั่นด้วย | ออกเป็นรายการทีละจอ พร้อมระบุประเภท (จอแล็ปท็อป / มอนิเตอร์)
const parseMonitorsList = (rawMonitor) => {
  if (!rawMonitor || !rawMonitor.trim()) {
    return [{ type: 'จอแล็ปท็อป', value: '' }];
  }
  const parts = rawMonitor
    .split('|')
    .map((s) => s.trim())
    .filter(Boolean);

  if (parts.length === 0) {
    return [{ type: 'จอแล็ปท็อป', value: '' }];
  }

  return parts.map((entry) => {
    if (entry.startsWith('จอแล็ปท็อป:')) {
      return { type: 'จอแล็ปท็อป', value: entry.replace(/^จอแล็ปท็อป:\s*/, '').trim() };
    }
    if (entry.startsWith('จอเครื่อง:')) {
      return { type: 'จอแล็ปท็อป', value: entry.replace(/^จอเครื่อง:\s*/, '').trim() };
    }
    if (entry.startsWith('มอนิเตอร์:')) {
      return { type: 'มอนิเตอร์', value: entry.replace(/^มอนิเตอร์:\s*/, '').trim() };
    }
    if (entry.startsWith('จอนอก:')) {
      return { type: 'มอนิเตอร์', value: entry.replace(/^จอนอก:\s*/, '').trim() };
    }
    return { type: '', value: entry };
  });
};

// ดึงรหัสรุ่นแกนหลักที่ค้นหาเจอในระบบ searchMatcher ได้แม่นยำขึ้น (ตัดวงเล็บและคำฟุ่มเฟือย)
const extractSmartModelToken = (modelStr, brandStr) => {
  const raw = (modelStr || '').trim();
  if (!raw) return (brandStr || '').trim();

  // ตัดส่วนในวงเล็บออกก่อน เช่น "IdeaPad Gaming 3 15IAH7 (82S9)" -> "IdeaPad Gaming 3 15IAH7"
  const withoutParens = raw.replace(/\([^)]*\)/g, ' ').replace(/[_/]+/g, ' ').replace(/\s+/g, ' ').trim();
  const tokens = withoutParens.split(' ').filter(Boolean);

  // หารหัสรุ่นที่มีทั้งตัวอักษรและตัวเลขยาว >= 4 ตัว เช่น 15IAH7, X515EA, AN515-57, G513RC
  const alphanumericCode = [...tokens]
    .reverse()
    .find((t) => t.length >= 4 && /[A-Za-z]/.test(t) && /\d/.test(t));
  if (alphanumericCode) return alphanumericCode;

  // หากเป็นรหัสตัวเลขล้วน เช่น 3520, 5420, 7490 (ยาว 4 ตัว)
  const numericCode = [...tokens].reverse().find((t) => /^\d{4}[A-Za-z]?$/.test(t));
  if (numericCode) return numericCode;

  // Fallback: คืนคำที่ตัดวงเล็บแล้ว (จำกัดไม่เกิน 3 คำท้าย)
  return tokens.slice(-3).join(' ');
};

const HardwareScanner = () => {
  const location = useLocation();
  const auth = getAuth();

  // States
  const [user, setUser] = useState(null);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [hardwareData, setHardwareData] = useState(null);
  const [scannerVersion, setScannerVersion] = useState(null);
  const [selectedPart, setSelectedPart] = useState('all');
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [showPromptPreview, setShowPromptPreview] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const { config } = useCookieConsent();

  const appId = typeof window !== 'undefined' && window.__app_id ? window.__app_id : 'default-app-id';
  const isNonWindows = useMemo(() => detectNonWindowsDevice(), []);

  // 1. Check Auth State
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (currentUser) {
        try {
          const userRef = doc(db, getCollectionPath('users'), currentUser.uid);
          const userSnap = await getDoc(userRef);

          if (userSnap.exists()) {
            setUser({ ...currentUser, ...userSnap.data() });
          } else {
            setUser(currentUser);
          }
          setShowAuthModal(false);
        } catch (error) {
          console.error('Error fetching user data:', error);
          setUser(currentUser);
        }
      } else {
        setUser(null);
      }
      setLoadingAuth(false);
    });
    return () => unsubscribe();
  }, [auth, appId]);

  // 2. Parse URL Params (ถ้าหาไม่เจอให้เป็นค่าว่าง "")
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const paramKeys = ['brand', 'model', 'monitor', 'fan', 'keyboard', 'speaker', 'battery', 'board', 'disk', 'ram'];
    const hasScanParams = paramKeys.some((key) => params.get(key) !== null);

    if (hasScanParams) {
      const brand = (params.get('brand') || '').trim();
      const model = (params.get('model') || '').trim();
      const deviceName = [brand, model].filter(Boolean).join(' ').trim();
      const rawMonitor = (params.get('monitor') || '').trim();

      const data = {
        brand,
        model,
        deviceName,
        monitor: rawMonitor,
        monitors: parseMonitorsList(rawMonitor),
        fan: (params.get('fan') || '').trim(),
        keyboard: (params.get('keyboard') || '').trim(),
        speaker: (params.get('speaker') || '').trim(),
        board: (params.get('board') || '').trim(),
        ram: (params.get('ram') || '').trim(),
        disk: (params.get('disk') || '').trim(),
        battery: (params.get('battery') || '').trim(),
        scannerVersion: params.get('v') || '1'
      };
      setHardwareData(data);
      setScannerVersion(params.get('v') || '1');
      setIsSaved(false);
    } else {
      setHardwareData(null);
      setScannerVersion(null);
    }
  }, [location.search]);

  // 3. Save to Firebase Auto (เฉพาะเมื่อล็อกอินแล้ว + กันบันทึกซ้ำตอนกด Refresh)
  useEffect(() => {
    const saveData = async () => {
      if (!user || !hardwareData || isSaved || loadingAuth) return;

      const dedupeKey = `dh_scanner_saved_${user.uid}_${location.search}`;
      try {
        if (typeof window !== 'undefined' && window.sessionStorage.getItem(dedupeKey) === '1') {
          setIsSaved(true);
          return;
        }
      } catch {
        // Ignore sessionStorage restrictions
      }

      try {
        await hardwareService.saveScan(appId, user.uid, hardwareData);
        setIsSaved(true);
        try {
          if (typeof window !== 'undefined') {
            window.sessionStorage.setItem(dedupeKey, '1');
          }
        } catch {
          // Ignore sessionStorage restrictions
        }
      } catch (error) {
        console.error('Failed to save scan:', error);
      }
    };
    saveData();
  }, [user, hardwareData, isSaved, loadingAuth, appId, location.search]);

  // ข้อความสรุปสเปกสำหรับคัดลอกและส่ง LINE (เรียงตามลำดับความสำคัญ)
  const formattedSpecText = useMemo(() => {
    if (!hardwareData) return '';
    const partObj = PART_OPTIONS.find((p) => p.id === selectedPart);
    const lines = ['สเปคเครื่อง (ตรวจสอบโดย DH Hardware Scanner)'];
    if (partObj && partObj.id !== 'all') {
      lines.push(`- อะไหล่ที่ต้องการสอบถาม: ${partObj.label}`);
    }
    if (hardwareData.deviceName) {
      lines.push(`- รุ่นเครื่อง: ${hardwareData.deviceName}`);
    }
    hardwareData.monitors.forEach((m, idx) => {
      if (m.value) {
        const typeTag = m.type ? ` (${m.type})` : '';
        lines.push(`- หน้าจอ ${idx + 1}${typeTag}: ${m.value}`);
      }
    });
    if (hardwareData.fan) lines.push(`- พัดลม: ${hardwareData.fan}`);
    if (hardwareData.keyboard) lines.push(`- คีย์บอร์ด: ${hardwareData.keyboard}`);
    if (hardwareData.speaker) lines.push(`- ลำโพง: ${hardwareData.speaker}`);
    if (hardwareData.board) lines.push(`- เมนบอร์ด: ${hardwareData.board}`);
    if (hardwareData.ram) lines.push(`- แรม: ${hardwareData.ram}`);
    if (hardwareData.disk) lines.push(`- ฮาร์ดดิสก์: ${hardwareData.disk}`);
    if (hardwareData.battery) lines.push(`- แบตเตอรี่: ${hardwareData.battery}`);
    return lines.join('\n');
  }, [hardwareData, selectedPart]);

  // คำค้นหาอัจฉริยะที่ผูกกับรหัสรุ่นแกนหลัก + หมวดอะไหล่ที่ลูกค้าเลือก
  const smartSearch = useMemo(() => {
    if (!hardwareData) return { query: '', label: 'ค้นหาอะไหล่รุ่นนี้' };
    const coreModel = extractSmartModelToken(hardwareData.model, hardwareData.brand);
    const partObj = PART_OPTIONS.find((p) => p.id === selectedPart) || PART_OPTIONS[0];
    const laptopScreen = hardwareData.monitors?.find((m) => m.type === 'จอแล็ปท็อป' && m.value)?.value || '';

    const query =
      partObj.id === 'all'
        ? coreModel || laptopScreen || hardwareData.battery || ''
        : [partObj.searchKeyword, coreModel].filter(Boolean).join(' ').trim();

    return {
      query,
      coreModel,
      laptopScreen,
      label: query ? `ค้นหา "${query}"` : 'ค้นหาอะไหล่รุ่นนี้'
    };
  }, [hardwareData, selectedPart]);

  // สร้าง Prompt AI ความน่าเชื่อถือสูง พร้อมให้ AI ประเมินเทียบสินค้าบน dh-servicehub.com ก่อนเป็นหลัก
  const aiPromptText = useMemo(() => {
    if (!hardwareData) return '';
    const partObj = PART_OPTIONS.find((p) => p.id === selectedPart) || PART_OPTIONS[0];
    const specLines = [];
    if (hardwareData.deviceName) specLines.push(`- รุ่นเครื่อง: ${hardwareData.deviceName}`);
    hardwareData.monitors.forEach((m, idx) => {
      if (m.value) {
        specLines.push(`- หน้าจอ ${idx + 1}${m.type ? ` (${m.type})` : ''}: ${m.value}`);
      }
    });
    if (hardwareData.fan) specLines.push(`- พัดลม: ${hardwareData.fan}`);
    if (hardwareData.keyboard) specLines.push(`- คีย์บอร์ด: ${hardwareData.keyboard}`);
    if (hardwareData.speaker) specLines.push(`- ลำโพง: ${hardwareData.speaker}`);
    if (hardwareData.board) specLines.push(`- เมนบอร์ด: ${hardwareData.board}`);
    if (hardwareData.battery) specLines.push(`- แบตเตอรี่: ${hardwareData.battery}`);

    return [
      `ช่วยวิเคราะห์และค้นหาอะไหล่โน๊ตบุ๊คที่ตรงสเปกหรือใช้ทดแทนกันได้สำหรับเครื่องนี้ให้หน่อยครับ`,
      ``,
      `[อะไหล่ที่ต้องการค้นหา]: ${partObj.promptLabel}`,
      `[ข้อมูลสเปกจาก DH Hardware Scanner]:`,
      ...specLines,
      ``,
      `เงื่อนไขการวิเคราะห์เพื่อความแม่นยำสูงสุด:`,
      `1. อ้างอิงข้อมูลจากเอกสารทางการของผู้ผลิต (OEM Service Manual / Parts Lookup เช่น Lenovo PSREF, HP PartSurfer, Dell/ASUS/Acer Spec) เพื่อระบุ Part Number (PN) และสเปกจุดสำคัญที่ต้องเช็กก่อนสั่งซื้อ (เช่น หน้าจอ: ขนาดนิ้ว/Pin 30 หรือ 40/Refresh Rate Hz; พัดลม: โวลต์/จำนวนสาย/ฝั่ง CPU-GPU; คีย์บอร์ด: ภาษาไทย-อังกฤษ/ไฟ Backlit/ทรงปุ่ม) ห้ามคาดเดาหากไม่มั่นใจ`,
      `2. ค้นหาและประเมินเทียบสินค้าที่วางจำหน่ายบนเว็บไซต์ site:dh-servicehub.com (DH Notebook / DH-Servicehub) เป็นอันดับแรก ว่ามีรายการสินค้าตัวไหนที่ตรงรุ่นหรือสเปกใกล้เคียงที่ใช้ร่วมกันได้ พร้อมแนบลิงก์ตรงไปยังหน้าสินค้าหรือหน้าค้นหาบน https://dh-servicehub.com`,
      `3. สรุปเป็นตารางหรือข้อย่อยที่อ่านง่าย พร้อมระบุจุดที่ควรตรวจสอบเทียบกับอะไหล่เดิมก่อนสั่งซื้อ และแนะนำให้ส่งข้อมูลยืนยันกับทีมช่างของ DH Notebook ทาง LINE @dhnotebook (https://line.me/R/ti/p/@dhnotebook) เพื่อตรวจสอบความเข้ากันได้ก่อนสั่งซื้อ`
    ].join('\n');
  }, [hardwareData, selectedPart]);

  const handleCopy = async () => {
    if (!formattedSpecText) return;
    const ok = await copyTextSafely(formattedSpecText);
    if (ok) {
      setCopyError(false);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } else {
      setCopyError(true);
      setTimeout(() => setCopyError(false), 3000);
    }
  };

  const handleCopyAiPrompt = async () => {
    if (!aiPromptText) return;
    trackGenerateLead({
      leadSource: 'hardware_scanner_ai_prompt',
      label: `${selectedPart}:${hardwareData?.deviceName || 'unknown'}`
    });
    const ok = await copyTextSafely(aiPromptText);
    if (ok) {
      setCopiedPrompt(true);
      setTimeout(() => setCopiedPrompt(false), 3000);
    }
  };

  const handleOpenLineWithSpec = () => {
    trackGenerateLead({ leadSource: 'hardware_scanner_line', label: hardwareData?.deviceName || 'DH Hardware Scanner' });
    const url = `${LINE_OA_URL}?text=${encodeURIComponent(formattedSpecText)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  // ==========================================
  // 🎨 UI: หน้าจอแสดงผลลัพธ์ (Report View)
  // ==========================================
  if (hardwareData) {
    const isOldVersion = scannerVersion !== '2';

    return (
      <div className="max-w-3xl mx-auto py-8 px-4 sm:px-6">
        <Helmet>
          <title>ผลการตรวจสอบสเปคเครื่อง | DH-Servicehub</title>
          <meta name="robots" content="noindex, nofollow" />
        </Helmet>

        {/* แจ้งเตือนกรณีเปิดมาจาก .exe เวอร์ชันเก่า */}
        {isOldVersion && (
          <div className="mb-4 bg-amber-50 border border-amber-200 rounded-md p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div className="text-sm text-amber-900">
                <span className="font-bold">คุณกำลังใช้โปรแกรมเวอร์ชันเก่า</span> — โหลดเวอร์ชันใหม่ (v2) เพื่อตรวจจับรุ่นเครื่องและแยกหน้าจอได้ครบถ้วนขึ้น
              </div>
            </div>
            <a
              href={DOWNLOAD_URL}
              download="DH-Hardware-Scanner.exe"
              className="inline-flex items-center justify-center gap-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold px-3.5 py-2 rounded-md shrink-0 transition-colors"
            >
              <Download className="w-4 h-4" />
              โหลดเวอร์ชันใหม่
            </a>
          </div>
        )}

        <div className="bg-white rounded-lg shadow-md overflow-hidden border border-slate-200">
          {/* Header */}
          <div className="bg-linear-to-r from-emerald-600 to-teal-600 px-6 py-7 text-white text-center">
            <div className="w-14 h-14 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-3 backdrop-blur-xs">
              <CheckCircle className="w-8 h-8 text-white" />
            </div>
            <h1 className="text-2xl font-bold mb-1.5">ตรวจสอบสเปคสำเร็จ</h1>
            <p className="text-emerald-50 text-sm">
              {user
                ? 'ข้อมูลฮาร์ดแวร์ถูกบันทึกลงในบัญชีของคุณแล้ว'
                : 'สามารถคัดลอกหรือส่งข้อมูลให้ทีมงานเทียบอะไหล่ได้ทันที'}
            </p>
          </div>

          {/* Body */}
          <div className="p-6 sm:p-8">
            {/* ตัวเลือกส่วนอะไหล่ที่ต้องการค้นหา */}
            <div className="mb-6 bg-slate-50 border border-slate-200 rounded-md p-4">
              <div className="text-xs font-bold text-slate-600 mb-2.5">
                เลือกส่วนอะไหล่ที่ต้องการค้นหา (ปรับคำค้นหาและ Prompt AI อัตโนมัติ)
              </div>
              <div className="flex flex-wrap gap-2 mb-4">
                {PART_OPTIONS.map((part) => {
                  const active = selectedPart === part.id;
                  return (
                    <button
                      key={part.id}
                      type="button"
                      onClick={() => setSelectedPart(part.id)}
                      className={`px-3.5 py-1.5 rounded-md text-xs font-bold border transition-colors cursor-pointer ${
                        active
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      {part.label}
                    </button>
                  );
                })}
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-2">
                {smartSearch.query && (
                  <Link
                    to={`/search?q=${encodeURIComponent(smartSearch.query)}`}
                    className="flex items-center gap-2 px-4 py-2 rounded-md text-sm font-bold bg-[#1B365D] hover:bg-[#112240] text-white transition-colors"
                  >
                    <Search className="w-4 h-4" />
                    {smartSearch.label}
                  </Link>
                )}

                <button
                  type="button"
                  onClick={handleCopyAiPrompt}
                  className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-bold border transition-colors cursor-pointer ${
                    copiedPrompt
                      ? 'bg-indigo-50 text-indigo-700 border-indigo-300'
                      : 'bg-indigo-600 hover:bg-indigo-700 text-white border-indigo-600'
                  }`}
                >
                  {copiedPrompt ? <CheckCircle className="w-4 h-4" /> : <Sparkles className="w-4 h-4" />}
                  {copiedPrompt ? 'คัดลอก Prompt AI แล้ว! (นำไปวางได้เลย)' : 'คัดลอก Prompt AI เทียบอะไหล่'}
                </button>

                <button
                  type="button"
                  onClick={handleOpenLineWithSpec}
                  className="flex items-center gap-2 px-4 py-2 rounded-md text-sm font-bold bg-[#06C755] hover:bg-[#05b34c] text-white transition-colors cursor-pointer"
                >
                  <MessageCircle className="w-4 h-4" />
                  ส่งเข้า LINE ทันที
                </button>

                <button
                  type="button"
                  onClick={handleCopy}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-md text-sm font-bold border transition-colors cursor-pointer ${
                    copied
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : copyError
                        ? 'bg-red-50 text-red-700 border-red-200'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  {copied ? <CheckCircle className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  {copied ? 'คัดลอกแล้ว!' : copyError ? 'คัดลอกไม่สำเร็จ' : 'คัดลอกสเปก'}
                </button>
              </div>

              {/* ดูตัวอย่าง Prompt AI (พับ/กางได้) */}
              <div className="mt-3 pt-2.5 border-t border-slate-200/80 flex items-center justify-between">
                <span className="text-xs text-slate-500">
                  นำ Prompt ไปวางใน Gemini หรือ ChatGPT เพื่อให้ช่วยเทียบสเปกและค้นหาสินค้าบน DH-Servicehub อัตโนมัติ
                </span>
                <button
                  type="button"
                  onClick={() => setShowPromptPreview((prev) => !prev)}
                  className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:text-indigo-800 shrink-0 ml-2 cursor-pointer"
                >
                  {showPromptPreview ? 'ซ่อนตัวอย่าง' : 'ดูตัวอย่าง Prompt'}
                  {showPromptPreview ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </button>
              </div>

              {showPromptPreview && (
                <pre className="mt-2.5 p-3 bg-white border border-slate-200 rounded-md text-xs text-slate-700 whitespace-pre-wrap font-sans leading-relaxed max-h-56 overflow-y-auto">
                  {aiPromptText}
                </pre>
              )}
            </div>

            <h2 className="text-lg font-bold text-slate-800 mb-4">ข้อมูลหลักสำหรับเทียบอะไหล่</h2>

            {/* กลุ่ม 1: รุ่นเครื่อง > หน้าจอ 1 > หน้าจอ 2 > หน้าจอ 3 */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <DataCard
                  icon={<Laptop className="w-5 h-5 text-emerald-600" />}
                  label="รุ่นเครื่อง (Laptop / All-in-One)"
                  value={hardwareData.deviceName}
                  highlight
                />
              </div>

              {hardwareData.monitors.map((mon, idx) => {
                const screenTitle = mon.type
                  ? `หน้าจอ ${idx + 1} (${mon.type})`
                  : `หน้าจอ ${idx + 1}`;
                const isLaptopScreen = mon.type === 'จอแล็ปท็อป';
                return (
                  <DataCard
                    key={`monitor-${idx}`}
                    icon={
                      isLaptopScreen ? (
                        <Laptop className="w-5 h-5 text-teal-600" />
                      ) : (
                        <Monitor className="w-5 h-5 text-slate-600" />
                      )
                    }
                    label={screenTitle}
                    value={mon.value}
                    highlight={isLaptopScreen}
                  />
                );
              })}
            </div>

            {/* กลุ่ม 2: อะไหล่อื่นๆ ที่เกี่ยวข้อง (พัดลม / คีย์บอร์ด / ลำโพง) */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
              <DataCard
                icon={<Fan className="w-5 h-5 text-slate-600" />}
                label="พัดลม (Cooling Fan)"
                value={hardwareData.fan}
              />
              <DataCard
                icon={<Keyboard className="w-5 h-5 text-slate-600" />}
                label="คีย์บอร์ด (Keyboard)"
                value={hardwareData.keyboard}
              />
              <DataCard
                icon={<Volume2 className="w-5 h-5 text-slate-600" />}
                label="ลำโพง (Speaker)"
                value={hardwareData.speaker}
              />
            </div>

            {/* กลุ่ม 3: ข้อมูลฮาร์ดแวร์เพิ่มเติม (ข้อมูลรอง / สินค้าที่ร้านไม่ได้จำหน่าย) */}
            <div className="mt-7 pt-6 border-t border-slate-200">
              <h3 className="text-sm font-bold text-slate-500 mb-3">ข้อมูลฮาร์ดแวร์เพิ่มเติม (สำหรับอ้างอิง)</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <DataCard
                  icon={<Cpu className="w-5 h-5" />}
                  label="เมนบอร์ด (Motherboard)"
                  value={hardwareData.board}
                  muted
                />
                <DataCard
                  icon={<LayoutGrid className="w-5 h-5" />}
                  label="หน่วยความจำ (RAM)"
                  value={hardwareData.ram}
                  muted
                />
                <DataCard
                  icon={<HardDrive className="w-5 h-5" />}
                  label="ฮาร์ดดิสก์ (Storage)"
                  value={hardwareData.disk}
                  muted
                />
                <DataCard
                  icon={<Battery className="w-5 h-5" />}
                  label="แบตเตอรี่ (Battery)"
                  value={hardwareData.battery}
                  muted
                />
              </div>
            </div>

            {/* Optional Login Banner (ไม่บังคับ แต่ชวนบันทึกประวัติ) */}
            {!loadingAuth && !user && (
              <div className="mt-6 bg-slate-50 border border-slate-200 rounded-md p-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <h3 className="font-bold text-slate-800 text-sm">ต้องการเก็บประวัติสเปกเครื่องนี้ไว้ในบัญชีไหม?</h3>
                      <p className="text-xs text-slate-600 mt-0.5">
                        เข้าสู่ระบบเพื่อบันทึกข้อมูลไว้ใช้เทียบอะไหล่ในครั้งถัดไปได้โดยไม่ต้องสแกนใหม่ (ไม่บังคับ)
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAuthModal((prev) => !prev)}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-md text-xs font-bold bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 shrink-0 cursor-pointer"
                  >
                    <LogIn className="w-4 h-4" />
                    {showAuthModal ? 'ซ่อนฟอร์มเข้าสู่ระบบ' : 'เข้าสู่ระบบเพื่อบันทึก'}
                  </button>
                </div>
                {showAuthModal && (
                  <div className="mt-4 pt-4 border-t border-slate-200 max-w-md mx-auto">
                    <AuthForm />
                  </div>
                )}
              </div>
            )}

            {/* Guide */}
            <div className="mt-6 bg-blue-50 border border-blue-200 rounded-md p-5 flex items-start gap-4">
              <div className="bg-blue-100 p-2 rounded-md shrink-0">
                <Info className="w-5 h-5 text-blue-600" />
              </div>
              <div>
                <h3 className="font-bold text-blue-900 text-sm mb-1">ทำอย่างไรต่อ?</h3>
                <p className="text-sm text-blue-800 leading-relaxed">
                  เลือกส่วนอะไหล่ที่ต้องการด้านบน แล้วกด &ldquo;ค้นหา&rdquo; เพื่อดูสินค้าบนเว็บ, กด &ldquo;คัดลอก Prompt AI เทียบอะไหล่&rdquo; ไปวางใน Gemini/ChatGPT หรือกด &ldquo;ส่งเข้า LINE ทันที&rdquo; ให้ทีมช่าง DH Notebook ช่วยยืนยันรุ่นก่อนสั่งซื้อได้เลยครับ
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ==========================================
  // 🎨 UI: หน้าแรก Landing Page (Download View)
  // ==========================================
  const scannerCanonical = buildCanonicalUrl('/hardware-scanner');
  const scannerSoftwareJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: 'DH Hardware Scanner',
    operatingSystem: 'Windows',
    applicationCategory: 'UtilitiesApplication',
    url: scannerCanonical,
    description: SCANNER_DESC,
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'THB'
    }
  };
  const scannerBreadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: 'หน้าหลัก', path: '/' },
    { name: 'โปรแกรมสแกนเช็คสเปคโน๊ตบุ๊ค', path: '/hardware-scanner' }
  ]);

  return (
    <div className="max-w-4xl mx-auto py-10 px-4 sm:px-6">
      <Helmet>
        <title>{SCANNER_TITLE}</title>
        <meta name="description" content={SCANNER_DESC} />
        <link rel="canonical" href={scannerCanonical} />
        <meta property="og:type" content="website" />
        <meta property="og:url" content={scannerCanonical} />
        <meta property="og:title" content={SCANNER_TITLE} />
        <meta property="og:description" content={SCANNER_DESC} />
        <meta property="og:image" content={DEFAULT_OG_IMAGE} />
        <script type="application/ld+json">{JSON.stringify(scannerSoftwareJsonLd)}</script>
        <script type="application/ld+json">{JSON.stringify(scannerBreadcrumbJsonLd)}</script>
        <script type="application/ld+json">{JSON.stringify(buildHardwareScannerFaqJsonLd())}</script>
      </Helmet>

      {/* Hero Section */}
      <div className="text-center mb-10">
        <h1 className="text-3xl md:text-5xl font-extrabold text-slate-900 mb-4 tracking-tight">
          เช็คสเปคอะไหล่ <span className="text-transparent bg-clip-text bg-linear-to-r from-emerald-600 to-green-500">ง่ายนิดเดียว</span>
        </h1>
        <p className="text-slate-600 text-lg md:text-xl max-w-2xl mx-auto">
          ไม่ต้องแกะเครื่อง เพียงโหลดโปรแกรมขนาดจิ๋วของเรา เพื่อช่วยค้นหารุ่นเครื่องและรหัสฮาร์ดแวร์สำหรับนำไปเทียบหาอะไหล่ที่ใช้งานร่วมกันได้มากที่สุด
        </p>
      </div>

      {/* แจ้งเตือนหากเปิดจากมือถือหรือ Mac */}
      {isNonWindows && (
        <div className="mb-6 bg-amber-50 border border-amber-200 rounded-md p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="text-sm text-amber-900">
              <p className="font-bold">โปรแกรมนี้รองรับเฉพาะคอมพิวเตอร์ Windows เท่านั้น</p>
              <p className="text-xs text-amber-800 mt-0.5">
                หากเปิดจากมือถือหรือ Mac สามารถถ่ายรูปสติกเกอร์รหัสรุ่นใต้เครื่องส่งให้ทีมงานทาง LINE ช่วยเทียบอะไหล่แทนได้เลยครับ
              </p>
            </div>
          </div>
          <a
            href={LINE_OA_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 bg-[#06C755] hover:bg-[#05b34c] text-white text-xs font-bold px-4 py-2 rounded-md shrink-0 transition-colors"
          >
            <MessageCircle className="w-4 h-4" />
            ส่งรูปทาง LINE
          </a>
        </div>
      )}

      {/* Main Download Card */}
      <div className="bg-white rounded-lg shadow-md border border-slate-200 overflow-hidden mb-10 relative group">
        <div className="absolute top-0 left-0 w-full h-1.5 bg-linear-to-r from-emerald-500 to-teal-500" />
        <div className="p-8 md:p-10 text-center flex flex-col items-center">
          <div className="w-16 h-16 bg-emerald-50 border border-emerald-200 rounded-full flex items-center justify-center mb-5 group-hover:scale-105 transition-transform duration-300">
            <Monitor className="w-8 h-8 text-emerald-600" />
          </div>
          <h2 className="text-2xl font-bold text-slate-800 mb-2">โปรแกรม DH Hardware Scanner v2</h2>
          <p className="text-slate-500 text-sm mb-6 max-w-md">
            รองรับ Windows 10 / 11 ขนาดไฟล์เล็กมาก (~15 KB) ไม่ต้องติดตั้ง ช่วยอ่านรุ่นเครื่อง รหัสหน้าจอ และข้อมูลฮาร์ดแวร์ให้ทีมงานช่วยเทียบอะไหล่ได้ไวขึ้น
          </p>
          <a
            href={DOWNLOAD_URL}
            download="DH-Hardware-Scanner.exe"
            onClick={() => trackGenerateLead({ leadSource: 'hardware_scanner_download', label: 'DH Hardware Scanner v2' })}
            className="flex items-center gap-3 bg-emerald-600 hover:bg-emerald-700 text-white px-8 py-3.5 rounded-md font-bold text-base shadow-sm transition-colors"
          >
            <Download className="w-5 h-5" />
            ดาวน์โหลดโปรแกรม (.exe)
          </a>
          <span className="text-xs text-slate-400 mt-3">
            ดาวน์โหลดตรงจาก dh-servicehub.com • เวอร์ชัน 2.0
          </span>
        </div>
      </div>

      {/* In-App Documentation (คู่มือการใช้งาน) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <StepCard
          step="1"
          title="ดาวน์โหลดและเปิดไฟล์"
          desc="ไฟล์จะมีชื่อว่า DH-Hardware-Scanner.exe ไม่จำเป็นต้องติดตั้ง กดดับเบิลคลิกเปิดใช้งานได้เลย"
        />
        <StepCard
          step="2"
          title="กดปุ่มเริ่มตรวจสอบ"
          desc="โปรแกรมจะอ่านรุ่นเครื่อง รหัสหน้าจอ และข้อมูลชิ้นส่วนต่างๆ ใช้เวลาเพียง 1 วินาที"
        />
        <StepCard
          step="3"
          title="รับผลลัพธ์บนเว็บ"
          desc="โปรแกรมจะเปิดหน้าเว็บนี้ขึ้นมาอัตโนมัติ เพื่อให้คุณเลือกอะไหล่ ค้นหา หรือสร้าง Prompt AI ได้ทันที"
        />
      </div>

      {/* Windows SmartScreen Guide */}
      <div className="mt-6 bg-amber-50/70 rounded-lg p-5 sm:p-6 border border-amber-200">
        <div className="flex items-center gap-2 mb-2">
          <Info className="text-amber-600 w-5 h-5 shrink-0" />
          <h3 className="font-bold text-amber-900 text-base">หาก Windows ขึ้นหน้าต่างสีฟ้า &ldquo;Windows protected your PC&rdquo;</h3>
        </div>
        <p className="text-sm text-amber-900/90 leading-relaxed">
          เนื่องจากเป็นโปรแกรมขนาดเล็กที่พัฒนาขึ้นเองสำหรับอ่านค่าฮาร์ดแวร์ Windows SmartScreen อาจขึ้นเตือนในครั้งแรก ให้กดที่คำว่า{' '}
          <strong className="font-bold">More info (ข้อมูลเพิ่มเติม)</strong> แล้วกดปุ่ม{' '}
          <strong className="font-bold">Run anyway (เรียกใช้ต่อไป)</strong> เพื่อเปิดใช้งานได้ตามปกติครับ
        </p>
      </div>

      {/* Privacy & Security Notice */}
      <div className="mt-6 bg-slate-50 rounded-lg p-6 sm:p-7 border border-slate-200">
        <div className="flex items-center gap-2 mb-3">
          <ShieldCheck className="text-emerald-600 w-5 h-5" />
          <h3 className="font-bold text-slate-800 text-base">ความปลอดภัยและนโยบายข้อมูลส่วนบุคคล (PDPA)</h3>
        </div>
        <div className="text-sm text-slate-600 leading-relaxed whitespace-pre-wrap">
          {config?.consentTexts?.scanner
            ? parseConsentText(
                config.consentTexts.scanner,
                config?.policyLinks?.termsOfServiceUrl,
                config?.policyLinks?.privacyPolicyUrl,
                'text-[#0870B8] hover:underline font-medium'
              )
            : parseConsentText(
                'รูปแบบการทำงาน: โปรแกรมนี้ทำงานโดยการอ่านค่ารหัสประจำตัวอุปกรณ์ (Hardware IDs) จากระบบปฏิบัติการ ซึ่งเป็นข้อมูลทางเทคนิคของชิ้นส่วนต่างๆ ในระดับฮาร์ดแวร์ (เช่น รุ่นเครื่อง, รหัสหน้าจอ, รุ่นเมนบอร์ด) โดยไม่มีการอ่าน Serial Number เมนบอร์ด หรือเข้าถึงไฟล์ส่วนตัว เอกสาร หรือรหัสผ่านใดๆ ทั้งสิ้น\n\nการจัดเก็บข้อมูล: เมื่อโปรแกรมทำงานเสร็จสิ้น ผลลัพธ์สเปคเครื่องจะแสดงบนหน้าเว็บไซต์นี้ทันที และหากคุณเข้าสู่ระบบอยู่ ข้อมูลสเปคเครื่องนี้จะถูกบันทึกลงในโปรไฟล์บัญชีของคุณโดยอัตโนมัติ เพื่อใช้ประโยชน์ในการเทียบหาอะไหล่ที่ใช้งานร่วมกันได้มากที่สุด และใช้เป็นข้อมูลอ้างอิงในการรับประกันสินค้าของ DH Notebook'
              )}
        </div>
      </div>
    </div>
  );
};

// ==========================================
// 🧩 Sub-components
// ==========================================

const DataCard = ({ icon, label, value, highlight = false, muted = false }) => (
  <div
    className={`flex items-start gap-3.5 p-4 rounded-md border transition-colors ${
      highlight
        ? 'bg-emerald-50/50 border-emerald-200'
        : muted
          ? 'bg-slate-50/60 border-slate-200/80'
          : 'bg-slate-50 border-slate-200 hover:bg-white'
    }`}
  >
    <div className="bg-white p-2 rounded-md border border-slate-200 text-slate-600 shrink-0 mt-0.5">
      {icon}
    </div>
    <div className="flex flex-col min-w-0 flex-1">
      <span className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">{label}</span>
      <span className="text-sm font-semibold text-slate-800 break-words [overflow-wrap:anywhere] leading-snug min-h-[1.25rem]" title={value || ''}>
        {value || ''}
      </span>
    </div>
  </div>
);

const StepCard = ({ step, title, desc }) => (
  <div className="bg-white rounded-md p-6 border border-slate-200 shadow-xs relative overflow-hidden">
    <div className="absolute -right-3 -top-3 w-14 h-14 bg-slate-50 rounded-full flex items-center justify-center font-black text-2xl text-slate-200">
      {step}
    </div>
    <h3 className="font-bold text-slate-800 text-base mb-2 relative z-10">{title}</h3>
    <p className="text-slate-500 text-sm relative z-10 leading-relaxed">{desc}</p>
  </div>
);

export default HardwareScanner;
