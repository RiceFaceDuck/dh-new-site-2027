import { useState } from 'react';
import { userService, SUPER_ADMINS } from '../../firebase/userService';
import { todoService } from '../../firebase/todoService';
import { useAuth } from '../../contexts/AuthContext';
import { UserCircle, Loader2, Save, ShieldCheck, LogOut, AlertCircle } from 'lucide-react';

const getTodayDateString = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export default function ProfileSetup({ user, onComplete }) {
  const { logout } = useAuth();
  const userEmail = (user?.email || '').toLowerCase().trim();
  const isOwner = SUPER_ADMINS.map(e => e.toLowerCase().trim()).includes(userEmail);

  const nameParts = (user?.displayName || '').trim().split(/\s+/).filter(Boolean);
  const initialFirstName = nameParts[0] || '';
  const initialLastName = nameParts.slice(1).join(' ') || '';

  const [form, setForm] = useState({
    firstName: initialFirstName,
    lastName: initialLastName,
    nickname: '',
    gender: 'unspecified',
    age: '',
    startDate: getTodayDateString(),
    position: isOwner ? 'owner' : 'staff',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (isOwner) {
        const ownerProfile = {
          email: user.email,
          firstName: form.firstName.trim(),
          lastName: form.lastName.trim(),
          nickname: form.nickname.trim(),
          displayName: `${form.firstName} ${form.lastName}`.trim() || user.email,
          role: 'owner',
          roles: ['Owner'],
          userType: 'staff',
          photoURL: user.photoURL || null,
          isApproved: true,
          isActive: true,
          isStaff: true,
        };
        await userService.createUserProfile(user.uid, ownerProfile);
        onComplete(ownerProfile);
        return;
      }

      const staffPayload = {
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        nickname: form.nickname.trim(),
        gender: form.gender,
        age: form.age,
        startDate: form.startDate,
        position: form.position,
        photoURL: user.photoURL || null,
      };

      // 1. บันทึกสถานะ pending_approval ลง users/{uid} (ไม่สร้างลูกค้ามั่ว และผ่าน firestore.rules)
      await userService.registerPendingStaff(user.uid, user.email, staffPayload);

      // 2. สร้าง Todo แจ้งเตือนผู้จัดการ (STAFF_APPROVAL) ให้ป้ายแดงเด้งทันที
      await todoService.createStaffApprovalTask({
        uid: user.uid,
        email: user.email,
        ...staffPayload,
      });

      onComplete(staffPayload);
    } catch (err) {
      console.error("Setup Profile Error:", err);
      setError("ไม่สามารถส่งคำขอสิทธิ์ได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง");
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-4">
      <div className="max-w-xl w-full bg-white dark:bg-slate-900 rounded-3xl shadow-xl border border-slate-200/70 dark:border-slate-800 overflow-hidden">
        
        {/* Header */}
        <div className="bg-blue-600 p-8 text-center relative overflow-hidden">
          <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full blur-2xl -mr-10 -mt-10"></div>
          <div className="relative z-10">
            <div className="w-20 h-20 bg-white rounded-full flex items-center justify-center mx-auto mb-4 shadow-lg p-1">
              {user?.photoURL ? (
                <img src={user.photoURL} alt="Profile" className="w-full h-full rounded-full object-cover" loading="lazy" />
              ) : (
                <UserCircle size={40} className="text-blue-200" />
              )}
            </div>
            <h2 className="text-2xl font-bold text-white mb-1">ลงทะเบียนขอสิทธิ์พนักงานใหม่</h2>
            <p className="text-blue-100 text-sm">กรอกข้อมูลเพื่อส่งคำขออนุมัติไปยังผู้จัดการระบบ</p>
          </div>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-5">
          <div className="p-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-100 dark:border-blue-800/50 rounded-xl flex items-center gap-3">
            <ShieldCheck className="text-blue-600 dark:text-blue-400 shrink-0" size={24} />
            <div className="min-w-0">
              <p className="text-sm font-bold text-slate-800 dark:text-slate-100 truncate">บัญชี Google: {user?.email}</p>
              <p className="text-xs text-blue-700 dark:text-blue-300 mt-0.5">
                {isOwner ? 'สถานะ: เจ้าของระบบ (สิทธิ์สูงสุด)' : 'ระบบจะแจ้งเตือนผู้จัดการทันทีหลังส่งข้อมูล'}
              </p>
            </div>
          </div>

          {error && (
            <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 flex items-center gap-2.5 text-sm text-red-600 dark:text-red-400 font-medium">
              <AlertCircle size={18} className="shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-1">ชื่อจริง *</label>
              <input type="text" name="firstName" required value={form.firstName} onChange={handleChange}
                placeholder="สมชาย"
                className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-800 focus:ring-2 focus:ring-blue-500/20 outline-hidden" />
            </div>
            <div>
              <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-1">นามสกุล *</label>
              <input type="text" name="lastName" required value={form.lastName} onChange={handleChange}
                placeholder="รักดี"
                className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-800 focus:ring-2 focus:ring-blue-500/20 outline-hidden" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-1">ชื่อเล่น *</label>
              <input type="text" name="nickname" required value={form.nickname} onChange={handleChange}
                placeholder="เช่น บอย, นัท"
                className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-800 focus:ring-2 focus:ring-blue-500/20 outline-hidden" />
            </div>
            <div>
              <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-1">อายุ (ปี) *</label>
              <input type="number" name="age" required min="15" max="100" value={form.age} onChange={handleChange}
                placeholder="เช่น 25"
                className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-800 focus:ring-2 focus:ring-blue-500/20 outline-hidden" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-1">เพศ</label>
              <select name="gender" value={form.gender} onChange={handleChange}
                className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500/20 outline-hidden">
                <option value="unspecified">ไม่ระบุ</option>
                <option value="male">ชาย</option>
                <option value="female">หญิง</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-1">วันที่เริ่มงาน *</label>
              <input type="date" name="startDate" required value={form.startDate} onChange={handleChange}
                className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500/20 outline-hidden" />
            </div>
          </div>

          <div>
            <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-1">ตำแหน่งหน้าที่ *</label>
            {isOwner ? (
              <div className="w-full px-4 py-3 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-700 dark:text-slate-200 font-bold flex items-center cursor-not-allowed opacity-80">
                Owner (เจ้าของระบบ)
              </div>
            ) : (
              <select name="position" required value={form.position} onChange={handleChange}
                className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500/20 outline-hidden font-medium text-slate-800 dark:text-white">
                <option value="staff">พนักงานทั่วไป (Staff)</option>
                <option value="packer">พนักงานแพ็คสินค้า (Packer)</option>
                <option value="finance">การเงิน / บัญชี (Finance)</option>
                <option value="manager">ผู้จัดการ (Manager)</option>
                <option value="admin">แอดมินระบบ (Admin)</option>
              </select>
            )}
          </div>

          <div className="pt-2 space-y-3">
            <button type="submit" disabled={loading}
              className="w-full py-3.5 bg-blue-600 text-white rounded-xl font-bold text-base hover:bg-blue-700 focus:ring-4 focus:ring-blue-500/20 transition-all flex items-center justify-center gap-2 shadow-lg shadow-blue-600/20 disabled:opacity-70 disabled:cursor-not-allowed">
              {loading ? <Loader2 size={20} className="animate-spin" /> : <><Save size={20} /> {isOwner ? 'บันทึกข้อมูลและเข้าสู่ระบบ' : 'ส่งคำขอสิทธิ์ถึงผู้จัดการ'}</>}
            </button>

            <button type="button" onClick={logout} disabled={loading}
              className="w-full py-2.5 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl text-sm font-semibold transition-colors flex items-center justify-center gap-2">
              <LogOut size={16} /> ยกเลิกและเปลี่ยนบัญชี Google
            </button>
          </div>
        </form>

      </div>
    </div>
  );
}