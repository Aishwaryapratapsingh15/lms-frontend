"use client";

import { useEffect, useMemo, useState } from "react";
import Icon from "@/components/Icons";
import { useAuth } from "@/lib/AuthContext";
import { listFormSubmissions } from "@/lib/api/formSubmissions";
import { ListSkeleton, EmptyState } from "@/components/StateViews";
import { Alert, Avatar, Card, Chip, PageHeader, buttonClass, inputSmClass } from "@/components/ui";
import { TimeAgo } from "@/components/Interactive";


export default function FormSubmissionsPage() {
  const { hasFullAccess } = useAuth();
  const [submissions, setSubmissions] = useState([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!hasFullAccess) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLoading(false);
      return;
    }

    let active = true;
    listFormSubmissions()
      .then((data) => {
        if (active) setSubmissions(data);
      })
      .catch((err) => {
        if (active) setError(err.message || "Failed to load general enquiries");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [hasFullAccess]);

  const visibleSubmissions = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return submissions;
    return submissions.filter((submission) =>
      [submission.name, submission.email, submission.contact, submission.service, submission.message]
        .filter(Boolean)
        .some((value) => value.toLowerCase().includes(normalized)),
    );
  }, [query, submissions]);

  if (!hasFullAccess) {
    return <EmptyState icon="shield" title="Admins only" hint="This page is available to Admin and Super Admin users only." />;
  }

  return (
    <div className="space-y-5">
      <PageHeader title="General enquiries" description="Messages submitted through the OTP-verified general contact form." />

      <Card className="p-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-sm">
            <Icon name="search" size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <label htmlFor="enquiry-search" className="sr-only">Search enquiries</label>
            <input
              id="enquiry-search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search name, email, service or message…"
              className={`${inputSmClass} pl-9`}
            />
          </div>
          <span className="px-1 text-sm text-slate-500"><b className="font-semibold text-slate-800">{visibleSubmissions.length}</b> {visibleSubmissions.length === 1 ? "enquiry" : "enquiries"}</span>
        </div>
      </Card>

      {error && <Alert>{error}</Alert>}

      {loading ? (
        <ListSkeleton label="Loading general enquiries…" />
      ) : visibleSubmissions.length === 0 ? (
        <EmptyState icon="inbox" title="No general enquiries found" hint="Enquiries submitted through the website form will appear here." />
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {visibleSubmissions.map((submission) => (
            <li key={submission.id}>
              <Card as="article" className="flex h-full flex-col p-4 md:p-5">
                <div className="flex items-start gap-3">
                  <Avatar name={submission.name || "Website visitor"} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                      <p className="truncate font-semibold text-slate-900">{submission.name || "Website visitor"}</p>
                      <TimeAgo value={submission.createdAt} className="shrink-0 text-xs text-slate-400"/>
                    </div>
                    {submission.service ? <Chip className="mt-1 border-blue-200 bg-blue-50 text-blue-700">{submission.service}</Chip> : <span className="mt-1 block text-xs text-slate-400">No product / service selected</span>}
                  </div>
                </div>
                <p className="mt-3 flex-1 whitespace-pre-wrap break-words rounded-xl bg-slate-50 px-3.5 py-3 text-sm leading-6 text-slate-700">{submission.message || "—"}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {submission.email && <a className={buttonClass({ variant: "secondary", size: "sm" })} href={`mailto:${submission.email}`}><Icon name="mail" size={14} />{submission.email}</a>}
                  {submission.contact && <a className={buttonClass({ variant: "secondary", size: "sm" })} href={`tel:${submission.contact}`}><Icon name="phone" size={14} />{submission.contact}</a>}
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
