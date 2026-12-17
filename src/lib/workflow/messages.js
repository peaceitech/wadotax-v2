/*
 * WhatsApp allows free text for 24 hours after the customer's last message.
 * After that only an approved template may be sent. The provider enforces it;
 * these sample texts are not approved by anyone.
 */
const WINDOW = 24 * 60 * 60 * 1000;

export const messageTemplates = [
  {
    key: "documents_outstanding",
    label: "Documents outstanding",
    body: "We are still waiting for a document you were asked for. Please use your secure link, or contact our office.",
  },
  {
    key: "please_reply",
    label: "Please contact us",
    body: "We have an update about your file. Please reply here or call our office.",
  },
];

// `lastInboundAt` is the customer's last WhatsApp message, or null.
export const needsTemplate = (lastInboundAt, now = Date.now()) =>
  !lastInboundAt || now - Date.parse(lastInboundAt) > WINDOW;
