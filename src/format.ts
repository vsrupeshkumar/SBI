const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});
export const rupees = (value: number) => inr.format(value);
export const compact = (value: number) =>
  value >= 10000000
    ? `₹${+(value / 10000000).toFixed(2)} Cr`
    : value >= 100000
      ? `₹${+(value / 100000).toFixed(1)} lakh`
      : rupees(value);
