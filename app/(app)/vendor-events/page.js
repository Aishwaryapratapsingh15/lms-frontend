"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/lib/AuthContext";
import { listVendorEvents, createVendorEvent, deleteVendorEvent } from "@/lib/api/vendor-events";
import Modal from "@/components/Modal";
import VendorEventForm from "@/components/forms/VendorEventForm";
import Icon from "@/components/Icons";
import { ListSkeleton, EmptyState } from "@/components/StateViews";
import { useToast } from "@/components/Toast";
import { Alert, Avatar, Button, Card, Chip, PageHeader } from "@/components/ui";
import { formatDate as formatDisplayDate } from "@/lib/format";

const ATTENDANCE_LABELS = { ATTENDED: "Attended", VIRTUAL_MEETING: "Virtual meeting" };

export default function VendorEventsPage() {
  const { hasFullAccess } = useAuth();
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const toast = useToast();

  async function load() {
    setLoading(true);
    setError("");
    try {
      setEvents(await listVendorEvents());
    } catch (err) {
      setError(err.message || "Failed to load vendor events");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, []);

  async function handleCreate(payload) {
    await createVendorEvent(payload);
    setShowForm(false);
    toast.show("Vendor event logged");
    load();
  }

  async function handleDelete(id) {
    await deleteVendorEvent(id);
    toast.show("Vendor event deleted");
    load();
  }

  const formatDate = (value) => formatDisplayDate(value);
  const attendanceChip = (event) => event.attendance ? <Chip className={event.attendance === "ATTENDED" ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-blue-200 bg-blue-50 text-blue-700"}>{event.attendance === "VIRTUAL_MEETING" && <Icon name="video" size={12} className="mr-1"/>}{ATTENDANCE_LABELS[event.attendance] ?? "—"}</Chip> : <span className="text-slate-400">—</span>;

  return (
    <div className="space-y-5">
      <PageHeader title="Vendor events" description="Product briefings, training and launch events the team has attended." actions={hasFullAccess && <Button variant="primary" icon="plus" onClick={() => setShowForm(true)}>Log event</Button>}/>

      {error && <Alert>{error}</Alert>}

      {loading ? (
        <ListSkeleton label="Loading vendor events…" rows={4}/>
      ) : events.length === 0 ? (
        <EmptyState icon="building" title="No vendor events logged yet" hint="Log your first vendor event to start keeping a record here."/>
      ) : (
        <>
          <ul className="space-y-3 md:hidden">
            {events.map((event) => (
              <li key={event.id}><Card as="div" className="p-4">
                <div className="flex items-start gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-500"><Icon name="building" size={18}/></span><div className="min-w-0 flex-1"><p className="font-semibold text-slate-900">{event.productName}</p><p className="mt-0.5 text-sm text-slate-500">{formatDate(event.eventDate)}{event.createdBy?.name ? ` · ${event.createdBy.name}` : ""}</p></div></div>
                <div className="mt-3 flex items-center justify-between">{attendanceChip(event)}{hasFullAccess && <Button size="sm" variant="ghost" icon="trash" className="text-red-600 hover:bg-red-50 hover:text-red-700" onClick={() => handleDelete(event.id)}>Delete</Button>}</div>
              </Card></li>
            ))}
          </ul>
          <Card className="hidden overflow-hidden md:block">
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500">
                  <tr>
                    <th scope="col" className="px-5 py-3">Product</th>
                    <th scope="col" className="px-5 py-3">Date</th>
                    <th scope="col" className="px-5 py-3">Attendance</th>
                    <th scope="col" className="px-5 py-3">Logged by</th>
                    {hasFullAccess && <th scope="col" className="px-5 py-3 text-right"><span className="sr-only">Actions</span></th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {events.map((event) => (
                    <tr key={event.id} className="transition-colors hover:bg-slate-50/80">
                      <td className="px-5 py-3.5"><span className="flex items-center gap-3"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500"><Icon name="building" size={15}/></span><span className="font-medium text-slate-800">{event.productName}</span></span></td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-slate-600">{formatDate(event.eventDate)}</td>
                      <td className="px-5 py-3.5">{attendanceChip(event)}</td>
                      <td className="px-5 py-3.5 text-slate-600">{event.createdBy?.name ? <span className="flex items-center gap-2"><Avatar name={event.createdBy.name} size="sm" className="!h-7 !w-7 !text-[11px]"/>{event.createdBy.name}</span> : "—"}</td>
                      {hasFullAccess && <td className="px-5 py-3.5 text-right"><Button size="sm" variant="ghost" icon="trash" className="text-red-600 hover:bg-red-50 hover:text-red-700" onClick={() => handleDelete(event.id)}>Delete</Button></td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}

      {showForm && (
        <Modal title="Log vendor event" description="Record a product briefing, training or launch event." onClose={() => setShowForm(false)}>
          <VendorEventForm onSubmit={handleCreate} onCancel={() => setShowForm(false)} />
        </Modal>
      )}
    </div>
  );
}
