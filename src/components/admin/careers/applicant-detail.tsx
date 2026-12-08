"use client";

import { Download, FileText, Loader2, Mail, Phone, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { adminFetch, errorMessage } from "@/components/admin/api";
import { useCan, useConfirm, useToast } from "@/components/admin/providers";
import { Card, CardBody, CardHeader } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { Field, FormMessage, Select, Textarea } from "@/components/ui/field";
import { formatDiliDateTime } from "@/lib/format";
import { ApplicantStatusBadge } from "./applicant-status-badge";
import { APPLICATION_STATUSES, STATUS_LABELS, filenameFromDisposition, isApplicationStatus, isNotifiable, localeName, type ApplicationStatus } from "./pipeline";

export interface ApplicantDetailData {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  status: ApplicationStatus;
  locale: string;
  coverLetter: string | null;
  hrNotes: string | null;
  /** ISO instants. */
  createdAt: string;
  consentGivenAt: string;
  vacancy: { id: string; title: string; departmentName: string; mandarinRequired: boolean } | null;
  preferredDepartment: string | null;
  resume: { name: string; mimeType: string; sizeBytes: number };
  reviewedBy: string | null;
}

const NOTES_MAX = 5000;

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

async function responseMessage(res: Response): Promise<string> {
  try {
    const data: unknown = await res.json();
    const message = (data as { error?: { message?: unknown } } | null)?.error?.message;
    if (typeof message === "string") return message;
  } catch {
    /* not JSON */
  }
  return `Download failed (${res.status})`;
}

export function ApplicantDetail({ data }: { data: ApplicantDetailData }) {
  const router = useRouter();
  const toast = useToast();
  const confirm = useConfirm();
  const can = useCan();
  const canUpdate = can("application:update");
  const canDownload = can("application:download");

  const [status, setStatus] = useState<ApplicationStatus>(data.status);
  const [notify, setNotify] = useState(false);
  const [notes, setNotes] = useState(data.hrNotes ?? "");
  const [savingStatus, setSavingStatus] = useState(false);
  const [savingNotes, setSavingNotes] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [notesError, setNotesError] = useState<string | null>(null);

  const statusChanged = status !== data.status;
  const canNotify = statusChanged && isNotifiable(status);
  const notesChanged = notes.trim() !== (data.hrNotes ?? "").trim();
  const roleName = data.vacancy?.title ?? "Timor Plaza";

  async function saveStatus() {
    if (!statusChanged || savingStatus) return;
    const sendEmail = canNotify && notify;
    if (sendEmail) {
      const ok = await confirm({
        title: `Email ${data.fullName}?`,
        description: (
          <>
            This moves the application to <strong>{STATUS_LABELS[status]}</strong> and immediately emails {data.email} about it, in {localeName(data.locale)}, for the role &ldquo;{roleName}&rdquo;. An email cannot be recalled.
          </>
        ),
        confirmLabel: "Move and send email",
      });
      if (!ok) return;
    }
    setSavingStatus(true);
    setStatusError(null);
    try {
      await adminFetch(`/api/admin/applications/${data.id}`, { method: "PATCH", body: { status, ...(sendEmail ? { notifyApplicant: true } : {}) } });
      toast.success(sendEmail ? `Moved to ${STATUS_LABELS[status]}. The applicant is being emailed.` : `Moved to ${STATUS_LABELS[status]}`);
      setNotify(false);
      router.refresh();
    } catch (error) {
      setStatusError(errorMessage(error));
      toast.error(errorMessage(error));
    } finally {
      setSavingStatus(false);
    }
  }

  async function saveNotes() {
    if (!notesChanged || savingNotes) return;
    setSavingNotes(true);
    setNotesError(null);
    try {
      await adminFetch(`/api/admin/applications/${data.id}`, { method: "PATCH", body: { hrNotes: notes } });
      toast.success("HR notes saved");
      router.refresh();
    } catch (error) {
      setNotesError(errorMessage(error));
      toast.error(errorMessage(error));
    } finally {
      setSavingNotes(false);
    }
  }

  /** Goes only through the authenticated endpoint (which writes the audit entry); the file is never linked directly. */
  async function downloadCv() {
    if (downloading) return;
    setDownloading(true);
    try {
      const res = await fetch(`/api/admin/applications/${data.id}/resume`, { credentials: "same-origin" });
      if (!res.ok) throw new Error(await responseMessage(res));
      const blob = await res.blob();
      const name = filenameFromDisposition(res.headers.get("Content-Disposition")) ?? data.resume.name;
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = name;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
      toast.success("CV downloaded. The download was recorded in the audit log.");
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="grid gap-6">
        <Card>
          <CardHeader title="Application" />
          <CardBody>
            <dl className="grid gap-5 sm:grid-cols-2">
              <div>
                <dt className="text-xs font-semibold tracking-wide text-muted uppercase">Applied for</dt>
                <dd className="mt-1 font-semibold">
                  {data.vacancy ? (
                    <Link href={`/admin/careers/${data.vacancy.id}`} className="text-ocean-ink hover:underline">
                      {data.vacancy.title}
                    </Link>
                  ) : (
                    "Talent Pool"
                  )}
                </dd>
                <dd className="mt-0.5 text-sm text-muted">
                  {data.vacancy ? data.vacancy.departmentName : data.preferredDepartment ? `Preferred department: ${data.preferredDepartment}` : "No preferred department"}
                  {data.vacancy?.mandarinRequired ? " · Mandarin required" : ""}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold tracking-wide text-muted uppercase">Applied on (Dili time)</dt>
                <dd className="mt-1 font-semibold tabular-nums">{formatDiliDateTime(data.createdAt)}</dd>
                <dd className="mt-0.5 text-sm text-muted">Consent given {formatDiliDateTime(data.consentGivenAt)}</dd>
              </div>
            </dl>

            <h3 className="mt-6 text-xs font-semibold tracking-wide text-muted uppercase">Cover letter</h3>
            {data.coverLetter ? <p className="mt-2 text-sm leading-relaxed whitespace-pre-wrap">{data.coverLetter}</p> : <p className="mt-2 text-sm text-muted">No cover letter was provided.</p>}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Internal HR notes" description="Staff only. Never shown to or emailed to the applicant." />
          <CardBody>
            {canUpdate ? (
              <>
                <Field id="hr-notes" label="Notes" hint={`${notes.length} / ${NOTES_MAX}`} error={notesError}>
                  <Textarea id="hr-notes" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={NOTES_MAX} rows={6} placeholder="Interview feedback, salary expectations, references…" aria-invalid={!!notesError} />
                </Field>
                <div className="mt-3 flex justify-end">
                  <Button type="button" size="sm" onClick={saveNotes} disabled={!notesChanged || savingNotes}>
                    {savingNotes ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
                    {savingNotes ? "Saving…" : "Save notes"}
                  </Button>
                </div>
              </>
            ) : data.hrNotes ? (
              <p className="text-sm whitespace-pre-wrap">{data.hrNotes}</p>
            ) : (
              <p className="text-sm text-muted">No notes yet.</p>
            )}
          </CardBody>
        </Card>
      </div>

      <div className="grid gap-6">
        <Card>
          <CardHeader title="Status" actions={<ApplicantStatusBadge status={data.status} />} />
          <CardBody>
            {canUpdate ? (
              <div className="grid gap-4">
                {statusError ? <FormMessage kind="error">{statusError}</FormMessage> : null}
                <Field id="app-status" label="Move to">
                  <Select
                    id="app-status"
                    value={status}
                    onChange={(e) => {
                      if (isApplicationStatus(e.target.value)) {
                        setStatus(e.target.value);
                        setNotify(false);
                      }
                    }}
                  >
                    {APPLICATION_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {STATUS_LABELS[s]}
                      </option>
                    ))}
                  </Select>
                </Field>

                {canNotify ? (
                  <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-line bg-background p-3">
                    <input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} className="mt-1 size-4 accent-[var(--color-ocean)]" />
                    <span className="text-sm">
                      <span className="block font-medium">Notify applicant by email</span>
                      <span className="block text-muted">
                        Sends a {STATUS_LABELS[status].toLowerCase()} update to {data.email} in {localeName(data.locale)}. You will be asked to confirm.
                      </span>
                    </span>
                  </label>
                ) : statusChanged ? (
                  <p className="text-xs text-muted">The applicant is only emailed for Interview, Offered and Rejected.</p>
                ) : null}

                <Button type="button" size="sm" onClick={saveStatus} disabled={!statusChanged || savingStatus}>
                  {savingStatus ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
                  {savingStatus ? "Updating…" : canNotify && notify ? "Update and send email" : "Update status"}
                </Button>
              </div>
            ) : (
              <p className="text-sm text-muted">Your role can view this application but not change its status.</p>
            )}
            {data.reviewedBy ? <p className="mt-4 text-xs text-muted">Last updated by {data.reviewedBy}.</p> : null}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Contact" />
          <CardBody>
            <ul className="grid gap-3 text-sm">
              <li className="flex items-center gap-2">
                <Mail className="size-4 shrink-0 text-muted" aria-hidden />
                <a href={`mailto:${data.email}`} className="min-w-0 break-all font-medium text-ocean-ink hover:underline">
                  {data.email}
                </a>
              </li>
              <li className="flex items-center gap-2">
                <Phone className="size-4 shrink-0 text-muted" aria-hidden />
                {data.phone ? (
                  <a href={`tel:${data.phone.replace(/[^\d+]/g, "")}`} className="font-medium text-ocean-ink hover:underline">
                    {data.phone}
                  </a>
                ) : (
                  <span className="text-muted">No phone number</span>
                )}
              </li>
            </ul>
            <p className="mt-4 text-xs text-muted">Site language: {localeName(data.locale)}</p>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="CV / résumé" />
          <CardBody>
            <div className="flex items-start gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-line/60 text-muted">
                <FileText className="size-5" aria-hidden />
              </span>
              <div className="min-w-0 text-sm">
                <p className="truncate font-semibold">{data.resume.name}</p>
                <p className="text-xs text-muted">
                  {data.resume.mimeType} · {formatBytes(data.resume.sizeBytes)}
                </p>
              </div>
            </div>
            {canDownload ? (
              <>
                <Button type="button" size="sm" className="mt-4 w-full" onClick={downloadCv} disabled={downloading}>
                  {downloading ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Download className="size-4" aria-hidden />}
                  {downloading ? "Preparing…" : "Download CV"}
                </Button>
                <p className="mt-3 flex items-start gap-2 text-xs text-muted">
                  <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
                  Every CV download is recorded in the audit log with your name, the time (Dili) and your IP address.
                </p>
              </>
            ) : (
              <p className="mt-4 text-xs text-muted">Only HR Recruiters and Super Admins can download CVs.</p>
            )}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
