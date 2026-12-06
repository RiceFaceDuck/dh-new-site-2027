import {
  AlertTriangle,
  Edit,
  Eye,
  Mail,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserX,
  Users
} from 'lucide-react';
import { SUPER_ADMINS } from '../../../../firebase/userService';
import { resolveStaffStatus, STAFF_ROLE_OPTIONS as ROLES } from '../../../../firebase/userStaffService';

function getRolePillStyle(role) {
  const r = String(role || '').toLowerCase();
  if (r === 'admin') return 'bg-purple-50 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300';
  if (r === 'manager') return 'bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300';
  if (r === 'pending_approval' || r === 'pending') {
    return 'bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300';
  }
  return 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300';
}

export default function StaffTable({
  loading,
  filteredStaff,
  emailCounts = {},
  setViewingStaff,
  setEditingStaff,
  handleRoleChange,
  handleToggleStatus,
  handleDeleteStaff
}) {
  return (
    <div className="bg-white dark:bg-slate-900 rounded-[10px] shadow-[0_1px_3px_rgba(15,23,42,0.06),0_6px_18px_-6px_rgba(15,23,42,0.08)] overflow-hidden">
      <div className="overflow-x-auto custom-scrollbar">
        <table className="w-full text-left border-collapse min-w-[780px]">
          <thead>
            <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200/80 dark:border-slate-800 text-[11.5px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <th className="px-5 py-3.5">พนักงาน (ชื่อเล่น / ชื่อ / อีเมล)</th>
              <th className="px-5 py-3.5 text-center">ตำแหน่ง (Role)</th>
              <th className="px-5 py-3.5 text-center">สถานะสิทธิ์</th>
              <th className="px-5 py-3.5 text-right">การจัดการ</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {loading ? (
              [...Array(4)].map((_, i) => (
                <tr key={i} className="animate-pulse">
                  <td className="px-5 py-4 flex gap-3 items-center">
                    <div className="w-10 h-10 bg-slate-200 dark:bg-slate-700 rounded-full shrink-0" />
                    <div className="space-y-2">
                      <div className="h-4 bg-slate-200 dark:bg-slate-700 rounded-[4px] w-36" />
                      <div className="h-3 bg-slate-200 dark:bg-slate-700 rounded-[4px] w-48" />
                    </div>
                  </td>
                  <td className="px-5 py-4">
                    <div className="h-8 bg-slate-200 dark:bg-slate-700 rounded-[6px] w-28 mx-auto" />
                  </td>
                  <td className="px-5 py-4">
                    <div className="h-7 bg-slate-200 dark:bg-slate-700 rounded-[4px] w-24 mx-auto" />
                  </td>
                  <td className="px-5 py-4">
                    <div className="h-8 bg-slate-200 dark:bg-slate-700 rounded-[6px] w-28 ml-auto" />
                  </td>
                </tr>
              ))
            ) : filteredStaff.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-6 py-16 text-center text-slate-500 dark:text-slate-400">
                  <div className="w-14 h-14 bg-slate-100 dark:bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-3">
                    <Users className="w-7 h-7 text-slate-400" />
                  </div>
                  <p className="font-semibold text-[14.5px] text-slate-700 dark:text-slate-300">
                    ไม่พบรายชื่อพนักงาน
                  </p>
                  <p className="text-[12.5px] mt-1">ลองเปลี่ยนคำค้นหา หรือเลือกแท็บสถานะอื่น</p>
                </td>
              </tr>
            ) : (
              filteredStaff.map((staff) => {
                const emailLower = String(staff.email || '').trim().toLowerCase();
                const isSuperAdmin = SUPER_ADMINS.includes(emailLower);
                const isDupEmail = Boolean(emailLower && emailCounts[emailLower] > 1);
                const displayRole =
                  staff.role || (staff.roles && staff.roles[0]) || staff.computedRole || 'Staff';
                const staffName = staff.displayName || staff.firstName || 'ไม่ระบุชื่อ';
                const nickname = String(staff.nickname || '').trim();
                const st = resolveStaffStatus(staff);
                const isActiveRow = st === 'active';
                const avatarChar = (nickname || staffName || 'U').charAt(0).toUpperCase();

                return (
                  <tr
                    key={staff.id}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td
                      className="px-5 py-3.5 cursor-pointer"
                      onClick={() => setViewingStaff(staff)}
                      title="คลิกเพื่อดูรายละเอียดและประวัติย้อนหลัง"
                    >
                      <div className="flex items-center gap-3">
                        {staff.photoURL ? (
                          <img
                            src={staff.photoURL}
                            alt="Profile"
                            className="w-10 h-10 rounded-full object-cover shrink-0"
                            loading="lazy"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-full bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 flex items-center justify-center font-bold text-[15px] shrink-0">
                            {avatarChar}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            {nickname ? (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-[4px] bg-[#1e3a8a]/10 dark:bg-blue-500/20 text-[#1e3a8a] dark:text-blue-300 text-[12.5px] font-bold">
                                {nickname}
                              </span>
                            ) : (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-[4px] bg-slate-100 dark:bg-slate-800 text-slate-500 text-[11px] font-medium">
                                ยังไม่ตั้งชื่อเล่น
                              </span>
                            )}
                            <span className="text-[14px] font-semibold text-slate-900 dark:text-white truncate">
                              {staffName}
                            </span>
                            {isSuperAdmin && (
                              <ShieldAlert
                                size={14}
                                className="text-amber-500 shrink-0"
                                title="Super Admin / Owner"
                              />
                            )}
                            {isDupEmail && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[4px] bg-amber-50 dark:bg-amber-900/30 text-amber-800 dark:text-amber-300 text-[10.5px] font-semibold">
                                <AlertTriangle size={10} /> อีเมลซ้ำ
                              </span>
                            )}
                          </div>
                          <div className="text-[12px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mt-0.5">
                            <Mail size={11} className="text-slate-400 shrink-0" />
                            <span className="truncate">{staff.email}</span>
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="px-5 py-3.5 text-center">
                      {isSuperAdmin ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[4px] bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 text-[11.5px] font-bold uppercase tracking-wide">
                          <ShieldCheck size={13} /> Owner
                        </span>
                      ) : (
                        <select
                          value={
                            displayRole.toLowerCase() === 'pending'
                              ? 'pending_approval'
                              : displayRole.toLowerCase()
                          }
                          onChange={(e) => handleRoleChange(staff.id, e.target.value, staff.email)}
                          className={`h-8 px-3 rounded-[6px] text-[12px] font-semibold uppercase tracking-wide cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500/25 ${getRolePillStyle(
                            displayRole
                          )}`}
                        >
                          <option value="pending_approval">รออนุมัติ</option>
                          {ROLES.map((r) => (
                            <option key={r} value={r.toLowerCase()}>
                              {r}
                            </option>
                          ))}
                        </select>
                      )}
                    </td>

                    <td className="px-5 py-3.5 text-center">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[4px] text-[12px] font-semibold ${
                          st === 'pending'
                            ? 'bg-amber-50 text-amber-700 dark:bg-amber-900/25 dark:text-amber-300'
                            : isActiveRow
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/25 dark:text-emerald-300'
                            : 'bg-red-50 text-red-700 dark:bg-red-900/25 dark:text-red-300'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            st === 'pending'
                              ? 'bg-amber-500'
                              : isActiveRow
                              ? 'bg-emerald-500'
                              : 'bg-red-500'
                          }`}
                        />
                        {st === 'pending'
                          ? 'รออนุมัติ'
                          : isActiveRow
                          ? 'ปกติ (Active)'
                          : 'ระงับการใช้งาน'}
                      </span>
                    </td>

                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center justify-end gap-1">
                        <button
                          onClick={() => setViewingStaff(staff)}
                          className="p-2 rounded-[6px] text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-500/20 transition-colors cursor-pointer"
                          title="ดูรายละเอียด/KPI"
                        >
                          <Eye size={16} />
                        </button>

                        {isSuperAdmin ? (
                          <span className="px-2.5 py-1 rounded-[4px] bg-slate-100 dark:bg-slate-800 text-slate-500 text-[10.5px] font-semibold uppercase tracking-wider">
                            Protected
                          </span>
                        ) : (
                          <>
                            <button
                              onClick={() => setEditingStaff(staff)}
                              className="p-2 rounded-[6px] text-slate-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-500/20 transition-colors cursor-pointer"
                              title="แก้ไขข้อมูลส่วนตัว"
                            >
                              <Edit size={16} />
                            </button>
                            <button
                              onClick={() => handleToggleStatus(staff.id, staff.isActive, staff.email)}
                              className={`p-2 rounded-[6px] transition-colors cursor-pointer ${
                                staff.isActive
                                  ? 'text-slate-500 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-500/20'
                                  : 'text-emerald-600 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-900/25 dark:hover:bg-emerald-900/40'
                              }`}
                              title={staff.isActive ? 'ระงับบัญชี' : 'ปลดแบนคืนสิทธิ์'}
                            >
                              {staff.isActive ? <UserX size={16} /> : <UserCheck size={16} />}
                            </button>
                            <button
                              onClick={() => handleDeleteStaff(staff.id, staff.email)}
                              className="p-2 rounded-[6px] text-slate-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-500/20 transition-colors cursor-pointer"
                              title="ลบพนักงาน"
                            >
                              <Trash2 size={16} />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
