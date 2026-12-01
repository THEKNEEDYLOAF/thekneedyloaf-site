import {
  buildPayload,
  customerRecap,
  formatMoney,
  minimumMessage,
  normalizeQty,
  optionKey,
  summarize,
  todayISO,
  validateContact,
  visibleItems,
} from "./cart.mjs";
import { interpretFormSubmitResponse } from "./formsubmit.mjs";

const ORDER_INBOX = ["thekneedyloaf", "gmail.com"].join("@");
const ENDPOINT = `https://formsubmit.co/ajax/${ORDER_INBOX}`;
const STORAGE_KEY = "kneedy-cart";

const qty = {};
let menu = null;
let sending = false;

const menuRoot = document.querySelector("#menu-root");
const menuStatus = document.querySelector("#menu-status");
const highlights = document.querySelector("#highlights");
const cartLines = document.querySelector("#cart-lines");
const cartTotal = document.querySelector("#cart-total");
const cartLive = document.querySelector("#cart-live");
const minimumNote = document.querySelector("#minimum-note");
const form = document.querySelector("#order-form");
const formError = document.querySelector("#form-error");
const successPanel = document.querySelector("#order-success");
const cartBar = document.querySelector("#cart-bar");
const cartBarText = document.querySelector("#cart-bar-text");
const cartBarAction = document.querySelector("#cart-bar-action");
const clearButton = document.querySelector("#clear-cart");
const submitButton = document.querySelector("#submit-order");
const pickupMinimum = document.querySelector("#pickup-minimum");
const pickupDay = document.querySelector("#pickup-day");

// Pickup is Saturday only. Orders for a Saturday close the Wednesday before at 5:00 PM Eastern.
function easternNow() {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date());
  const get = (type) => Number(parts.find((part) => part.type === type).value);
  return new Date(Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute")));
}

function openSaturdays(count) {
  const now = easternNow();
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const daysToSaturday = (6 - today.getUTCDay() + 7) % 7;
  const result = [];
  for (let week = 0; result.length < count && week < 4; week += 1) {
    const saturday = new Date(today.getTime() + (daysToSaturday + week * 7) * 86400000);
    const cutoff = new Date(saturday.getTime() - 3 * 86400000 + 17 * 3600000);
    if (now < cutoff) result.push({ saturday, thisWeek: daysToSaturday + week * 7 <= 6 });
  }
  return result;
}

function fillPickupChoices() {
  const fmt = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", weekday: "long", month: "long", day: "numeric" });
  for (const { saturday, thisWeek } of openSaturdays(2)) {
    const option = document.createElement("option");
    option.value = saturday.toISOString().slice(0, 10);
    const label = fmt.format(saturday).replace(/^Saturday, /, "");
    option.textContent = `${thisWeek ? "This Saturday" : "Next Saturday"}, ${label}`;
    pickupDay.append(option);
  }
}
fillPickupChoices();

function esc(value) {
  return String(value).replace(/[&<>"']/g, (char) => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]
  ));
}

function loadQty() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || "{}");
    if (saved && typeof saved === "object") Object.assign(qty, saved);
  } catch {
    /* Private mode can block storage. The cart still works for this visit. */
  }
}

function saveQty() {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(qty));
  } catch {
    /* Ignore storage failures. */
  }
}

function currentSummary() {
  return summarize(menu, qty);
}

function setQty(key, value) {
  const next = normalizeQty(value, menu.maxQty ?? 24);
  if (next === 0) delete qty[key];
  else qty[key] = next;
  saveQty();
  syncSteppers();
  renderCart();
}

function syncSteppers() {
  const maxQty = menu.maxQty ?? 24;
  document.querySelectorAll("[data-qty-for]").forEach((node) => {
    node.textContent = String(qty[node.dataset.qtyFor] || 0);
  });
  document.querySelectorAll("[data-dec]").forEach((button) => {
    button.disabled = (qty[button.dataset.dec] || 0) <= 0;
  });
  document.querySelectorAll("[data-inc]").forEach((button) => {
    button.disabled = (qty[button.dataset.inc] || 0) >= maxQty;
  });
}

function renderHighlights() {
  const items = visibleItems(menu);
  const cards = [];
  if (menu.offer?.title) {
    cards.push(`<li><p class="kicker">This week's offer</p><p class="highlight-title">${esc(menu.offer.title)}</p>${menu.offer.detail ? `<p>${esc(menu.offer.detail)}</p>` : ""}</li>`);
  }
  for (const item of items.filter((entry) => entry.featured)) {
    const price = formatMoney(Math.min(...item.options.map((option) => option.priceCents)));
    cards.push(`<li><p class="kicker">Bundle</p><p class="highlight-title">${esc(item.name)}</p><p class="highlight-price">${esc(price)}</p>${item.blurb ? `<p>${esc(item.blurb)}</p>` : ""}</li>`);
  }
  cards.push(`<li><p class="kicker">Pickup</p><p class="highlight-title">${esc(formatMoney(menu.minimumOrderCents))} minimum</p><p>${esc(menu.paymentNote || "All orders are prepaid. Maria sends payment details when she confirms.")}</p></li>`);
  highlights.innerHTML = cards.join("");
  if (pickupMinimum) pickupMinimum.textContent = formatMoney(menu.minimumOrderCents);
}

function photoMarkup(item) {
  const photos = (item.photos || []).filter((photo) => photo.src);
  if (photos.length === 0) return "";
  const images = photos.map((photo) => (
    `<img src="${esc(photo.src)}" alt="${esc(photo.alt || item.name)}" width="${Number(photo.width) || 900}" height="${Number(photo.height) || 1200}" loading="lazy" decoding="async">`
  )).join("");
  const label = photos.length > 1 ? `<span class="sr-only">${photos.length} photos. Swipe sideways for more.</span>` : "";
  return `<div class="gallery" tabindex="0" aria-label="${esc(item.name)} photos">${label}${images}</div>`;
}

function stepperMarkup(item, option) {
  const key = optionKey(item.id, option.id);
  const name = `${item.name}${item.options.length > 1 ? `, ${option.label}` : ""}`;
  return `<div class="stepper">
    <button type="button" data-dec="${esc(key)}" aria-label="Decrease ${esc(name)}">−</button>
    <span data-qty-for="${esc(key)}">0</span>
    <button type="button" data-inc="${esc(key)}" aria-label="Increase ${esc(name)}">+</button>
  </div>`;
}

function cardMarkup(item) {
  const badge = item.badge ? `<p class="badge">${esc(item.badge)}</p>` : "";
  const blurb = item.blurb ? `<p class="blurb">${esc(item.blurb)}</p>` : "";
  const single = item.options.length === 1;
  let controls = "";
  if (single) {
    const option = item.options[0];
    controls = `<div class="single-row">
      <p class="price">${esc(formatMoney(option.priceCents))}</p>
      ${stepperMarkup(item, option)}
    </div>`;
  } else {
    const from = formatMoney(Math.min(...item.options.map((option) => option.priceCents)));
    const rows = item.options.map((option) => (
      `<li class="option">
        <span class="option-meta"><span class="option-label">${esc(option.label)}</span><span class="option-price">${esc(formatMoney(option.priceCents))}</span></span>
        ${stepperMarkup(item, option)}
      </li>`
    )).join("");
    controls = `<p class="from-price">From ${esc(from)}</p><ul class="options">${rows}</ul>`;
  }
  return `<article class="card">
    ${photoMarkup(item)}
    <div class="card-body">
      <div class="title-row"><h4>${esc(item.name)}</h4>${badge}</div>
      ${blurb}
      ${controls}
    </div>
  </article>`;
}

function renderMenu() {
  const items = visibleItems(menu);
  const categories = [];
  for (const item of items) {
    const name = item.category || "Menu";
    if (!categories.includes(name)) categories.push(name);
  }
  menuRoot.innerHTML = categories.map((category) => {
    const cards = items.filter((item) => (item.category || "Menu") === category).map(cardMarkup).join("");
    const shared = menu.categoryPhotos?.[category];
    const banner = shared
      ? `<figure class="category-photo"><img src="${esc(shared.src)}" alt="${esc(shared.alt || category)}" width="${Number(shared.width) || 900}" height="${Number(shared.height) || 1200}" loading="lazy" decoding="async"></figure>`
      : "";
    return `<div class="category-block"><h3 class="category">${esc(category)}</h3>${banner}<div class="menu-grid">${cards}</div></div>`;
  }).join("");
  syncSteppers();
}

function renderGallery() {
  const grid = document.querySelector("#photo-grid");
  if (!grid) return;
  const photos = menu.gallery || [];
  grid.innerHTML = photos.map((photo) => (
    `<figure>
      <img src="${esc(photo.src)}" alt="${esc(photo.alt)}" width="${Number(photo.width) || 900}" height="${Number(photo.height) || 1200}" loading="lazy" decoding="async">
      <figcaption aria-hidden="true">${esc(photo.alt)}</figcaption>
    </figure>`
  )).join("");
}

function onImageLoad(event) {
  const image = event.target;
  if (!(image instanceof HTMLImageElement)) return;
  image.closest(".gallery")?.classList.add("is-ready");
}

function onImageError(event) {
  const image = event.target;
  if (!(image instanceof HTMLImageElement)) return;
  const gallery = image.closest(".gallery");
  image.remove();
  if (gallery && !gallery.querySelector("img")) gallery.remove();
}

function onMenuClick(event) {
  const button = event.target.closest("[data-inc], [data-dec]");
  if (!button) return;
  const key = button.dataset.inc || button.dataset.dec;
  const delta = button.dataset.inc ? 1 : -1;
  setQty(key, (qty[key] || 0) + delta);
}

function renderCart() {
  const summary = currentSummary();
  if (summary.lines.length === 0) {
    cartLines.innerHTML = `<p class="empty-cart">Your cart is empty. Add something from <a href="#menu">the menu</a>.</p>`;
  } else {
    const rows = summary.lines.map((line) => (
      `<div class="receipt-line"><span>${esc(line.label)}</span><span class="amt">× ${line.qty} · ${esc(formatMoney(line.lineCents))}</span></div>`
    )).join("");
    const cookie = summary.freeCookieCount > 0
      ? `<div class="receipt-line cookie-line"><span>${esc(summary.freeCookieLabel)}</span><span class="amt">× ${summary.freeCookieCount} included</span></div>`
      : "";
    cartLines.innerHTML = rows + cookie;
  }
  cartTotal.textContent = `Total ${formatMoney(summary.totalCents)}`;
  minimumNote.textContent = minimumMessage(summary);
  minimumNote.classList.toggle("is-short", summary.lines.length > 0 && !summary.meetsMinimum);
  cartLive.textContent = `${cartTotal.textContent}. ${minimumNote.textContent}`;
  clearButton.hidden = summary.lines.length === 0;
  updateBar(summary);
}

let barSuppressed = false;

function updateBar(summary) {
  const units = summary.lines.reduce((sum, line) => sum + line.qty, 0);
  const show = units > 0 && !barSuppressed;
  cartBar.hidden = !show;
  document.body.classList.toggle("has-cart-bar", show);
  if (units === 0) return;
  if (!summary.meetsMinimum) {
    cartBarText.textContent = `Add ${formatMoney(summary.remainingCents)} more`;
    cartBarAction.textContent = "Review cart";
    cartBar.href = "#order";
    return;
  }
  cartBarText.textContent = `${units} ${units === 1 ? "item" : "items"} · ${formatMoney(summary.totalCents)}`;
  cartBarAction.textContent = "Review order";
  cartBar.href = "#order";
}

function setFieldError(input, errorId, message) {
  const error = document.querySelector(`#${errorId}`);
  if (message) {
    error.hidden = false;
    error.textContent = message;
    input.setAttribute("aria-invalid", "true");
  } else {
    error.hidden = true;
    error.textContent = "";
    input.removeAttribute("aria-invalid");
  }
}

function clearErrors() {
  formError.hidden = true;
  formError.textContent = "";
  setFieldError(document.querySelector("#customer-name"), "name-error", "");
  setFieldError(document.querySelector("#customer-phone"), "phone-error", "");
  setFieldError(pickupDay, "day-error", "");
}

async function onSubmit(event) {
  event.preventDefault();
  if (sending) return;
  clearErrors();
  const honey = document.querySelector("#company");
  if (honey && honey.value) {
    showSuccess(customerRecap({
      name: "friend",
      phone: "",
      pickupDay: todayISO(),
      summary: currentSummary(),
    }));
    return;
  }

  const summary = currentSummary();
  const name = document.querySelector("#customer-name").value;
  const phone = document.querySelector("#customer-phone").value;
  const day = pickupDay.value;
  const notes = document.querySelector("#order-notes").value;
  const errors = validateContact({ name, phone, pickupDay: day, today: todayISO() });
  const problems = [];
  if (summary.lines.length === 0) problems.push("Add at least one item from the menu.");
  else if (!summary.meetsMinimum) problems.push(minimumMessage(summary));
  if (errors.name) problems.push(errors.name);
  if (errors.phone) problems.push(errors.phone);
  if (errors.pickupDay) problems.push(errors.pickupDay);

  setFieldError(document.querySelector("#customer-name"), "name-error", errors.name || "");
  setFieldError(document.querySelector("#customer-phone"), "phone-error", errors.phone || "");
  setFieldError(pickupDay, "day-error", errors.pickupDay || "");

  if (problems.length > 0) {
    formError.hidden = false;
    formError.tabIndex = -1;
    formError.textContent = problems[0];
    const firstInvalid = form.querySelector("[aria-invalid='true']");
    (firstInvalid || formError).focus();
    return;
  }

  const payload = buildPayload({ name, phone, pickupDay: day, notes, summary });
  sending = true;
  submitButton.textContent = "Sending…";
  submitButton.setAttribute("aria-disabled", "true");
  try {
    const response = await fetch(ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(payload),
    });
    const body = await response.json().catch(() => ({}));
    const result = interpretFormSubmitResponse(response.ok, body);
    if (!result.ok) throw new Error("FormSubmit rejected the order");
    showSuccess(customerRecap({ name, phone, pickupDay: day, summary }));
    Object.keys(qty).forEach((key) => delete qty[key]);
    saveQty();
    form.reset();
    
    syncSteppers();
    renderCart();
  } catch {
    formError.hidden = false;
    formError.tabIndex = -1;
    formError.textContent = "That order didn't send. Please try again, order on Instagram, or call or text +1 (386) 331-7118.";
    formError.focus();
  } finally {
    sending = false;
    submitButton.textContent = "Send pickup order";
    submitButton.removeAttribute("aria-disabled");
  }
}

function showSuccess(recap) {
  document.querySelector("#success-lead").textContent = "Maria has your pickup order. She'll confirm the day and send the address.";
  document.querySelector("#success-recap").textContent = recap;
  form.hidden = true;
  successPanel.hidden = false;
  successPanel.focus();
}

function resetOrder() {
  successPanel.hidden = true;
  form.hidden = false;
  clearErrors();
  document.querySelector("#customer-name").focus();
}

function watchOrderSection() {
  const observer = new IntersectionObserver((entries) => {
    const entry = entries[0];
    const scrolledPast = entry.boundingClientRect.top < 0;
    barSuppressed = entry.isIntersecting || scrolledPast;
    if (menu) updateBar(currentSummary());
  });
  observer.observe(document.querySelector("#order"));
}

async function init() {
  
  loadQty();
  menuStatus.textContent = "Loading the menu…";
  try {
    const response = await fetch(new URL("data/menu.json", window.location.href));
    if (!response.ok) throw new Error("Menu request failed");
    menu = await response.json();
  } catch {
    menuStatus.textContent = "The menu didn't load. Refresh the page, order on Instagram, or call or text +1 (386) 331-7118.";
    return;
  }
  menuStatus.remove();
  menuRoot.addEventListener("click", onMenuClick);
  menuRoot.addEventListener("load", onImageLoad, true);
  menuRoot.addEventListener("error", onImageError, true);
  renderHighlights();
  renderMenu();
  renderGallery();
  renderCart();
  form.addEventListener("submit", onSubmit);
  clearButton.addEventListener("click", () => {
    Object.keys(qty).forEach((key) => delete qty[key]);
    saveQty();
    syncSteppers();
    renderCart();
  });
  document.querySelector("#another-order").addEventListener("click", resetOrder);
  watchOrderSection();
}

init();
