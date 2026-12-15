"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/AuthContext";
import { listUsers, createUser, dismissUser } from "@/lib/api/users";
import { ROLE_LABELS, ROLES } from "@/lib/constants";
import Modal from "@/components/Modal";
import UserForm from "@/components/forms/UserForm";
import Icon from "@/components/Icons";
import { ListSkeleton } from "@/components/StateViews";
import { useToast } from "@/components/Toast";
import { Alert, Avatar, Button, Card, Chip, PageHeader } from "@/components/ui";

export default function UsersPage() {
  const { hasFullAccess, user } = useAuth();
  const router = useRouter();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [userToDismiss, setUserToDismiss] = useState(null);
  const [dismissing, setDismissing] = useState(false);
  const [dismissError, setDismissError] = useState("");
  const toast = useToast();

  useEffect(() => {
    if (!hasFullAccess) router.replace("/dashboard");
  }, [hasFullAccess, router]);

  async function load() {
    setLoading(true);
    setError("");
    try {
      setUsers(await listUsers());
    } catch (err) {
      setError(err.message || "Failed to load users");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    // Team data is fetched asynchronously after access has been confirmed.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (hasFullAccess) load();
  }, [hasFullAccess]);

  async function handleCreate(payload) {
    await createUser(payload);
    setShowForm(false);
    toast.show("Team member added");
    load();
  }

  function canDismiss(target) {
    if (!user || target.id === user.id || target.role === ROLES.SUPER_ADMIN) return false;
    if (user.role === ROLES.SUPER_ADMIN) return [ROLES.ADMIN, ROLES.SALES].includes(target.role);
    return user.role === ROLES.ADMIN && target.role === ROLES.SALES;
  }

  function openDismissConfirmation(target) {
    setSuccess("");
    setDismissError("");
    setUserToDismiss(target);
  }

  async function confirmDismiss() {
    if (!userToDismiss || !canDismiss(userToDismiss)) return;
    setDismissing(true);
    setDismissError("");
    try {
      const result = await dismissUser(userToDismiss.id);
      const response = result?.data ?? result ?? {};
      const unassignedCount = Number(response.unassignedLeadsCount ?? response.unassignedLeads ?? response.unassignedLeadCount ?? response.unassignedCount ?? response.leadsUnassigned ?? 0);
      setUserToDismiss(null);
      setSuccess(`User dismissed successfully. ${unassignedCount} leads were unassigned.`);
      await load();
      window.dispatchEvent(new Event("lms:data-invalidated"));
      router.refresh();
    } catch (err) {
      setDismissError(err.message || "Could not dismiss this user");
    } finally {
      setDismissing(false);
    }
  }

  if (!hasFullAccess) return null;

  const ROLE_TONES = { SUPER_ADMIN: "border-violet-200 bg-violet-50 text-violet-700", ADMIN: "border-blue-200 bg-blue-50 text-blue-700", SALES: "border-emerald-200 bg-emerald-50 text-emerald-700" };
  const roleChip = (u) => <Chip className={ROLE_TONES[u.role] ?? ""}>{ROLE_LABELS[u.role] ?? u.role}</Chip>;

  return (
    <div className="space-y-5">
      <PageHeader title="Team members" description="Manage access, roles and lead assignments across your team." actions={<Button variant="primary" icon="plus" onClick={() => setShowForm(true)}>Add member</Button>}/>

      <div className="grid grid-cols-3 gap-3 md:gap-4">{[["Team size",users.length,"users","bg-blue-50 text-blue-600"],["Administrators",users.filter(u=>u.role !== "SALES").length,"shield","bg-violet-50 text-violet-600"],["Sales members",users.filter(u=>u.role === "SALES").length,"leads","bg-emerald-50 text-emerald-600"]].map(([label,value,icon,tone])=><Card as="div" key={label} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center"><div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tone}`}><Icon name={icon} size={18}/></div><div><p className="text-xl font-semibold text-slate-900">{loading ? "–" : value}</p><p className="text-xs text-slate-500">{label}</p></div></Card>)}</div>

      {error && <Alert>{error}</Alert>}
      {success && <Alert tone="success">{success}</Alert>}

      {loading ? (
        <ListSkeleton label="Loading users…" />
      ) : (
        <>
          <ul className="space-y-3 md:hidden">
            {users.map((u) => (
              <li key={u.id}><Card as="div" className="flex items-center gap-3 p-4"><Avatar name={u.name ?? u.email}/><div className="min-w-0 flex-1"><p className="truncate font-semibold text-slate-900">{u.name}</p><p className="truncate text-sm text-slate-500">{u.email}</p><div className="mt-1.5">{roleChip(u)}</div></div>{canDismiss(u) && <Button size="sm" variant="danger-soft" onClick={() => openDismissConfirmation(u)}>Dismiss</Button>}</Card></li>
            ))}
          </ul>
          <Card className="hidden overflow-hidden md:block">
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500">
                  <tr>
                    <th scope="col" className="px-5 py-3">Name</th>
                    <th scope="col" className="px-5 py-3">Email</th>
                    <th scope="col" className="px-5 py-3">Role</th>
                    <th scope="col" className="px-5 py-3 text-right"><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.map((u) => (
                    <tr key={u.id} className="transition-colors hover:bg-slate-50/80">
                      <td className="px-5 py-3.5"><div className="flex items-center gap-3"><Avatar name={u.name ?? u.email} size="sm"/><span className="font-medium text-slate-800">{u.name}{user?.id === u.id && <span className="ml-2 text-xs font-normal text-slate-400">(you)</span>}</span></div></td>
                      <td className="px-5 py-3.5 text-slate-600">{u.email}</td>
                      <td className="px-5 py-3.5">{roleChip(u)}</td>
                      <td className="px-5 py-3.5 text-right">{canDismiss(u) && <Button size="sm" variant="ghost" className="text-red-600 hover:bg-red-50 hover:text-red-700" onClick={() => openDismissConfirmation(u)}>Dismiss</Button>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}

      {showForm && (
        <Modal title="New user" description="They'll be able to sign in with the email and password you set." onClose={() => setShowForm(false)}>
          <UserForm allowedRoles={user?.role === ROLES.SUPER_ADMIN ? Object.values(ROLES) : [ROLES.SALES]} onSubmit={handleCreate} onCancel={() => setShowForm(false)} />
        </Modal>
      )}
      {userToDismiss && (
        <Modal title="Dismiss user" description="This action cannot be undone." onClose={() => { if (!dismissing) setUserToDismiss(null); }}>
          <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3"><Avatar name={userToDismiss.name ?? userToDismiss.email}/><div className="min-w-0"><p className="truncate text-sm font-semibold text-slate-900">{userToDismiss.name}</p><p className="truncate text-sm text-slate-500">{userToDismiss.email}</p></div></div>
          <p className="mt-4 text-sm leading-6 text-slate-700">Their access will be revoked immediately and their assigned leads will become unassigned.</p>
          {dismissError && <Alert className="mt-4">{dismissError}</Alert>}
          <div className="mt-6 flex justify-end gap-2"><Button variant="secondary" disabled={dismissing} onClick={() => setUserToDismiss(null)}>Cancel</Button><Button variant="danger" disabled={dismissing} onClick={confirmDismiss}>{dismissing ? "Dismissing…" : "Dismiss user"}</Button></div>
        </Modal>
      )}
    </div>
  );
}
