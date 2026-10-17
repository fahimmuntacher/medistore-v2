// Dates are shown in Dhaka time regardless of where the page renders.

const date = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "Asia/Dhaka" });
const dateTime = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

export const formatDate = (value: string | Date) => date.format(new Date(value));
export const formatDateTime = (value: string | Date) => dateTime.format(new Date(value));

/** "House 12, Road 5, Dhanmondi, Dhaka 1205" */
export function formatAddress(address: {
  line1: string;
  line2: string | null;
  area: string;
  city: string;
  postalCode: string | null;
}) {
  return [
    address.line1,
    address.line2,
    address.area,
    [address.city, address.postalCode].filter(Boolean).join(" "),
  ]
    .filter(Boolean)
    .join(", ");
}
