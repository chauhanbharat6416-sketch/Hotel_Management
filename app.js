/* ===========================================================
   The Aldergate — Hotel Management
   In-memory app logic (no backend required)
   =========================================================== */

// --- Mock room inventory (mirrors data/rooms.json) ---------
const ROOMS = [
  { id: "R101", name: "Harbor Single", type: "Single", floor: 1, price: 89, capacity: 1, amenities: ["Wi-Fi", "Desk", "City view"] },
  { id: "R104", name: "Harbor Single", type: "Single", floor: 1, price: 89, capacity: 1, amenities: ["Wi-Fi", "Desk"] },
  { id: "R210", name: "Garden Double", type: "Double", floor: 2, price: 129, capacity: 2, amenities: ["Wi-Fi", "Garden view", "Mini bar"] },
  { id: "R212", name: "Garden Double", type: "Double", floor: 2, price: 129, capacity: 2, amenities: ["Wi-Fi", "Balcony"] },
  { id: "R305", name: "Aldergate Suite", type: "Suite", floor: 3, price: 219, capacity: 3, amenities: ["Wi-Fi", "Lounge area", "Soaking tub", "City view"] },
  { id: "R308", name: "Aldergate Suite", type: "Suite", floor: 3, price: 219, capacity: 3, amenities: ["Wi-Fi", "Lounge area", "Balcony"] },
  { id: "R401", name: "Penthouse Loft", type: "Penthouse", floor: 4, price: 349, capacity: 4, amenities: ["Wi-Fi", "Private terrace", "Kitchenette", "Skyline view"] },
  { id: "R110", name: "Courtyard Double", type: "Double", floor: 1, price: 119, capacity: 2, amenities: ["Wi-Fi", "Courtyard view"] },
  { id: "R220", name: "Garden Double", type: "Double", floor: 2, price: 129, capacity: 2, amenities: ["Wi-Fi", "Garden view"] },
  { id: "R315", name: "Aldergate Suite", type: "Suite", floor: 3, price: 219, capacity: 3, amenities: ["Wi-Fi", "Lounge area", "Soaking tub"] },
];

// --- App state (in-memory only, resets on reload) -----------
let bookings = []; // { id, roomId, guest, checkin, checkout, guests, status, total }
let bookingSeq = 1;
let currentView = "book";

const els = {};

document.addEventListener("DOMContentLoaded", () => {
  cacheEls();
  bindNav();
  bindSearch();
  setDefaultDates();
  renderRooms();
  renderStays();
  renderAdmin();
});

function cacheEls() {
  els.views = document.querySelectorAll(".view");
  els.navButtons = document.querySelectorAll(".nav button");
  els.roomGrid = document.getElementById("roomGrid");
  els.availCount = document.getElementById("availCount");
  els.checkin = document.getElementById("checkin");
  els.checkout = document.getElementById("checkout");
  els.guestsCount = document.getElementById("guestsCount");
  els.roomType = document.getElementById("roomType");
  els.guestName = document.getElementById("guestName");
  els.searchBtn = document.getElementById("searchBtn");
  els.staysBody = document.getElementById("staysBody");
  els.staysEmpty = document.getElementById("staysEmpty");
  els.adminBody = document.getElementById("adminBody");
  els.statTotal = document.getElementById("statTotal");
  els.statOccupied = document.getElementById("statOccupied");
  els.statRevenue = document.getElementById("statRevenue");
  els.statCancelled = document.getElementById("statCancelled");
  els.toast = document.getElementById("toast");
  els.totalRoomsStat = document.getElementById("totalRoomsStat");
  if (els.totalRoomsStat) els.totalRoomsStat.textContent = ROOMS.length;
}

function bindNav() {
  els.navButtons.forEach((btn) => {
    btn.addEventListener("click", () => switchView(btn.dataset.view));
  });
}

function switchView(view) {
  currentView = view;
  els.navButtons.forEach((b) => b.classList.toggle("active", b.dataset.view === view));
  els.views.forEach((v) => v.classList.toggle("active", v.id === `view-${view}`));
  if (view === "stays") renderStays();
  if (view === "admin") renderAdmin();
}

function bindSearch() {
  els.searchBtn.addEventListener("click", renderRooms);
  els.roomType.addEventListener("change", renderRooms);
  els.guestName.addEventListener("input", () => {
    if (currentView === "stays") renderStays();
  });
}

function setDefaultDates() {
  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);
  const dayAfter = new Date(today);
  dayAfter.setDate(today.getDate() + 2);
  els.checkin.value = toISODate(tomorrow);
  els.checkout.value = toISODate(dayAfter);
}

function toISODate(d) {
  return d.toISOString().slice(0, 10);
}

// --- Availability logic --------------------------------------
function datesOverlap(aStart, aEnd, bStart, bEnd) {
  return aStart < bEnd && bStart < aEnd;
}

function isRoomAvailable(roomId, checkin, checkout) {
  if (!checkin || !checkout) return true;
  const start = new Date(checkin);
  const end = new Date(checkout);
  return !bookings.some((b) => {
    if (b.roomId !== roomId || b.status === "cancelled") return false;
    return datesOverlap(start, end, new Date(b.checkin), new Date(b.checkout));
  });
}

function nights(checkin, checkout) {
  const ms = new Date(checkout) - new Date(checkin);
  return Math.max(1, Math.round(ms / 86400000));
}

// --- Render: Book a Room --------------------------------------
function renderRooms() {
  const checkin = els.checkin.value;
  const checkout = els.checkout.value;
  const minGuests = parseInt(els.guestsCount.value, 10) || 1;
  const type = els.roomType.value;

  let list = ROOMS.filter((r) => r.capacity >= minGuests);
  if (type !== "all") list = list.filter((r) => r.type === type);

  const available = list.filter((r) => isRoomAvailable(r.id, checkin, checkout));
  els.availCount.textContent = available.length;

  if (list.length === 0) {
    els.roomGrid.innerHTML = emptyState("No rooms match those filters", "Try lowering the guest count or choosing a different room type.");
    return;
  }

  els.roomGrid.innerHTML = list.map((r) => roomCard(r, checkin, checkout)).join("");

  list.forEach((r) => {
    const btn = document.querySelector(`[data-book="${r.id}"]`);
    if (btn && !btn.disabled) {
      btn.addEventListener("click", () => bookRoom(r));
    }
  });
}

function roomCard(room, checkin, checkout) {
  const available = isRoomAvailable(room.id, checkin, checkout);
  const n = nights(checkin, checkout);
  const total = room.price * n;
  return `
    <div class="keycard ${available ? "" : "is-booked"}">
      <div class="kc-top">
        <div>
          <div class="room-id">${room.id} · FLOOR ${room.floor}</div>
          <h3>${room.name}</h3>
          <div class="type">${room.type} · sleeps ${room.capacity}</div>
        </div>
        <div class="price">$${room.price}<small>per night</small></div>
      </div>
      <div class="amenities">
        ${room.amenities.map((a) => `<span>${a}</span>`).join("")}
      </div>
      <div class="kc-foot">
        <div class="availability ${available ? "" : "booked"}">
          <span class="pip"></span>${available ? `${n} night${n > 1 ? "s" : ""} · $${total}` : "Unavailable these dates"}
        </div>
        <button class="btn small" data-book="${room.id}" ${available ? "" : "disabled"}>
          ${available ? "Book room" : "Booked"}
        </button>
      </div>
    </div>
  `;
}

function emptyState(title, body) {
  return `<div class="empty-state"><h3>${title}</h3><p>${body}</p></div>`;
}

function bookRoom(room) {
  const guest = (els.guestName.value || "").trim();
  if (!guest) {
    showToast("Add a guest name before booking");
    els.guestName.focus();
    return;
  }
  const checkin = els.checkin.value;
  const checkout = els.checkout.value;
  if (!checkin || !checkout || new Date(checkout) <= new Date(checkin)) {
    showToast("Check-out must be after check-in");
    return;
  }
  const n = nights(checkin, checkout);
  const booking = {
    id: `B${String(bookingSeq++).padStart(4, "0")}`,
    roomId: room.id,
    roomName: room.name,
    guest,
    checkin,
    checkout,
    guests: parseInt(els.guestsCount.value, 10) || 1,
    status: "confirmed",
    total: room.price * n,
  };
  bookings.push(booking);
  showToast(`${room.name} booked for ${guest}`);
  renderRooms();
  renderStays();
  renderAdmin();
}

// --- Render: My Stays ------------------------------------------
function renderStays() {
  const guest = (els.guestName.value || "").trim();
  const rows = guest
    ? bookings.filter((b) => b.guest.toLowerCase() === guest.toLowerCase())
    : bookings;

  if (rows.length === 0) {
    els.staysBody.innerHTML = "";
    els.staysEmpty.style.display = "block";
    els.staysEmpty.innerHTML = emptyState(
      guest ? "No stays yet under that name" : "No stays booked yet",
      "Head to Book a Room, add a guest name, and reserve a room to see it here."
    );
    return;
  }
  els.staysEmpty.style.display = "none";
  els.staysBody.innerHTML = rows.map(stayRow).join("");

  rows.forEach((b) => {
    if (b.status === "confirmed") {
      const btn = document.querySelector(`[data-cancel="${b.id}"]`);
      if (btn) btn.addEventListener("click", () => cancelBooking(b.id));
    }
  });
}

function stayRow(b) {
  return `
    <tr>
      <td class="mono">${b.id}</td>
      <td>${b.roomName}<br><span class="mono">${b.roomId}</span></td>
      <td>${b.guest}</td>
      <td>${formatRange(b.checkin, b.checkout)}</td>
      <td class="mono">$${b.total}</td>
      <td><span class="tag ${b.status}">${b.status}</span></td>
      <td>${b.status === "confirmed" ? `<button class="btn ghost small" data-cancel="${b.id}">Cancel</button>` : "—"}</td>
    </tr>
  `;
}

function cancelBooking(id) {
  const b = bookings.find((x) => x.id === id);
  if (!b) return;
  b.status = "cancelled";
  showToast(`Booking ${id} cancelled`);
  renderRooms();
  renderStays();
  renderAdmin();
}

function formatRange(checkin, checkout) {
  const opts = { month: "short", day: "numeric" };
  const a = new Date(checkin).toLocaleDateString(undefined, opts);
  const b = new Date(checkout).toLocaleDateString(undefined, opts);
  return `${a} → ${b}`;
}

// --- Render: Admin Desk ------------------------------------------
function renderAdmin() {
  const active = bookings.filter((b) => b.status === "confirmed");
  const cancelled = bookings.filter((b) => b.status === "cancelled");
  const revenue = active.reduce((sum, b) => sum + b.total, 0);
  const occupied = new Set(active.map((b) => b.roomId)).size;

  els.statTotal.textContent = bookings.length;
  els.statOccupied.textContent = `${occupied}/${ROOMS.length}`;
  els.statRevenue.textContent = `$${revenue.toLocaleString()}`;
  els.statCancelled.textContent = cancelled.length;

  if (bookings.length === 0) {
    els.adminBody.innerHTML = "";
    return;
  }

  const sorted = [...bookings].sort((a, b) => (a.checkin < b.checkin ? -1 : 1));
  els.adminBody.innerHTML = sorted.map(adminRow).join("");

  sorted.forEach((b) => {
    if (b.status === "confirmed") {
      const btn = document.querySelector(`[data-admin-cancel="${b.id}"]`);
      if (btn) btn.addEventListener("click", () => cancelBooking(b.id));
    }
  });
}

function adminRow(b) {
  return `
    <tr>
      <td class="mono">${b.id}</td>
      <td>${b.guest}</td>
      <td>${b.roomName}<br><span class="mono">${b.roomId}</span></td>
      <td>${formatRange(b.checkin, b.checkout)}</td>
      <td>${b.guests}</td>
      <td class="mono">$${b.total}</td>
      <td><span class="tag ${b.status}">${b.status}</span></td>
      <td>${b.status === "confirmed" ? `<button class="btn ghost small" data-admin-cancel="${b.id}">Cancel</button>` : "—"}</td>
    </tr>
  `;
}

// --- Toast ---------------------------------------------------
let toastTimer;
function showToast(message) {
  els.toast.textContent = message;
  els.toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toast.classList.remove("show"), 2400);
}
