// Public contact details, matching the WadoTax website.
export const contact = {
  phone: "+1 (437) 747-7271",
  phoneHref: "tel:+14377477271",
  email: "wado@wadotax.ca",
  emailHref: "mailto:wado@wadotax.ca",
  mapHref:
    "https://www.google.com/maps/search/?api=1&query=2017+Danforth+Ave+Suite+300+Toronto+Ontario",
};

// Opens a draft. The customer decides whether to send it.
export const whatsAppHref = (message) =>
  `https://wa.me/14377477271?text=${encodeURIComponent(message)}`;

/*
 * Integration points for Developer 1. See "Welcome page" in
 * docs/API-CONTRACT.md. While a value is null, the page shows its interim
 * behaviour. Use fixed, trusted addresses only, never values from the URL.
 */
export const integrations = {
  // Sign-in address for registered customers. Null: a notice with contact links.
  signInHref: null,
  // Approved online booking page. Null: the option is hidden.
  bookingHref: null,
};
