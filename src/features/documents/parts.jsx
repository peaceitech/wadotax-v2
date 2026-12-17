import {
  Check,
  Clock3,
  CloudUpload,
  FileArchive,
  FileImage,
  FileQuestion,
  FileSearch,
  FileSpreadsheet,
  FileText,
  Link2,
  Mail,
  MessageCircle,
  MessageSquareText,
  Printer,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatMoment } from "@/lib/dates";
import {
  contactChannelLabels,
  documentSourceLabels,
  documentStatusLabels,
  getWorkLabel,
} from "@/lib/labels";
import styles from "./documents.module.css";

// Small pieces that every document screen shares.

const marks = {
  needs_review: Clock3,
  unmatched: FileQuestion,
  missing: FileSearch,
  verified: Check,
};
export function FolderArt({ tone }) {
  const Mark = marks[tone];
  return (
    <span aria-hidden="true" className={styles.art} data-tone={tone}>
      <i />
      <i />
      <i />
      <em>
        <Mark />
      </em>
    </span>
  );
}

const kinds = {
  pdf: FileText,
  jpg: FileImage,
  xlsx: FileSpreadsheet,
  zip: FileArchive,
};
export function FileIcon({ fileName }) {
  const kind = fileName.split(".").pop();
  const Icon = kinds[kind] ?? Printer;
  return (
    <span aria-hidden="true" className={styles.file} data-kind={kind}>
      <Icon />
    </span>
  );
}

export const sourceIcons = {
  whatsapp: MessageCircle,
  email: Mail,
  paper: Printer,
  portal: CloudUpload,
  guest: Link2,
  sms: MessageSquareText,
};
export function Source({ source }) {
  const Icon = sourceIcons[source];
  return (
    <span className="inline-flex items-center gap-2 text-[13px]">
      <Icon aria-hidden="true" className="size-4 text-info" />
      {documentSourceLabels[source] ?? contactChannelLabels[source]}
    </span>
  );
}

const variants = {
  to_review: "info",
  unmatched: "review",
  awaiting_scan: "warning",
  on_hold: "destructive",
  verified: "success",
  rejected: "destructive",
};
export const FileStatus = ({ status }) => (
  <Badge variant={variants[status]}>{documentStatusLabels[status]}</Badge>
);

// "248 KB", "1.2 MB" or "2 pages".
export function describeSize({ sizeKb, pages }) {
  if (!sizeKb) return `${pages} ${pages === 1 ? "page" : "pages"}`;
  return sizeKb < 1000 ? `${sizeKb} KB` : `${(sizeKb / 1000).toFixed(1)} MB`;
}

// "Personal T1 · 2025 · E-3202"
export const describeCase = (item) =>
  `${getWorkLabel(item)} · ${item.reference}`;

const clock = new Intl.DateTimeFormat("en-CA", {
  hour: "numeric",
  minute: "2-digit",
  timeZone: "America/Toronto",
});
// The time for today, and the date for anything older.
export function formatReceived(timestamp) {
  const day = formatMoment(timestamp);
  return day === "Today" ? clock.format(new Date(timestamp)) : day;
}

// What opening a document is for.
export const fileActions = {
  to_review: "Review",
  unmatched: "Match",
  awaiting_scan: "Scan",
  on_hold: "Inspect",
  verified: "View",
  rejected: "View",
};
