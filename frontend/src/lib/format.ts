export function formatINR(paise: number, showDecimals = false): string {
  const rupees = paise / 100;
  const isNegative = rupees < 0;
  const absVal = Math.abs(rupees);
  const formatted = new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  }).format(absVal);
  return `${isNegative ? "-" : ""}₹${formatted}`;
}

export function formatDateIST(isoDateOrTimestamp: string): string {
  const date = new Date(isoDateOrTimestamp);
  if (Number.isNaN(date.getTime())) return isoDateOrTimestamp;
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
}
