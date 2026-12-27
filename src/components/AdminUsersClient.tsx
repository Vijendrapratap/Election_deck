"use client";

import { useState } from "react";
import { Plus, ShieldCheck } from "lucide-react";
import { formatRelativeDate, type RoleValue } from "@/lib/constants";
import { RolePill } from "./ui/Badges";

interface UserRow {
  id: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  role: RoleValue;
  isVerified: boolean;
  isActive: boolean;
  lastLoginAt: string | null;
  vidhanSabhaIds: string[];
  gramPanchayatIds: string[];
  scopeLabels: string[];
}

export function AdminUsersClient({
  initialUsers,
  vidhanSabhas,
  gramPanchayats,
}: {
  initialUsers: UserRow[];
  vidhanSabhas: { id: string; code: string; name: string }[];
  gramPanchayats: { id: string; label: string }[];
}) {
  const [users, setUsers] = useState(initialUsers);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [selectedVs, setSelectedVs] = useState<string[]>([]);
  const [selectedGps, setSelectedGps] = useState<string[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const [form, setForm] = useState({
    fullName: "",
    email: "",
    phone: "",
    role: "BLOCK_HEAD" as RoleValue,
    vidhanSabhaIds: [] as string[],
    gramPanchayatIds: [] as string[],
  });

  async function refresh() {
    const res = await fetch("/api/admin/users");
    if (!res.ok) return;
    const json = await res.json();
    setUsers(
      json.users.map((u: {
        id: string;
        fullName: string;
        email: string | null;
        phone: string | null;
        role: RoleValue;
        isVerified: boolean;
        isActive: boolean;
        lastLoginAt: string | null;
        vidhanSabhas: { id: string; code: string; name: string }[];
        gramPanchayats: { id: string; name: string; blockName: string }[];
      }) => ({
        id: u.id,
        fullName: u.fullName,
        email: u.email,
        phone: u.phone,
        role: u.role,
        isVerified: u.isVerified,
        isActive: u.isActive,
        lastLoginAt: u.lastLoginAt,
        vidhanSabhaIds: u.vidhanSabhas.map((v) => v.id),
        gramPanchayatIds: u.gramPanchayats.map((g) => g.id),
        scopeLabels:
          u.role === "ADMIN"
            ? ["All Constituencies"]
            : u.role === "MINISTER"
              ? u.vidhanSabhas.map((v) => `${v.name} (${v.code})`)
              : u.gramPanchayats.map((g) => `${g.name} · ${g.blockName}`),
      })),
    );
  }

  async function createUser(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setMsg(null);
    const res = await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const json = await res.json();
    if (!res.ok) {
      setErr(json.error || "Unable to provision user");
      return;
    }
    setForm({ fullName: "", email: "", phone: "", role: "BLOCK_HEAD", vidhanSabhaIds: [], gramPanchayatIds: [] });
    await refresh();
    setMsg("User account provisioned and ready for OTP login.");
  }

  async function toggleActive(u: UserRow) {
    const res = await fetch(`/api/admin/users/${u.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !u.isActive }),
    });
    if (res.ok) {
      await refresh();
      setMsg(`${u.fullName} marked ${!u.isActive ? "active" : "inactive (sessions revoked)"}.`);
    }
  }

  async function saveScope(u: UserRow) {
    const res = await fetch(`/api/admin/users/${u.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        vidhanSabhaIds: u.role === "MINISTER" ? selectedVs : undefined,
        gramPanchayatIds: u.role === "BLOCK_HEAD" ? selectedGps : undefined,
      }),
    });
    if (res.ok) {
      setEditingId(null);
      await refresh();
      setMsg(`Updated scope assignments for ${u.fullName}.`);
    }
  }

  function toggleInList(list: string[], id: string) {
    return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[26px] font-semibold tracking-[-0.025em] text-ink">
          Users & Scope Assignments
        </h1>
        <p className="mt-1 text-[13px] text-ink-secondary">
          Provision verified accounts and assign Vidhan Sabhas (Ministers) or Gram Panchayats (Block Heads).
        </p>
      </div>

      {msg && <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-[13px] text-emerald-800">{msg}</p>}
      {err && <p className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-[13px] text-red-700">{err}</p>}

      {/* Add User Form */}
      <form onSubmit={createUser} className="card space-y-4 p-5">
        <h2 className="text-[15px] font-semibold text-ink">Provision New User</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <input required placeholder="Full Name" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className="input-field" />
          <input placeholder="Email (optional if phone set)" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="input-field" />
          <input placeholder="+91 Mobile (optional if email set)" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="input-field" />
          <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as RoleValue })} className="input-field">
            <option value="BLOCK_HEAD">Block Head</option>
            <option value="MINISTER">Minister</option>
            <option value="ADMIN">Admin</option>
          </select>
        </div>

        {form.role === "MINISTER" && (
          <div>
            <p className="mb-1.5 text-[12px] font-medium text-ink-secondary">Assign Vidhan Sabha(s)</p>
            <div className="flex flex-wrap gap-2">
              {vidhanSabhas.map((v) => {
                const checked = form.vidhanSabhaIds.includes(v.id);
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setForm({ ...form, vidhanSabhaIds: toggleInList(form.vidhanSabhaIds, v.id) })}
                    className="rounded-full border px-3 py-1 text-[12px] font-medium transition-colors"
                    style={{
                      borderColor: checked ? "var(--accent)" : "var(--line-strong)",
                      backgroundColor: checked ? "var(--accent-soft)" : "#fff",
                      color: checked ? "var(--accent)" : "var(--ink-secondary)",
                    }}
                  >
                    {v.code} · {v.name}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {form.role === "BLOCK_HEAD" && (
          <div>
            <p className="mb-1.5 text-[12px] font-medium text-ink-secondary">Assign Gram Panchayat(s) (1 or many)</p>
            <div className="flex flex-wrap gap-2">
              {gramPanchayats.map((g) => {
                const checked = form.gramPanchayatIds.includes(g.id);
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setForm({ ...form, gramPanchayatIds: toggleInList(form.gramPanchayatIds, g.id) })}
                    className="rounded-full border px-3 py-1 text-[12px] font-medium transition-colors"
                    style={{
                      borderColor: checked ? "var(--accent)" : "var(--line-strong)",
                      backgroundColor: checked ? "var(--accent-soft)" : "#fff",
                      color: checked ? "var(--accent)" : "var(--ink-secondary)",
                    }}
                  >
                    {g.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="flex justify-end">
          <button type="submit" className="btn-primary">
            <Plus className="h-4 w-4" /> Create Account
          </button>
        </div>
      </form>

      {/* Users Table */}
      <div className="card divide-y divide-line">
        {users.map((u) => {
          const isEditing = editingId === u.id;
          return (
            <div key={u.id} className="p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-[15px] font-semibold text-ink">{u.fullName}</p>
                    <RolePill role={u.role} />
                    {u.isVerified && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700">
                        <ShieldCheck className="h-3.5 w-3.5" /> Verified
                      </span>
                    )}
                    {!u.isActive && (
                      <span className="rounded bg-red-50 px-2 py-0.5 text-[11px] font-medium text-red-700">
                        Inactive
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 font-mono text-[12px] text-ink-muted">
                    {[u.email, u.phone].filter(Boolean).join(" · ")} · Last login {formatRelativeDate(u.lastLoginAt)}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {u.scopeLabels.length > 0 ? (
                      u.scopeLabels.map((lbl) => (
                        <span key={lbl} className="rounded-md bg-control px-2 py-0.5 text-[11px] text-ink-secondary">
                          {lbl}
                        </span>
                      ))
                    ) : (
                      <span className="text-[12px] text-amber-700">No scope assigned yet</span>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {u.role !== "ADMIN" && (
                    <button
                      type="button"
                      onClick={() => {
                        if (isEditing) {
                          setEditingId(null);
                        } else {
                          setEditingId(u.id);
                          setSelectedVs(u.vidhanSabhaIds);
                          setSelectedGps(u.gramPanchayatIds);
                        }
                      }}
                      className="btn-secondary text-[12px]"
                    >
                      {isEditing ? "Cancel" : "Edit Scope"}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => toggleActive(u)}
                    className="btn-secondary text-[12px]"
                  >
                    {u.isActive ? "Deactivate" : "Activate"}
                  </button>
                </div>
              </div>

              {isEditing && (
                <div className="mt-4 rounded-lg border border-line bg-surface-subtle p-4 space-y-3">
                  {u.role === "MINISTER" ? (
                    <div className="flex flex-wrap gap-2">
                      {vidhanSabhas.map((v) => {
                        const checked = selectedVs.includes(v.id);
                        return (
                          <button
                            key={v.id}
                            type="button"
                            onClick={() => setSelectedVs(toggleInList(selectedVs, v.id))}
                            className="rounded-full border px-3 py-1 text-[12px] font-medium"
                            style={{
                              borderColor: checked ? "var(--accent)" : "var(--line-strong)",
                              backgroundColor: checked ? "var(--accent-soft)" : "#fff",
                              color: checked ? "var(--accent)" : "var(--ink-secondary)",
                            }}
                          >
                            {v.code} · {v.name}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {gramPanchayats.map((g) => {
                        const checked = selectedGps.includes(g.id);
                        return (
                          <button
                            key={g.id}
                            type="button"
                            onClick={() => setSelectedGps(toggleInList(selectedGps, g.id))}
                            className="rounded-full border px-3 py-1 text-[12px] font-medium"
                            style={{
                              borderColor: checked ? "var(--accent)" : "var(--line-strong)",
                              backgroundColor: checked ? "var(--accent-soft)" : "#fff",
                              color: checked ? "var(--accent)" : "var(--ink-secondary)",
                            }}
                          >
                            {g.label}
                          </button>
                        );
                      })}
                    </div>
                  )}
                  <button type="button" onClick={() => saveScope(u)} className="btn-accent text-[12px]">
                    Save Assignment
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
