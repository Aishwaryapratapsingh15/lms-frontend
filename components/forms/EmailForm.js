"use client";

import { useRef, useState } from "react";
import RichTextEditor from "./RichTextEditor";
import Icon from "@/components/Icons";
import { Alert, buttonClass, inputClass } from "@/components/ui";

const FIELD_CLASS = inputClass;

const parseEmails = (value) =>
  value
    .split(",")
    .map((email) => email.trim())
    .filter(Boolean);

const MAX_ATTACHMENTS = 5;
const MAX_ATTACHMENT_SIZE = 10 * 1024 * 1024;
const ALLOWED_EXTENSIONS = ["pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx", "png", "jpg", "jpeg", "gif", "webp"];
const ACCEPT_ATTR = ALLOWED_EXTENSIONS.map((ext) => `.${ext}`).join(",");

const formatSize = (bytes) =>
  bytes < 1024 * 1024 ? `${Math.ceil(bytes / 1024)} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;

const extensionOf = (filename) => filename.split(".").pop()?.toLowerCase() ?? "";

export default function EmailForm({ defaultToEmail, onSubmit }) {
  const [toEmail, setToEmail] = useState(defaultToEmail || "");
  const [ccEmails, setCcEmails] = useState("");
  const [bccEmails, setBccEmails] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [attachments, setAttachments] = useState([]);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [copiesOpen, setCopiesOpen] = useState(false);
  const editorRef = useRef(null);

  function handleAttachmentChange(e) {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (!files.length) return;
    setError("");
    setAttachments((current) => {
      const merged = [...current, ...files];
      if (merged.length > MAX_ATTACHMENTS) {
        setError(`You can attach up to ${MAX_ATTACHMENTS} files`);
        return current;
      }
      const unsupported = files.find((file) => !ALLOWED_EXTENSIONS.includes(extensionOf(file.name)));
      if (unsupported) {
        setError(`"${unsupported.name}" is not a supported file type (PDF, Word, Excel, PowerPoint, PNG, JPG, GIF, WEBP only)`);
        return current;
      }
      const tooLarge = files.find((file) => file.size > MAX_ATTACHMENT_SIZE);
      if (tooLarge) {
        setError(`"${tooLarge.name}" exceeds the 10 MB attachment limit`);
        return current;
      }
      return merged;
    });
  }

  function removeAttachment(index) {
    setAttachments((current) => current.filter((_, i) => i !== index));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    if (editorRef.current?.isEmpty()) {
      setError("Message is required");
      return;
    }
    setSubmitting(true);
    try {
      await onSubmit({
        toEmail,
        ccEmails: parseEmails(ccEmails),
        bccEmails: parseEmails(bccEmails),
        subject,
        body,
        attachments,
      });
      setSubject("");
      setBody("");
      editorRef.current?.clear();
      setCcEmails("");
      setBccEmails("");
      setAttachments([]);
    } catch (err) {
      setError(err.message || "Failed to send email");
    } finally {
      setSubmitting(false);
    }
  }

  const showCopies = copiesOpen || ccEmails || bccEmails;

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <label htmlFor="ef-to" className="text-sm font-medium text-slate-700">To<span className="ml-0.5 text-red-600">*</span></label>
          {!showCopies && <button type="button" onClick={() => setCopiesOpen(true)} className="text-xs font-medium text-blue-600 hover:text-blue-700">Add CC / BCC</button>}
        </div>
        <input
          id="ef-to"
          required
          type="email"
          className={FIELD_CLASS}
          value={toEmail}
          onChange={(e) => setToEmail(e.target.value)}
        />
      </div>
      {showCopies && <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="ef-cc" className="mb-1.5 block text-sm font-medium text-slate-700">CC</label>
          <input
            id="ef-cc"
            type="text"
            placeholder="Comma-separated emails"
            className={FIELD_CLASS}
            value={ccEmails}
            onChange={(e) => setCcEmails(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="ef-bcc" className="mb-1.5 block text-sm font-medium text-slate-700">BCC</label>
          <input
            id="ef-bcc"
            type="text"
            placeholder="Comma-separated emails"
            className={FIELD_CLASS}
            value={bccEmails}
            onChange={(e) => setBccEmails(e.target.value)}
          />
        </div>
      </div>}
      <div>
        <label htmlFor="ef-subject" className="mb-1.5 block text-sm font-medium text-slate-700">Subject<span className="ml-0.5 text-red-600">*</span></label>
        <input
          id="ef-subject"
          required
          className={FIELD_CLASS}
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
        />
      </div>
      <div>
        <p className="mb-1.5 block text-sm font-medium text-slate-700">Message<span className="ml-0.5 text-red-600">*</span></p>
        <RichTextEditor ref={editorRef} onChange={setBody} />
      </div>
      <div>
        <p className="mb-1.5 block text-sm font-medium text-slate-700">Attachments <span className="font-normal text-slate-400">({attachments.length}/{MAX_ATTACHMENTS})</span></p>
        {attachments.length > 0 && (
          <ul className="mb-2 space-y-1.5">
            {attachments.map((file, index) => (
              <li
                key={`${file.name}-${index}`}
                className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700"
              >
                <Icon name="paperclip" size={14} className="shrink-0 text-slate-400" />
                <span className="min-w-0 flex-1 truncate">{file.name}</span>
                <span className="shrink-0 text-xs text-slate-400">{formatSize(file.size)}</span>
                <button
                  type="button"
                  onClick={() => removeAttachment(index)}
                  aria-label={`Remove ${file.name}`}
                  className="shrink-0 rounded-md p-1 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                >
                  <Icon name="close" size={14} />
                </button>
              </li>
            ))}
          </ul>
        )}
        {attachments.length < MAX_ATTACHMENTS && (
          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 bg-white px-4 py-3 text-sm text-slate-600 transition hover:border-blue-300 hover:bg-blue-50/40 focus-within:border-blue-400 focus-within:ring-3 focus-within:ring-blue-100">
            <Icon name="paperclip" size={16} className="text-slate-400" />
            <span><span className="font-medium text-blue-700">Choose files</span> to attach</span>
            <input
              type="file"
              multiple
              accept={ACCEPT_ATTR}
              onChange={handleAttachmentChange}
              className="sr-only"
            />
          </label>
        )}
        <p className="mt-1.5 text-xs text-slate-500">Up to {MAX_ATTACHMENTS} files, 10 MB each. PDF, Word, Excel, PowerPoint, PNG, JPG, GIF, WEBP only.</p>
      </div>

      {error && <Alert>{error}</Alert>}

      <button
        type="submit"
        disabled={submitting}
        className={buttonClass({ variant: "primary" })}
      >
        <Icon name="send" size={16} />
        {submitting ? "Sending…" : "Send email"}
      </button>
    </form>
  );
}
