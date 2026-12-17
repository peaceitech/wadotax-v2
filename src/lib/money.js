// Money is kept in whole cents everywhere. Dollars exist only as text.
const currency = new Intl.NumberFormat("en-CA", {
  style: "currency",
  currency: "CAD",
});
export const formatMoney = (cents) => currency.format(cents / 100);

// For a text field: 12000 becomes "120.00".
export const toAmountText = (cents) =>
  `${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, "0")}`;

/*
 * The cents in a typed amount such as "1,250.5" or "$40", or null when it is
 * not a plain amount. Read digit by digit, because 1.15 * 100 is not 115.
 */
export function parseMoney(text) {
  const plain = text.trim().replace(/^\$\s*/, "");
  const match = /^(\d{1,3}(?:,\d{3})+|\d{1,9})(?:\.(\d{1,2}))?$/.exec(plain);
  if (!match) return null;
  const [, dollars, cents = ""] = match;
  return (
    Number(dollars.replaceAll(",", "")) * 100 + Number(cents.padEnd(2, "0"))
  );
}
