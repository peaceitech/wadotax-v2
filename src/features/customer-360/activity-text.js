import {
  BadgeCheck,
  BriefcaseBusiness,
  CalendarCheck,
  CalendarClock,
  CalendarPlus,
  CalendarX,
  ClipboardCheck,
  ClipboardList,
  Download,
  FolderUp,
  Link2,
  Link2Off,
  Mail,
  MessageCircle,
  MessageCircleQuestion,
  MessageSquareText,
  Paperclip,
  PenLine,
  Phone,
  ReceiptText,
  RotateCcw,
  Send,
  ShieldCheck,
  StickyNote,
  Wallet,
} from "lucide-react";
import {
  accessModeLabels,
  callbackTopicLabels,
  contactChannelLabels,
  getWorkLabel,
} from "@/lib/labels";

const message = ({ kind, direction, subject }) =>
  [
    contactChannelLabels[kind],
    direction === "inbound" ? "Incoming" : "Outgoing",
    subject,
  ]
    .filter(Boolean)
    .join(" · ");

const kinds = {
  note: [StickyNote, () => "Internal note"],
  phone: [Phone, message],
  email: [Mail, message],
  whatsapp: [MessageCircle, message],
  sms: [MessageSquareText, message],
  file_request: [FolderUp, ({ subject }) => `Requested: ${subject}`],
  document_received: [Paperclip, ({ subject }) => `${subject} received`],
  document_scanned: [Paperclip, ({ subject }) => `${subject} scanned`],
  document_matched: [Paperclip, ({ subject }) => `${subject} linked`],
  document_unmatched: [Paperclip, ({ subject }) => `${subject} removed`],
  document_reviewed: [ShieldCheck, ({ subject }) => `${subject} reviewed`],
  document_rejected: [Paperclip, ({ subject }) => `${subject} rejected`],
  document_reopened: [
    Paperclip,
    ({ subject }) => `${subject} returned to review`,
  ],
  engagement_opened: [BriefcaseBusiness, () => "Service opened"],
  engagement_assigned: [
    BriefcaseBusiness,
    ({ subject }) =>
      subject ? `Assigned to ${subject}` : "Returned to the team",
  ],
  intake_started: [ClipboardList, () => "Intake started"],
  intake_submitted: [ClipboardCheck, () => "Intake submitted for review"],
  intake_reopened: [ClipboardList, () => "Intake reopened for a correction"],
  engagement_updated: [BriefcaseBusiness, () => "Case updated"],
  preparation_submitted: [Send, () => "Work sent to review"],
  preparation_returned: [
    RotateCcw,
    ({ subject }) => `Work returned: ${subject}`,
  ],
  preparation_approved: [BadgeCheck, () => "Work approved after review"],
  authorization_requested: [PenLine, () => "Filing authorization requested"],
  authorization_recorded: [PenLine, () => "Filing authorization recorded"],
  invoice_issued: [ReceiptText, ({ subject }) => `${subject} issued`],
  payment_recorded: [
    Wallet,
    ({ subject }) => `Payment recorded for ${subject}`,
  ],
  preferences_updated: [PenLine, () => "Preferences updated"],
  access_changed: [
    PenLine,
    ({ subject }) => `Access changed to ${accessModeLabels[subject]}`,
  ],
  follow_up_scheduled: [
    CalendarPlus,
    ({ subject }) => `Follow-up scheduled: ${subject}`,
  ],
  follow_up_completed: [
    CalendarCheck,
    ({ subject }) => `Follow-up completed: ${subject}`,
  ],
  follow_up_updated: [PenLine, ({ subject }) => `Task changed: ${subject}`],
  follow_up_reopened: [RotateCcw, ({ subject }) => `Task reopened: ${subject}`],
  appointment_booked: [
    CalendarPlus,
    ({ subject }) => `Appointment booked: ${subject}`,
  ],
  appointment_moved: [
    CalendarClock,
    ({ subject }) => `Appointment moved: ${subject}`,
  ],
  appointment_completed: [
    CalendarCheck,
    ({ subject }) => `Appointment completed: ${subject}`,
  ],
  appointment_cancelled: [
    CalendarX,
    ({ subject }) => `Appointment cancelled: ${subject}`,
  ],
  appointment_confirmed: [
    CalendarCheck,
    ({ subject }) => `Appointment confirmed: ${subject}`,
  ],
  callback_requested: [
    Phone,
    ({ subject }) =>
      `Customer asked for a call: ${callbackTopicLabels[subject]}`,
  ],
  signature_requested: [
    PenLine,
    ({ subject }) => `${subject} signature requested`,
  ],
  signature_signed: [PenLine, ({ subject }) => `${subject} signed`],
  signature_declined: [PenLine, ({ subject }) => `${subject} declined`],
  signature_help: [
    PenLine,
    ({ subject }) => `Customer asked for help with ${subject}`,
  ],
  signature_voided: [
    PenLine,
    ({ subject }) => `${subject} signature request voided`,
  ],
  copy_released: [Download, ({ subject }) => `Release approved: ${subject}`],
  copy_delivered: [Download, ({ subject }) => `Delivered: ${subject}`],
  copy_opened: [Download, ({ subject }) => `Opened by customer: ${subject}`],
  copy_withdrawn: [Download, ({ subject }) => `Withdrawn: ${subject}`],
  ticket_opened: [
    MessageCircleQuestion,
    ({ subject }) => `Request ${subject} recorded`,
  ],
  ticket_replied: [
    MessageCircleQuestion,
    ({ subject }) => `Reply recorded for ${subject}`,
  ],
  ticket_closed: [
    MessageCircleQuestion,
    ({ subject }) => `Request ${subject} closed`,
  ],
  guest_link_created: [
    Link2,
    ({ subject }) => `Guest link created: ${subject ?? "status only"}`,
  ],
  guest_link_revoked: [
    Link2Off,
    ({ subject }) => `Guest link revoked: ${subject ?? "status only"}`,
  ],
};

// Icon and words for one entry of a customer's history.
export function describeActivity(item) {
  const [icon, title] = kinds[item.kind];
  return {
    icon,
    title: title(item),
    body: item.body,
    source: [item.engagement && getWorkLabel(item.engagement), item.actorName]
      .filter(Boolean)
      .join(" · "),
  };
}
