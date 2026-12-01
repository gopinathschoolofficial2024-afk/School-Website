import React, { useMemo, useState } from 'react';
import {
  History,
  KeyRound,
  LockOpen,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  UserX,
} from 'lucide-react';
import type {
  ActivityLogEntry,
  CmsTrashItem,
  StaffRole,
  StaffUserSession,
} from '../../types/school';
import { cmsService } from '../../services/cms';

export interface ConfirmRequest {
  title: string;
  message: string;
  confirmLabel: string;
  destructive?: boolean;
  onConfirm: () => Promise<void> | void;
}

const ROLE_LABELS: Record<StaffRole, string> = {
  super_admin: 'Super Admin',
  content_editor: 'Content Editor',
  notice_writer: 'Notice Writer',
};

export function StaffUsersManager({
  users,
  currentStaffId,
  onUsersUpdated,
  requestConfirm,
  onFeedback,
}: {
  users: StaffUserSession[];
  currentStaffId: string;
  onUsersUpdated: (next: StaffUserSession[]) => void;
  requestConfirm: (req: ConfirmRequest) => void;
  onFeedback: (msg: string, isError?: boolean) => void;
}) {
  const [name, setName] = useState('');
  const [staffId, setStaffId] = useState('');
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [role, setRole] = useState<StaffRole>('content_editor');
  const [password, setPassword] = useState('');
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false);
  const [creating, setCreating] = useState(false);

  const [resetTarget, setResetTarget] = useState<StaffUserSession | null>(null);
  const [resetPasswordVal, setResetPasswordVal] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const pwChecks = {
    len: password.length >= 8,
    upper: /[A-Z]/.test(password),
    lower: /[a-z]/.test(password),
    numSym: /\d/.test(password) && /[^A-Za-z0-9]/.test(password),
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await cmsService.createUser({
        name: name.trim(),
        staffId: staffId.trim() || undefined,
        email: email.trim(),
        mobile: mobile.trim() || undefined,
        role,
        password,
        twoFactorEnabled: role === 'super_admin' ? twoFactorEnabled : false,
      });
      onUsersUpdated([...users, res.user]);
      setName('');
      setStaffId('');
      setEmail('');
      setMobile('');
      setRole('content_editor');
      setPassword('');
      setTwoFactorEnabled(false);
      onFeedback(`Staff account ${res.user.name} (${res.user.staffId}) created.`);
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Unable to create staff account.', true);
    } finally {
      setCreating(false);
    }
  };

  const patchUser = async (
    target: StaffUserSession,
    payload: Parameters<typeof cmsService.updateUser>[1],
    successMsg: string
  ) => {
    setBusyId(target.staffId);
    try {
      const res = await cmsService.updateUser(target.staffId, payload);
      onUsersUpdated(users.map((u) => (u.staffId === target.staffId ? res.user : u)));
      onFeedback(successMsg);
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Unable to update staff account.', true);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 p-6 shadow-xs">
        <div className="flex items-center gap-2 mb-4">
          <UserPlus className="w-5 h-5 text-[#C9A227]" />
          <h2 className="font-display text-lg font-bold text-[#0B1F4A]">
            Add Staff Member
          </h2>
        </div>

        <form onSubmit={handleCreate} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Staff full name"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-[#0B1F4A]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Staff ID (optional, auto-generated if empty)
            </label>
            <input
              type="text"
              value={staffId}
              onChange={(e) => setStaffId(e.target.value.toUpperCase())}
              placeholder="e.g. STAFF-105"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono-tabular focus:outline-none focus:border-[#0B1F4A]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Official Email *</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@school.edu"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-[#0B1F4A]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Mobile Number</label>
            <input
              type="tel"
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              placeholder="10-digit mobile"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono-tabular focus:outline-none focus:border-[#0B1F4A]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Assigned Role *</label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as StaffRole)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:border-[#0B1F4A]"
            >
              <option value="super_admin">Super Admin (Principal / IT)</option>
              <option value="content_editor">Content Editor (Office / Teacher)</option>
              <option value="notice_writer">Notice Writer (Notices &amp; Ticker only)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Initial Strong Password *
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Min 8 chars, Aa1!"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-[#0B1F4A]"
            />
            <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-slate-500">
              <span className={pwChecks.len ? 'text-emerald-700 font-semibold' : ''}>8+ chars</span>
              <span className={pwChecks.upper ? 'text-emerald-700 font-semibold' : ''}>Upper</span>
              <span className={pwChecks.lower ? 'text-emerald-700 font-semibold' : ''}>Lower</span>
              <span className={pwChecks.numSym ? 'text-emerald-700 font-semibold' : ''}>Number &amp; Symbol</span>
            </div>
          </div>

          {role === 'super_admin' && (
            <div className="md:col-span-2 lg:col-span-3">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={twoFactorEnabled}
                  onChange={(e) => setTwoFactorEnabled(e.target.checked)}
                  className="rounded border-slate-300"
                />
                Require 2-Step OTP verification on sign-in (when Email/SMS OTP gateway is configured)
              </label>
            </div>
          )}

          <div className="md:col-span-2 lg:col-span-3 flex justify-end">
            <button
              type="submit"
              disabled={creating}
              className="px-5 py-2.5 rounded-xl bg-[#0B1F4A] hover:bg-[#071535] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-60"
            >
              <UserPlus className="w-4 h-4 text-[#C9A227]" />
              {creating ? 'Creating Staff Account...' : 'Create Staff Account'}
            </button>
          </div>
        </form>
      </div>

      <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 overflow-hidden shadow-xs">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="font-display text-base font-bold text-[#0B1F4A]">
              Staff Accounts ({users.length})
            </h3>
            <p className="text-xs text-slate-500">
              Permissions are strictly enforced on the server for every request.
            </p>
          </div>
        </div>

        <div className="divide-y divide-slate-100">
          {users.map((u) => {
            const isSelf = u.staffId === currentStaffId;
            return (
              <div
                key={u.staffId}
                className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-sm text-[#0B1F4A]">{u.name}</span>
                    <span className="font-mono-tabular text-[11px] px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                      {u.staffId}
                    </span>
                    <span
                      className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                        u.role === 'super_admin'
                          ? 'bg-[#0B1F4A] text-[#C9A227]'
                          : u.role === 'content_editor'
                            ? 'bg-[#FBF6E8] text-[#9A7A16] border border-[#C9A227]/40'
                            : 'bg-sky-50 text-sky-800 border border-sky-200'
                      }`}
                    >
                      {ROLE_LABELS[u.role]}
                    </span>
                    {!u.active && (
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-red-100 text-red-700">
                        Deactivated
                      </span>
                    )}
                    {u.locked && (
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-800">
                        Locked
                      </span>
                    )}
                    {isSelf && (
                      <span className="text-[11px] font-semibold text-emerald-700">(You)</span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500">
                    {u.email} • Mobile: {u.maskedMobile}
                    {u.lastLoginAt ? ` • Last login: ${new Date(u.lastLoginAt).toLocaleString()}` : ''}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label={`Role for ${u.name}`}
                    value={u.role}
                    disabled={isSelf || busyId === u.staffId}
                    onChange={(e) =>
                      patchUser(
                        u,
                        { role: e.target.value as StaffRole },
                        `Updated role for ${u.name}.`
                      )
                    }
                    className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white disabled:opacity-60"
                  >
                    <option value="super_admin">Super Admin</option>
                    <option value="content_editor">Content Editor</option>
                    <option value="notice_writer">Notice Writer</option>
                  </select>

                  {u.role === 'super_admin' && (
                    <button
                      type="button"
                      disabled={busyId === u.staffId}
                      onClick={() =>
                        patchUser(
                          u,
                          { twoFactorEnabled: !u.twoFactorEnabled },
                          `2-Step OTP ${!u.twoFactorEnabled ? 'enabled' : 'disabled'} for ${u.name}.`
                        )
                      }
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border inline-flex items-center gap-1 ${
                        u.twoFactorEnabled
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                          : 'bg-white border-slate-300 text-slate-700'
                      }`}
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      {u.twoFactorEnabled ? '2FA On' : '2FA Off'}
                    </button>
                  )}

                  {u.locked && (
                    <button
                      type="button"
                      disabled={busyId === u.staffId}
                      onClick={() => patchUser(u, { unlock: true }, `Unlocked ${u.name}.`)}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-50 border border-amber-200 text-amber-800 inline-flex items-center gap-1"
                    >
                      <LockOpen className="w-3.5 h-3.5" />
                      Unlock
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setResetTarget(u);
                      setResetPasswordVal('');
                    }}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    Reset Password
                  </button>

                  {!isSelf && (
                    <button
                      type="button"
                      disabled={busyId === u.staffId}
                      onClick={() => {
                        if (u.active) {
                          requestConfirm({
                            title: 'Deactivate Staff Account',
                            message: `Deactivate ${u.name} (${u.staffId})? Their active staff session will be terminated immediately.`,
                            confirmLabel: 'Deactivate',
                            destructive: true,
                            onConfirm: () =>
                              patchUser(u, { active: false }, `Deactivated ${u.name}.`),
                          });
                        } else {
                          patchUser(u, { active: true }, `Reactivated ${u.name}.`);
                        }
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 border ${
                        u.active
                          ? 'bg-red-50 border-red-200 text-red-700 hover:bg-red-100'
                          : 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                      }`}
                    >
                      {u.active ? (
                        <>
                          <UserX className="w-3.5 h-3.5" /> Deactivate
                        </>
                      ) : (
                        <>
                          <UserCheck className="w-3.5 h-3.5" /> Activate
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {resetTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 border border-[#0B1F4A]/15 shadow-xl">
            <h3 className="font-display text-lg font-bold text-[#0B1F4A]">
              Reset Password for {resetTarget.name}
            </h3>
            <p className="text-xs text-slate-600">
              Enter a new strong password (8+ characters with uppercase, lowercase, number, and symbol).
            </p>
            <input
              type="password"
              value={resetPasswordVal}
              onChange={(e) => setResetPasswordVal(e.target.value)}
              placeholder="New strong password"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const target = resetTarget;
                  const nextPw = resetPasswordVal;
                  await patchUser(
                    target,
                    { newPassword: nextPw },
                    `Password updated for ${target.name}.`
                  );
                  setResetTarget(null);
                }}
                className="px-4 py-2 rounded-xl bg-[#0B1F4A] text-white text-xs font-semibold"
              >
                Save New Password
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function ActivityLogViewer({ logs }: { logs: ActivityLogEntry[] }) {
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'ALL' | StaffRole>('ALL');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return logs.filter((entry) => {
      if (roleFilter !== 'ALL' && entry.role !== roleFilter) return false;
      if (!q) return true;
      return (
        entry.staffName.toLowerCase().includes(q) ||
        entry.action.toLowerCase().includes(q) ||
        entry.section.toLowerCase().includes(q) ||
        entry.itemTitle.toLowerCase().includes(q) ||
        entry.summary.toLowerCase().includes(q)
      );
    });
  }, [logs, query, roleFilter]);

  return (
    <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 overflow-hidden shadow-xs">
      <div className="p-6 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <History className="w-5 h-5 text-[#C9A227]" />
            <h2 className="font-display text-lg font-bold text-[#0B1F4A]">
              Immutable Activity Log
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Read-only audit trail of sign-ins, content edits, publishing, trash actions, and staff role changes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search staff, section, item..."
              className="rounded-xl border border-slate-300 pl-8 pr-3 py-1.5 text-xs focus:outline-none focus:border-[#0B1F4A]"
            />
          </div>
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as 'ALL' | StaffRole)}
            className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs bg-white"
          >
            <option value="ALL">All Roles</option>
            <option value="super_admin">Super Admin</option>
            <option value="content_editor">Content Editor</option>
            <option value="notice_writer">Notice Writer</option>
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="p-10 text-center text-sm text-slate-500">
          No matching activity entries recorded yet.
        </div>
      ) : (
        <div className="divide-y divide-slate-100 max-h-[640px] overflow-y-auto">
          {filtered.map((entry) => (
            <div key={entry.id} className="px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
              <div className="space-y-0.5">
                <p className="font-semibold text-[#0B1F4A]">{entry.summary}</p>
                <p className="text-slate-500">
                  <span className="font-mono-tabular uppercase font-semibold text-[#9A7A16]">
                    {entry.action}
                  </span>{' '}
                  • Section: {entry.section} • Staff: {entry.staffName} ({ROLE_LABELS[entry.role]})
                </p>
              </div>
              <span className="font-mono-tabular text-[11px] text-slate-400 shrink-0">
                {new Date(entry.timestamp).toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function TrashManager({
  items,
  isSuperAdmin,
  onRestore,
  onPermanentDelete,
  requestConfirm,
}: {
  items: CmsTrashItem[];
  isSuperAdmin: boolean;
  onRestore: (trashId: string) => Promise<void>;
  onPermanentDelete: (trashId: string) => Promise<void>;
  requestConfirm: (req: ConfirmRequest) => void;
}) {
  const [busyId, setBusyId] = useState<string | null>(null);

  return (
    <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 overflow-hidden shadow-xs">
      <div className="p-6 border-b border-slate-100 flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Trash2 className="w-5 h-5 text-[#C9A227]" />
            <h2 className="font-display text-lg font-bold text-[#0B1F4A]">
              Recently Deleted (30-Day Trash)
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Deleted items are retained for 30 days so staff can undo accidental deletions.
          </p>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="p-12 text-center space-y-2">
          <ShieldAlert className="w-8 h-8 text-slate-300 mx-auto" />
          <p className="text-sm font-medium text-slate-600">Trash is empty.</p>
          <p className="text-xs text-slate-400">
            Items deleted from website sections appear here for 30 days.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-slate-100">
          {items.map((item) => {
            const daysLeft = Math.max(
              0,
              Math.ceil((new Date(item.expiresAt).getTime() - Date.now()) / (24 * 60 * 60 * 1000))
            );
            return (
              <div
                key={item.trashId}
                className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-sm text-[#0B1F4A]">{item.title}</span>
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-[#F4F7FB] text-[#0B1F4A]">
                      {item.section}
                    </span>
                    <span className="text-[11px] text-amber-700 font-medium">
                      {daysLeft} day(s) left
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">
                    Deleted by {item.deletedBy} on {new Date(item.deletedAt).toLocaleString()}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={busyId === item.trashId}
                    onClick={async () => {
                      setBusyId(item.trashId);
                      try {
                        await onRestore(item.trashId);
                      } finally {
                        setBusyId(null);
                      }
                    }}
                    className="px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Restore (Undo)
                  </button>

                  {isSuperAdmin && (
                    <button
                      type="button"
                      disabled={busyId === item.trashId}
                      onClick={() =>
                        requestConfirm({
                          title: 'Delete Permanently',
                          message: `Permanently delete "${item.title}"? This action cannot be undone.`,
                          confirmLabel: 'Delete Forever',
                          destructive: true,
                          onConfirm: async () => {
                            setBusyId(item.trashId);
                            try {
                              await onPermanentDelete(item.trashId);
                            } finally {
                              setBusyId(null);
                            }
                          },
                        })
                      }
                      className="px-3 py-2 rounded-xl bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 text-xs font-semibold"
                    >
                      Delete Forever
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
