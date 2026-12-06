import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { KeyRound, Pencil, Plus, ShieldCheck, UserCog } from "lucide-react";
import type { Role, UserRow } from "@shared/types";
import { DATE_FORMAT, ROLES, ROLE_LABELS } from "@shared/constants";
import { useCan } from "@/lib/auth";
import { api } from "@/lib/api";
import {
  Badge,
  Button,
  Card,
  EmptyRow,
  ErrorNotice,
  Field,
  Input,
  Modal,
  PageHeader,
  RolePill,
  Select,
  Spinner,
  TableShell,
  useToast,
} from "@/components/ui";

const blank = {
  name: "",
  email: "",
  password: "",
  role: "manager" as Role,
  designation: "",
  active: 1,
};

export default function UsersPage() {
  const can = useCan();
  const toast = useToast();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<UserRow | null>(null);
  const [form, setForm] = useState(blank);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const query = useQuery({
    queryKey: ["users"],
    queryFn: () => api<{ data: UserRow[] }>("/users"),
    enabled: can.manageUsers,
  });

  if (!can.manageUsers) {
    return (
      <div className="space-y-5">
        <PageHeader title="Users & roles" description="Role-based access control for the store register." />
        <Card className="flex flex-col items-center justify-center gap-2 py-20 text-center">
          <div className="rounded-2xl bg-rose-50 p-3 text-rose-600"><ShieldCheck className="h-6 w-6" /></div>
          <p className="text-sm font-bold text-slate-700">Administrator access required</p>
          <p className="max-w-sm text-xs text-slate-500">Only an administrator can manage users, roles and password resets.</p>
        </Card>
      </div>
    );
  }

  function openCreate() {
    setEditing(null);
    setForm(blank);
    setError("");
    setOpen(true);
  }

  function openEdit(user: UserRow) {
    setEditing(user);
    setForm({
      name: user.name,
      email: user.email,
      password: "",
      role: user.role,
      designation: user.designation ?? "",
      active: user.active,
    });
    setError("");
    setOpen(true);
  }

  async function submit() {
    setError("");
    if (!form.name.trim()) return setError("Enter the user's name.");
    if (!editing && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) return setError("Enter a valid email address.");
    if (!editing && form.password.length < 8) return setError("Password must be at least 8 characters.");
    if (editing && form.password && form.password.length < 8) return setError("New password must be at least 8 characters.");
    setSaving(true);
    try {
      if (editing) {
        await api(`/users/${editing.id}`, {
          method: "PATCH",
          json: {
            name: form.name.trim(),
            role: form.role,
            designation: form.designation.trim() || null,
            active: form.active,
            ...(form.password ? { password: form.password } : {}),
          },
        });
        toast("User updated.");
      } else {
        await api("/users", {
          method: "POST",
          json: {
            name: form.name.trim(),
            email: form.email.trim().toLowerCase(),
            password: form.password,
            role: form.role,
            designation: form.designation.trim() || null,
          },
        });
        toast("User created.");
      }
      setOpen(false);
      await qc.invalidateQueries({ queryKey: ["users"] });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the user.");
    } finally {
      setSaving(false);
    }
  }

  const rows = query.data?.data ?? [];

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Administration"
        title="Users & roles"
        description="Assign least-privilege roles to store, approval, issue and audit staff. Every action is attributed in the audit trail."
        actions={
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" /> Add user
          </Button>
        }
      />

      <div className="grid gap-3 md:grid-cols-5">
        {ROLES.map((r) => (
          <div key={r.value} className="card p-3.5">
            <div className="flex items-center justify-between gap-2">
              <RolePill role={r.value} />
              <span className="text-[10px] font-bold text-slate-400">{rows.filter((u) => u.role === r.value).length}</span>
            </div>
            <p className="mt-2 text-[10px] leading-snug text-slate-500">{r.description}</p>
          </div>
        ))}
      </div>

      {query.error && <ErrorNotice message="Could not load users." onRetry={() => void query.refetch()} />}

      <TableShell>
        <table className="w-full min-w-[820px]">
          <thead>
            <tr className="table-head">
              <th className="px-4 py-3">User</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Designation</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Created</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody>
            {query.isLoading && <tr><td colSpan={6} className="py-16 text-center"><Spinner className="mx-auto" /></td></tr>}
            {!query.isLoading && rows.length === 0 && <EmptyRow colSpan={6} title="No users" message="Add the first user account." />}
            {rows.map((u) => (
              <tr key={u.id} className="hover:bg-slate-50/60">
                <td className="table-cell px-4">
                  <div className="flex items-center gap-2.5">
                    <div className="grid h-8 w-8 place-items-center rounded-lg bg-brand-50 text-[10px] font-extrabold text-brand-700">
                      {u.name.split(" ").slice(0, 2).map((p) => p[0]).join("")}
                    </div>
                    <div>
                      <p className="text-xs font-bold text-slate-800">{u.name}</p>
                      <p className="text-[10px] text-slate-400">{u.email}</p>
                    </div>
                  </div>
                </td>
                <td className="table-cell px-4"><RolePill role={u.role} /></td>
                <td className="table-cell px-4 text-xs text-slate-500">{u.designation ?? "—"}</td>
                <td className="table-cell px-4"><Badge tone={u.active ? "green" : "slate"}>{u.active ? "Active" : "Inactive"}</Badge></td>
                <td className="table-cell px-4 text-xs text-slate-500">{DATE_FORMAT(u.createdAt)}</td>
                <td className="table-cell px-4 text-right">
                  <Button size="sm" variant="secondary" onClick={() => openEdit(u)}><Pencil className="h-3.5 w-3.5" /> Edit</Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableShell>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? "Edit user" : "Add user"}
        description={editing ? "Changes take effect on the user's next request. Password reset signs out all other sessions." : "Create a least-privilege account for directorate staff."}
        size="md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)} disabled={saving}>Cancel</Button>
            <Button onClick={submit} loading={saving}>
              {editing ? <UserCog className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              {editing ? "Save changes" : "Create user"}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Full name" required>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Ritu Das" />
            </Field>
            <Field label="Email" required>
              <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} disabled={Boolean(editing)} placeholder="name@assam.gov.in" />
            </Field>
            <Field label="Role" required>
              <Select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })}>
                {ROLES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
              </Select>
            </Field>
            <Field label="Designation">
              <Input value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} placeholder="e.g. Store Manager" />
            </Field>
            <Field label={editing ? "New password (optional)" : "Password"} required={!editing} hint="Minimum 8 characters">
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <Input type="password" className="pl-9" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder={editing ? "Leave blank to keep current" : "Set an initial password"} autoComplete="new-password" />
              </div>
            </Field>
            {editing && (
              <Field label="Status">
                <Select value={String(form.active)} onChange={(e) => setForm({ ...form, active: Number(e.target.value) })}>
                  <option value="1">Active</option>
                  <option value="0">Inactive</option>
                </Select>
              </Field>
            )}
          </div>
          <div className="rounded-xl bg-slate-50 px-3.5 py-2.5 text-[11px] leading-relaxed text-slate-500">
            <span className="font-bold text-slate-700">{ROLE_LABELS[form.role]}:</span>{" "}
            {ROLES.find((r) => r.value === form.role)?.description}
          </div>
          {error && <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">{error}</div>}
        </div>
      </Modal>
    </div>
  );
}
