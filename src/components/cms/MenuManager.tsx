import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronRight,
  Eye,
  EyeOff,
  ListTree,
  Plus,
  RotateCcw,
  Save,
  Trash2,
} from 'lucide-react';
import type { NavMenuChildItem, NavMenuItem, QuickLinkIconName } from '../../types/school';
import {
  DEFAULT_NAV_MENU,
  MENU_ICON_OPTIONS,
  renderMenuIcon,
} from '../../config/defaultNavMenu';
import type { ConfirmRequest } from './StaffUsersAndLogsPanel';

const COMMON_ROUTE_PRESETS = [
  '/',
  '/about',
  '/about#vision-mission',
  '/about#history',
  '/#principals-desk',
  '/administration',
  '/administration#management',
  '/administration#principal',
  '/faculty',
  '/academics',
  '/academics#classes',
  '/academics#curriculum',
  '/academics#calendar',
  '/admissions',
  '/admission/apply',
  '/admission/track',
  '/admission/verify-receipt',
  '/admissions#process',
  '/admissions#documents',
  '/admissions#enquiry',
  '/portal',
  '/portal?role=student',
  '/portal?role=guardian',
  '/portal/register',
  '/portal?tab=fees',
  '/portal?tab=academics',
  '/portal?tab=attendance',
  '/portal?tab=timetable',
  '/downloads',
  '/gallery',
  '/gallery#campus-life',
  '/#video-gallery',
  '/#news-events',
  '/notices',
  '/notices?category=Admission',
  '/notices?category=Exam',
  '/notices?category=Circular',
  '/notices?category=Holiday',
  '/contact',
  '/contact#map',
  '/contact#enquiry',
  '/staff-login',
  '/coming-soon/rules-and-regulations',
  '/coming-soon/office-staff',
  '/coming-soon/fee-structure',
];

function cloneMenu(list: NavMenuItem[]): NavMenuItem[] {
  return list.map((item, idx) => ({
    ...item,
    order: idx,
    visible: item.visible !== false,
    children: (item.children || []).map((child, cIdx) => ({
      ...child,
      order: cIdx,
      visible: child.visible !== false,
    })),
  }));
}

export function MenuManager({
  navMenu,
  onSaveSection,
  requestConfirm,
}: {
  navMenu?: NavMenuItem[];
  onSaveSection: (section: string, value: unknown, actionLabel: string, title: string) => Promise<void>;
  requestConfirm: (req: ConfirmRequest) => void;
}) {
  const [items, setItems] = useState<NavMenuItem[]>(() =>
    cloneMenu(navMenu && navMenu.length > 0 ? navMenu : DEFAULT_NAV_MENU)
  );
  const [selectedTopId, setSelectedTopId] = useState<string>(() => {
    const initial = navMenu && navMenu.length > 0 ? navMenu : DEFAULT_NAV_MENU;
    return initial[1]?.id || initial[0]?.id || '';
  });
  const [editingTop, setEditingTop] = useState<NavMenuItem | null>(null);
  const [editingChild, setEditingChild] = useState<NavMenuChildItem | null>(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (navMenu && navMenu.length > 0) {
      setItems(cloneMenu(navMenu));
      setDirty(false);
    }
  }, [navMenu]);

  const selectedTop = items.find((i) => i.id === selectedTopId) || items[0] || null;

  const commitSave = async (nextMenu: NavMenuItem[], label = 'UPDATE_NAV_MENU') => {
    setSaving(true);
    try {
      const normalized = cloneMenu(nextMenu);
      await onSaveSection('navMenu', normalized, label, 'Main Navigation Menu');
      setItems(normalized);
      setDirty(false);
    } finally {
      setSaving(false);
    }
  };

  const moveTop = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= items.length) return;
    const copy = [...items];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    setItems(cloneMenu(copy));
    setDirty(true);
  };

  const toggleTopVisibility = (id: string) => {
    setItems((prev) =>
      prev.map((m) => (m.id === id ? { ...m, visible: m.visible === false } : m))
    );
    setDirty(true);
  };

  const deleteTop = (item: NavMenuItem) => {
    requestConfirm({
      title: 'Remove Top Menu Item',
      message: `Remove "${item.labelEn}" and its dropdown options from the navigation bar? You can restore the default menu anytime.`,
      confirmLabel: 'Remove',
      destructive: true,
      onConfirm: async () => {
        const next = cloneMenu(items.filter((m) => m.id !== item.id));
        if (selectedTopId === item.id) {
          setSelectedTopId(next[0]?.id || '');
        }
        await commitSave(next, 'DELETE_NAV_ITEM');
      },
    });
  };

  const handleSaveTopForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTop) return;
    const exists = items.some((m) => m.id === editingTop.id);
    const next = exists
      ? items.map((m) => (m.id === editingTop.id ? { ...editingTop, children: m.children || [] } : m))
      : [...items, { ...editingTop, order: items.length, children: editingTop.children || [] }];
    const cloned = cloneMenu(next);
    setItems(cloned);
    setSelectedTopId(editingTop.id);
    setEditingTop(null);
    setDirty(true);
  };

  const moveChild = (topId: string, idx: number, dir: -1 | 1) => {
    setItems((prev) =>
      prev.map((m) => {
        if (m.id !== topId) return m;
        const kids = [...(m.children || [])];
        const target = idx + dir;
        if (target < 0 || target >= kids.length) return m;
        const [moved] = kids.splice(idx, 1);
        kids.splice(target, 0, moved);
        return { ...m, children: kids.map((c, i) => ({ ...c, order: i })) };
      })
    );
    setDirty(true);
  };

  const toggleChildVisibility = (topId: string, childId: string) => {
    setItems((prev) =>
      prev.map((m) => {
        if (m.id !== topId) return m;
        return {
          ...m,
          children: (m.children || []).map((c) =>
            c.id === childId ? { ...c, visible: c.visible === false } : c
          ),
        };
      })
    );
    setDirty(true);
  };

  const deleteChild = (topId: string, child: NavMenuChildItem) => {
    requestConfirm({
      title: 'Remove Dropdown Option',
      message: `Remove "${child.labelEn}" from this dropdown menu?`,
      confirmLabel: 'Remove',
      destructive: true,
      onConfirm: async () => {
        const next = items.map((m) => {
          if (m.id !== topId) return m;
          return {
            ...m,
            children: (m.children || []).filter((c) => c.id !== child.id),
          };
        });
        setItems(cloneMenu(next));
        setDirty(true);
      },
    });
  };

  const handleSaveChildForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingChild || !selectedTop) return;
    setItems((prev) =>
      cloneMenu(
        prev.map((m) => {
          if (m.id !== selectedTop.id) return m;
          const kids = m.children || [];
          const exists = kids.some((c) => c.id === editingChild.id);
          const updatedKids = exists
            ? kids.map((c) => (c.id === editingChild.id ? editingChild : c))
            : [...kids, { ...editingChild, order: kids.length }];
          return { ...m, children: updatedKids };
        })
      )
    );
    setEditingChild(null);
    setDirty(true);
  };

  return (
    <div className="space-y-6">
      <datalist id="nav-route-presets">
        {COMMON_ROUTE_PRESETS.map((r) => (
          <option key={r} value={r} />
        ))}
      </datalist>

      {/* Header Action Card */}
      <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <ListTree className="w-5 h-5 text-[#C9A227]" />
            <h2 className="font-display text-lg font-bold text-[#0B1F4A]">
              Navigation Menu Manager ({items.length} Main Items)
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Add, edit, reorder, or hide main menu items and hover dropdown options. Changes publish directly to the live header navigation bar.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              requestConfirm({
                title: 'Reset to Default School Menu',
                message:
                  'Restore all 9 standard school navigation menus and dropdown options to the approved institutional default?',
                confirmLabel: 'Reset & Save',
                onConfirm: async () => {
                  const def = cloneMenu(DEFAULT_NAV_MENU);
                  setSelectedTopId(def[1]?.id || def[0]?.id || '');
                  setEditingTop(null);
                  setEditingChild(null);
                  await commitSave(def, 'RESET_NAV_MENU');
                },
              })
            }
            className="px-3.5 py-2 rounded-xl border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50 inline-flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Default
          </button>

          <button
            type="button"
            onClick={() => commitSave(items)}
            disabled={saving}
            className={`px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
              dirty
                ? 'bg-[#C9A227] text-[#071535] hover:bg-[#b5901d] shadow-sm'
                : 'bg-[#0B1F4A] text-white hover:bg-[#071535]'
            }`}
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? 'Saving...' : dirty ? 'Save Menu Changes*' : 'Save Menu'}
          </button>
        </div>
      </div>

      {/* Top-Level Item Editor Form */}
      {editingTop && (
        <form
          onSubmit={handleSaveTopForm}
          className="rounded-2xl bg-white border border-[#C9A227]/60 p-6 space-y-4 shadow-xs"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-[#0B1F4A]">
              {items.some((m) => m.id === editingTop.id) ? 'Edit Top Menu Item' : 'Add Top Menu Item'}
            </h3>
            <button
              type="button"
              onClick={() => setEditingTop(null)}
              className="text-xs font-semibold text-slate-500"
            >
              Cancel
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Label (English) *
              </label>
              <input
                type="text"
                required
                value={editingTop.labelEn}
                onChange={(e) => setEditingTop({ ...editingTop, labelEn: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Label (অসমীয়া)
              </label>
              <input
                type="text"
                value={editingTop.labelAs}
                onChange={(e) => setEditingTop({ ...editingTop, labelAs: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-assamese"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Direct Link (only if no dropdown options){(editingTop.children || []).length === 0 ? ' *' : ''}
              </label>
              {(editingTop.children || []).length > 0 ? (
                <p className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-500">
                  Dropdown menu only (opens on hover; clicking does not navigate).
                </p>
              ) : (
                <input
                  type="text"
                  required
                  list="nav-route-presets"
                  value={editingTop.path || ''}
                  onChange={(e) => setEditingTop({ ...editingTop, path: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono-tabular"
                />
              )}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-6">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={editingTop.visible !== false}
                onChange={(e) => setEditingTop({ ...editingTop, visible: e.target.checked })}
              />
              Visible on navigation bar
            </label>
            {(editingTop.children || []).length === 0 && (
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(editingTop.openInNewTab)}
                  onChange={(e) => setEditingTop({ ...editingTop, openInNewTab: e.target.checked })}
                />
                Open link in new tab
              </label>
            )}
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditingTop(null)}
              className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-[#0B1F4A] text-white text-xs font-semibold"
            >
              Apply Item
            </button>
          </div>
        </form>
      )}

      {/* Split Workspace: Left = Main Menu List, Right = Selected Dropdown Options */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Top-Level Menu Items */}
        <div className="lg:col-span-5 rounded-2xl bg-white border border-[#0B1F4A]/10 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between bg-[#F4F7FB]">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#0B1F4A]">
              Main Menu Items
            </h3>
            <button
              type="button"
              onClick={() =>
                setEditingTop({
                  id: `nav-${Date.now()}`,
                  labelEn: '',
                  labelAs: '',
                  path: '/coming-soon/new-page',
                  visible: true,
                  status: 'published',
                  order: items.length,
                  children: [],
                })
              }
              className="px-3 py-1.5 rounded-lg bg-[#0B1F4A] text-white text-[11px] font-semibold inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5 text-[#C9A227]" />
              Add Menu
            </button>
          </div>

          <div className="divide-y divide-slate-100">
            {items.map((item, idx) => {
              const selected = selectedTop?.id === item.id;
              return (
                <div
                  key={item.id}
                  onClick={() => {
                    setSelectedTopId(item.id);
                    setEditingChild(null);
                  }}
                  className={`p-4 cursor-pointer transition-colors flex items-center justify-between gap-2 ${
                    selected ? 'bg-[#FEF9E7]/85' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-[#0B1F4A] truncate">
                        {item.labelEn}
                      </span>
                      {item.visible === false && (
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-200 text-slate-600">
                          Hidden
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 font-mono-tabular truncate mt-0.5">
                      {(item.children || []).length > 0
                        ? `${(item.children || []).length} dropdown options (hover only)`
                        : item.path || '/'}
                    </p>
                  </div>

                  <div
                    className="flex items-center gap-1 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveTop(idx, -1)}
                      title="Move up"
                      className="p-1.5 rounded-lg border border-slate-200 bg-white disabled:opacity-35"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === items.length - 1}
                      onClick={() => moveTop(idx, 1)}
                      title="Move down"
                      className="p-1.5 rounded-lg border border-slate-200 bg-white disabled:opacity-35"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleTopVisibility(item.id)}
                      title={item.visible === false ? 'Show item' : 'Hide item'}
                      className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600"
                    >
                      {item.visible === false ? (
                        <EyeOff className="w-3.5 h-3.5" />
                      ) : (
                        <Eye className="w-3.5 h-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingTop(item)}
                      className="px-2.5 py-1 rounded-lg bg-[#0B1F4A] text-white text-[11px] font-semibold"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteTop(item)}
                      className="p-1.5 rounded-lg text-red-600 hover:bg-red-50"
                      title="Remove item"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                    <ChevronRight
                      className={`w-4 h-4 ${selected ? 'text-[#C9A227]' : 'text-slate-300'}`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Dropdown Options for Selected Menu Item */}
        <div className="lg:col-span-7 space-y-4">
          {selectedTop ? (
            <>
              <div className="rounded-2xl bg-white border border-[#0B1F4A]/10 overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 bg-[#F4F7FB]">
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#0B1F4A]">
                      Dropdown Options for &ldquo;{selectedTop.labelEn}&rdquo;
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Leave empty if this menu item should open directly with no dropdown.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setEditingChild({
                        id: `sub-${Date.now()}`,
                        labelEn: '',
                        labelAs: '',
                        descriptionEn: '',
                        descriptionAs: '',
                        path: '/coming-soon/new-section',
                        icon: 'BookOpen',
                        isNew: false,
                        dividerBefore: false,
                        openInNewTab: false,
                        visible: true,
                        status: 'published',
                        order: (selectedTop.children || []).length,
                      })
                    }
                    className="px-3 py-1.5 rounded-lg bg-[#0B1F4A] text-white text-[11px] font-semibold inline-flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5 text-[#C9A227]" />
                    Add Option
                  </button>
                </div>

                {editingChild && (
                  <form
                    onSubmit={handleSaveChildForm}
                    className="p-5 bg-[#FBF6E8]/45 border-b border-[#C9A227]/30 space-y-4"
                  >
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold text-[#0B1F4A]">
                        {(selectedTop.children || []).some((c) => c.id === editingChild.id)
                          ? 'Edit Dropdown Option'
                          : 'Add Dropdown Option'}
                      </p>
                      <button
                        type="button"
                        onClick={() => setEditingChild(null)}
                        className="text-xs text-slate-500"
                      >
                        Cancel
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Option Label (English) *
                        </label>
                        <input
                          type="text"
                          required
                          value={editingChild.labelEn}
                          onChange={(e) =>
                            setEditingChild({ ...editingChild, labelEn: e.target.value })
                          }
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Option Label (অসমীয়া)
                        </label>
                        <input
                          type="text"
                          value={editingChild.labelAs}
                          onChange={(e) =>
                            setEditingChild({ ...editingChild, labelAs: e.target.value })
                          }
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-assamese"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          1-Line Description (English, optional)
                        </label>
                        <input
                          type="text"
                          value={editingChild.descriptionEn || ''}
                          onChange={(e) =>
                            setEditingChild({ ...editingChild, descriptionEn: e.target.value })
                          }
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          1-Line Description (অসমীয়া, optional)
                        </label>
                        <input
                          type="text"
                          value={editingChild.descriptionAs || ''}
                          onChange={(e) =>
                            setEditingChild({ ...editingChild, descriptionAs: e.target.value })
                          }
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-assamese"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Link / Route *
                        </label>
                        <input
                          type="text"
                          required
                          list="nav-route-presets"
                          value={editingChild.path}
                          onChange={(e) =>
                            setEditingChild({ ...editingChild, path: e.target.value })
                          }
                          placeholder="/admissions#process or /coming-soon/slug"
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-mono-tabular"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Icon
                        </label>
                        <div className="flex items-center gap-2">
                          <span className="w-9 h-9 rounded-xl bg-[#FEF9E7] border border-[#C9A227]/40 text-[#9A7A16] flex items-center justify-center shrink-0">
                            {renderMenuIcon(editingChild.icon, 'w-4 h-4')}
                          </span>
                          <select
                            value={editingChild.icon || 'Link2'}
                            onChange={(e) =>
                              setEditingChild({
                                ...editingChild,
                                icon: e.target.value as QuickLinkIconName,
                              })
                            }
                            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                          >
                            {MENU_ICON_OPTIONS.map((ic) => (
                              <option key={ic} value={ic}>
                                {ic}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-5">
                      <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(editingChild.isNew)}
                          onChange={(e) =>
                            setEditingChild({ ...editingChild, isNew: e.target.checked })
                          }
                        />
                        Show red NEW badge
                      </label>
                      <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(editingChild.dividerBefore)}
                          onChange={(e) =>
                            setEditingChild({ ...editingChild, dividerBefore: e.target.checked })
                          }
                        />
                        Divider line above
                      </label>
                      <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(editingChild.openInNewTab)}
                          onChange={(e) =>
                            setEditingChild({ ...editingChild, openInNewTab: e.target.checked })
                          }
                        />
                        Open in new tab
                      </label>
                      <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={editingChild.visible !== false}
                          onChange={(e) =>
                            setEditingChild({ ...editingChild, visible: e.target.checked })
                          }
                        />
                        Visible
                      </label>
                    </div>

                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingChild(null)}
                        className="px-4 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold bg-white"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="px-4 py-1.5 rounded-xl bg-[#0B1F4A] text-white text-xs font-semibold"
                      >
                        Apply Option
                      </button>
                    </div>
                  </form>
                )}

                <div className="divide-y divide-slate-100">
                  {(selectedTop.children || []).length === 0 ? (
                    <div className="p-10 text-center text-xs text-slate-500">
                      No dropdown options under &ldquo;{selectedTop.labelEn}&rdquo;. Clicking this menu item navigates directly to{' '}
                      <code className="font-mono-tabular text-[#0B1F4A]">{selectedTop.path || '/'}</code>.
                    </div>
                  ) : (
                    (selectedTop.children || []).map((child, cIdx) => (
                      <div
                        key={child.id}
                        className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <span className="w-8 h-8 rounded-lg bg-[#FEF9E7] border border-[#C9A227]/35 text-[#9A7A16] flex items-center justify-center shrink-0">
                            {renderMenuIcon(child.icon, 'w-4 h-4')}
                          </span>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-semibold text-sm text-[#0B1F4A]">
                                {child.labelEn}
                              </span>
                              {child.isNew && (
                                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-red-600 text-white">
                                  NEW
                                </span>
                              )}
                              {child.visible === false && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-200 text-slate-600">
                                  Hidden
                                </span>
                              )}
                            </div>
                            {child.descriptionEn && (
                              <p className="text-xs text-slate-500 truncate">{child.descriptionEn}</p>
                            )}
                            <p className="text-[11px] text-slate-400 font-mono-tabular truncate">
                              {child.path}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={cIdx === 0}
                            onClick={() => moveChild(selectedTop.id, cIdx, -1)}
                            className="p-1.5 rounded-lg border border-slate-200 disabled:opacity-35"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={cIdx === (selectedTop.children || []).length - 1}
                            onClick={() => moveChild(selectedTop.id, cIdx, 1)}
                            className="p-1.5 rounded-lg border border-slate-200 disabled:opacity-35"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleChildVisibility(selectedTop.id, child.id)}
                            className="p-1.5 rounded-lg border border-slate-200 text-slate-600"
                          >
                            {child.visible === false ? (
                              <EyeOff className="w-3.5 h-3.5" />
                            ) : (
                              <Eye className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingChild(child)}
                            className="px-2.5 py-1.5 rounded-lg bg-[#0B1F4A] text-white text-xs font-semibold"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteChild(selectedTop.id, child)}
                            className="p-1.5 rounded-lg text-red-600 hover:bg-red-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
