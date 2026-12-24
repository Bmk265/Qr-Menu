import React, { useState } from 'react';
import { Plus, Lock, Pencil, Trash2, UserCheck } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { StaffMember, StaffPermissions, StaffRole } from '../../store/types';
import { PortalModal } from '../shared/PortalModal';

const ROLES: StaffRole[] = ['Owner', 'Manager', 'Cashier', 'Waiter', 'Chef', 'Reception', 'Rider'];

const DEFAULT_PERMS: StaffPermissions = {
  canDiscount: false,
  canVoidOrder: false,
  canEditMenu: false,
  canManageInventory: false,
  canViewReports: false,
  canManageSettings: false,
  canManageRooms: false,
};

const PERM_LABELS: { key: keyof StaffPermissions; label: string }[] = [
  { key: 'canDiscount', label: 'Apply Discounts' },
  { key: 'canVoidOrder', label: 'Void Orders' },
  { key: 'canEditMenu', label: 'Edit Menu' },
  { key: 'canManageInventory', label: 'Manage Stock' },
  { key: 'canViewReports', label: 'View Reports' },
  { key: 'canManageSettings', label: 'Edit Settings' },
  { key: 'canManageRooms', label: 'Manage Rooms' },
];

export const StaffTab: React.FC = () => {
  const { state, currentStaff, saveStaff, deleteStaff, switchStaffDirect, lockPanel } = useAppStore();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<StaffMember | null>(null);
  const [name, setName] = useState('');
  const [role, setRole] = useState<StaffRole>('Waiter');
  const [phone, setPhone] = useState('');
  const [pin, setPin] = useState('');
  const [active, setActive] = useState(true);
  const [assignedTableIds, setAssignedTableIds] = useState<string[]>([]);
  const [permissions, setPermissions] = useState<StaffPermissions>(DEFAULT_PERMS);

  const openModal = (member: StaffMember | null) => {
    setEditing(member);
    if (member) {
      setName(member.name);
      setRole(member.role);
      setPhone(member.phone);
      setPin(member.pin);
      setActive(member.active);
      setAssignedTableIds(member.assignedTableIds);
      setPermissions(member.permissions);
    } else {
      setName('');
      setRole('Cashier');
      setPhone('');
      setPin(String(Math.floor(1000 + Math.random() * 9000)));
      setActive(true);
      setAssignedTableIds([]);
      setPermissions({ ...DEFAULT_PERMS });
    }
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || pin.replace(/\D/g, '').length !== 4) return;
    saveStaff({
      id: editing?.id,
      name: name.trim(),
      role,
      phone: phone.trim(),
      pin: pin.replace(/\D/g, '').slice(0, 4),
      active,
      assignedTableIds,
      permissions,
    });
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-zinc-900">Staff &amp; PIN Roles</h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            Active operator: <span className="font-bold text-zinc-800">{currentStaff?.name} ({currentStaff?.role})</span>
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={lockPanel}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-bold text-zinc-800 hover:bg-zinc-50"
          >
            <Lock className="h-4 w-4" />
            Test PIN Lock Screen
          </button>
          <button
            type="button"
            onClick={() => openModal(null)}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#0F3D2E] px-4 text-xs font-bold text-white hover:bg-[#14533F]"
          >
            <Plus className="h-4 w-4" />
            Add Staff
          </button>
        </div>
      </div>

      {/* Staff Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {state.staff.map((member) => {
          const isCurrent = member.id === currentStaff?.id;
          const grantedPerms = PERM_LABELS.filter((p) => member.permissions[p.key]).map((p) => p.label);
          return (
            <div
              key={member.id}
              className={`rounded-2xl border p-4 bg-white space-y-3 ${
                isCurrent ? 'border-[#0F3D2E] ring-1 ring-[#0F3D2E]/15' : 'border-zinc-200'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-display text-base font-bold text-zinc-900">{member.name}</h3>
                  <p className="text-xs text-zinc-500">
                    {member.role} · <span className="font-mono">{member.phone}</span>
                  </p>
                </div>
                <span className="font-mono text-xs font-bold bg-zinc-100 px-2 py-1 rounded-md text-zinc-800">
                  PIN {member.pin}
                </span>
              </div>

              <div className="text-xs text-zinc-600">
                <span className="font-semibold text-zinc-700">Permissions: </span>
                {grantedPerms.length > 0 ? grantedPerms.join(', ') : 'Basic floor / kitchen view'}
              </div>

              {member.assignedTableIds.length > 0 && (
                <div className="text-xs text-zinc-600">
                  <span className="font-semibold text-zinc-700">Assigned Tables: </span>
                  {member.assignedTableIds
                    .map((id) => state.tables.find((t) => t.id === id)?.label)
                    .filter(Boolean)
                    .join(', ')}
                </div>
              )}

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-zinc-100">
                <button
                  type="button"
                  disabled={isCurrent}
                  onClick={() => switchStaffDirect(member.id)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-bold text-[#0F3D2E] disabled:bg-zinc-100 disabled:border-zinc-200 disabled:text-zinc-500"
                >
                  <UserCheck className="h-3.5 w-3.5" />
                  {isCurrent ? 'Signed In' : 'Switch To'}
                </button>
                <div className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openModal(member)}
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 text-zinc-600 hover:bg-zinc-50"
                    aria-label="Edit staff"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  {member.role !== 'Owner' && (
                    <button
                      type="button"
                      onClick={() => deleteStaff(member.id)}
                      className="flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 text-red-600 hover:bg-red-50"
                      aria-label="Remove staff"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Staff Editor Modal */}
      <PortalModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit ${editing.name}` : 'Add Staff Member'}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">Full Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="h-10 w-full rounded-xl border border-zinc-200 px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">Role</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as StaffRole)}
                className="h-10 w-full rounded-xl border border-zinc-200 px-2.5 text-sm font-semibold"
              >
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">Phone</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="h-10 w-full rounded-xl border border-zinc-200 px-3 font-mono text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">4-Digit PIN</label>
              <input
                type="text"
                maxLength={4}
                required
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                className="h-10 w-full rounded-xl border border-zinc-200 px-3 font-mono text-sm"
              />
            </div>
          </div>

          <div>
            <span className="block text-xs font-bold text-zinc-700 mb-2">Role Permissions</span>
            <div className="grid grid-cols-2 gap-2 text-xs">
              {PERM_LABELS.map((pl) => (
                <label key={pl.key} className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={permissions[pl.key]}
                    onChange={(e) =>
                      setPermissions((prev) => ({ ...prev, [pl.key]: e.target.checked }))
                    }
                    className="h-4 w-4 accent-[#0F3D2E]"
                  />
                  <span>{pl.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div>
            <span className="block text-xs font-bold text-zinc-700 mb-2">Assigned Tables (Waiter)</span>
            <div className="flex flex-wrap gap-1.5">
              {state.tables.map((t) => {
                const checked = assignedTableIds.includes(t.id);
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() =>
                      setAssignedTableIds((prev) =>
                        checked ? prev.filter((id) => id !== t.id) : [...prev, t.id]
                      )
                    }
                    className={`h-8 rounded-lg border px-2.5 text-xs font-semibold transition ${
                      checked
                        ? 'bg-[#0F3D2E] text-white border-[#0F3D2E]'
                        : 'bg-white text-zinc-700 border-zinc-200'
                    }`}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            className="h-11 w-full rounded-xl bg-[#0F3D2E] text-sm font-bold text-white hover:bg-[#14533F]"
          >
            Save Staff Member
          </button>
        </form>
      </PortalModal>
    </div>
  );
};
