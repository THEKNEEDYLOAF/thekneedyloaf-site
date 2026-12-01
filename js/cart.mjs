export const PLACEHOLDER_URL =
  "https://thekneedyloaf.example/placeholder-replace-with-live-site-url";

export function formatMoney(cents) {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(Math.round(cents));
  const dollars = Math.floor(abs / 100);
  const rem = abs % 100;
  if (rem === 0) return `${sign}$${dollars}`;
  return `${sign}$${dollars}.${String(rem).padStart(2, "0")}`;
}

export function visibleItems(menu) {
  return (menu.items || []).filter(
    (item) =>
      item &&
      !item.hidden &&
      Array.isArray(item.options) &&
      item.options.some((option) => Number.isFinite(option.priceCents))
  );
}

export function optionKey(itemId, optionId) {
  return `${itemId}:${optionId}`;
}

export function normalizeQty(value, maxQty = 24) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  const whole = Math.floor(n);
  if (whole < 0) return 0;
  if (whole > maxQty) return maxQty;
  return whole;
}

export function showOptionLabel(item, option) {
  return item.options.length > 1 || option.label.toLowerCase() !== "each";
}

export function lineLabel(item, option) {
  return showOptionLabel(item, option)
    ? `${item.name} — ${option.label}`
    : item.name;
}

export function summarize(menu, qtyMap) {
  const maxQty = menu.maxQty ?? 24;
  const lines = [];
  for (const item of visibleItems(menu)) {
    for (const option of item.options) {
      if (!Number.isFinite(option.priceCents)) continue;
      const key = optionKey(item.id, option.id);
      const qty = normalizeQty(qtyMap[key], maxQty);
      if (qty <= 0) continue;
      lines.push({
        key,
        itemId: item.id,
        optionId: option.id,
        name: item.name,
        optionLabel: option.label,
        showOption: showOptionLabel(item, option),
        label: lineLabel(item, option),
        qty,
        unitCents: option.priceCents,
        lineCents: option.priceCents * qty,
        grantsFreeCookie: Boolean(item.grantsFreeCookie),
      });
    }
  }

  const totalCents = lines.reduce((sum, line) => sum + line.lineCents, 0);
  const qualifying = lines
    .filter((line) => line.grantsFreeCookie)
    .reduce((sum, line) => sum + line.qty, 0);
  const mode = menu.freeCookie?.mode === "per-loaf" ? "per-loaf" : "once";
  const freeCookieCount = qualifying <= 0 ? 0 : mode === "per-loaf" ? qualifying : 1;
  const minimumCents = menu.minimumOrderCents ?? 0;
  const remainingCents = Math.max(0, minimumCents - totalCents);
  const meetsMinimum = lines.length > 0 && totalCents >= minimumCents;

  return {
    lines,
    totalCents,
    freeCookieCount,
    freeCookieLabel: menu.freeCookie?.label || "Free cookie with an artisan loaf",
    minimumCents,
    remainingCents,
    meetsMinimum,
    paymentNote: menu.paymentNote || "All orders are prepaid. Maria sends payment details when she confirms.",
  };
}

export function summaryText(summary) {
  if (summary.lines.length === 0) return "No items.";
  const rows = summary.lines.map(
    (line) => `${line.label} × ${line.qty} — ${formatMoney(line.lineCents)}`
  );
  if (summary.freeCookieCount > 0) {
    rows.push(
      `${summary.freeCookieLabel} × ${summary.freeCookieCount} — included`
    );
  }
  rows.push(`Total: ${formatMoney(summary.totalCents)}`);
  rows.push(summary.paymentNote);
  return rows.join("\n");
}

export function todayISO(date = new Date(), timeZone = "America/New_York") {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function formatPickupDay(iso) {
  const [year, month, day] = iso.split("-").map(Number);
  if (!year || !month || !day) return iso;
  const date = new Date(year, month - 1, day);
  return date.toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export function phoneDigits(phone) {
  return (String(phone).match(/\d/g) || []).length;
}

export function validateContact({ name, phone, pickupDay, today }) {
  const errors = {};
  if (!String(name || "").trim()) {
    errors.name = "Add your name so Maria knows the order is yours.";
  }
  if (phoneDigits(phone) < 10) {
    errors.phone = "Enter a phone number with an area code.";
  }
  if (!pickupDay) {
    errors.pickupDay = "Choose a preferred pickup day.";
  } else if (today && pickupDay < today) {
    errors.pickupDay = "That day has already passed. Choose today or a later day.";
  }
  return errors;
}

export function minimumMessage(summary) {
  if (summary.lines.length === 0) return "Your pickup cart is empty.";
  if (!summary.meetsMinimum) {
    return `Add ${formatMoney(summary.remainingCents)} more. Pickup orders have a ${formatMoney(summary.minimumCents)} minimum.`;
  }
  return `${formatMoney(summary.minimumCents)} minimum met. ${summary.paymentNote}`;
}

export function buildPayload({ name, phone, pickupDay, notes, summary }) {
  const dayLabel = formatPickupDay(pickupDay);
  return {
    _subject: `Pickup order from ${String(name).trim()}`,
    _template: "table",
    _captcha: "false",
    Name: String(name).trim(),
    Phone: String(phone).trim(),
    "Preferred pickup day": dayLabel,
    Payment: "Prepaid (send payment details)",
    "Free cookie":
      summary.freeCookieCount > 0
        ? `Yes — ${summary.freeCookieLabel} × ${summary.freeCookieCount}`
        : "No",
    Order: summaryText(summary),
    Total: formatMoney(summary.totalCents),
    Notes: String(notes || "").trim() || "—",
  };
}

export function customerRecap({ name, phone, pickupDay, summary }) {
  return [
    `Thank you, ${String(name).trim()}.`,
    summaryText(summary),
    `Name: ${String(name).trim()}`,
    `Phone: ${String(phone).trim()}`,
    `Preferred pickup day: ${formatPickupDay(pickupDay)}`,
  ].join("\n");
}
