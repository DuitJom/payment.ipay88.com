"use strict";
const pt = key => window.DJ_I18N.t("payment." + key);

const PAYMENT_NOTE =
  pt("p58");

const QR_MERCHANT = "IME (M) SDN BHD - COLLECT";

const BANKS = [{"id": "duitnow_qr", "name": "DuitNow QRpay", "cat": "duitnow", "initials": "QR", "color": "#e90060", "logoUrl": "", "owner": QR_MERCHANT, "note": PAYMENT_NOTE}, {"id": "maybank_qr", "name": "Maybank QRpay", "cat": "duitnow", "initials": "MBB", "color": "#FFCC00", "logoUrl": "", "owner": QR_MERCHANT, "note": PAYMENT_NOTE}, {"id": "tng", "name": "Touch’N’Go / E-Wallet Payment", "cat": "duitnow", "initials": "TNG", "color": "#1E88E5", "logoUrl": "", "owner": QR_MERCHANT, "note": PAYMENT_NOTE}, {"id": "rhb_qr", "name": "RHB DuitNow QRpay", "cat": "duitnow", "initials": "RHB", "color": "#005EB8", "logoUrl": "", "owner": QR_MERCHANT, "note": PAYMENT_NOTE}, {"id": "grabpay", "name": "Grabpay", "cat": "duitnow", "initials": "GRAB", "color": "#00B14F", "logoUrl": "", "owner": QR_MERCHANT, "note": PAYMENT_NOTE}, {"id": "boost", "name": "Boost / Boost Bank", "cat": "duitnow", "initials": "BST", "color": "#000", "logoUrl": "", "owner": QR_MERCHANT, "note": PAYMENT_NOTE}];

const SESSION_SECONDS = 120;

let activeTab = null;
let selectedBank = null;
let countdownInterval = null;
let clockInterval = null;
let verifyTimeout = null;
let noticeTimeout = null;
let expiryTimeout = null;
let expiresAt = 0;
let timeLeft = SESSION_SECONDS;
let currentRef = "";
let amount = 350;

const el = id => document.getElementById(id);

const formatAmount = value =>
  new Intl.NumberFormat("en-MY", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(value);

const validAmount = () =>
  Number.isFinite(amount) && amount > 0;

function generateNoRef() {
  if (currentRef) return currentRef;

  const date = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Kuala_Lumpur", year: "numeric", month: "2-digit", day: "2-digit"
  }).format(new Date());
  const letter = () => String.fromCharCode(65 + Math.floor(Math.random() * 26));
  currentRef = `DJO-${date}-${letter()}${letter()}`;
  return currentRef;
}

function startRealtimeClock() {
  function updateClock() {
    el("realtimeClock").textContent =
      new Date().toLocaleString(({en:"en-MY",ms:"ms-MY",zh:"zh-CN"})[window.DJ_I18N.getLocale()], {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: true,
        timeZone: "Asia/Kuala_Lumpur"
      });
  }

  updateClock();
  clockInterval = setInterval(updateClock, 1000);
}

function updateContinueButton() {
  const canContinue =
    selectedBank &&
    selectedBank.cat === activeTab &&
    validAmount();

  el("continueBtn").disabled = !canContinue;

  el("continueText").textContent = canContinue
    ? pt("p54") + formatAmount(amount)
    : pt("p17");
}

function switchTab(tab) {
  if (!["duitnow", "online", "transfer"].includes(tab)) {
    return;
  }

  closeDropdown();

  if (tab !== activeTab) {
    selectedBank = null;

    el("selectedCard").hidden = true;
    el("dropdownText").textContent =
      pt("p15");
    el("dropdownText").classList.add("placeholder");
  }

  activeTab = tab;

  for (const method of ["duitnow", "online", "transfer"]) {
    const selected = method === tab;
    const tabElement = el("tab-" + method);

    tabElement.classList.toggle("is-active", selected);
    tabElement.setAttribute(
      "aria-selected",
      String(selected)
    );
    tabElement.tabIndex = selected ? 0 : -1;
  }

  el("bankPanel").setAttribute(
    "aria-labelledby",
    "tab-" + tab
  );

  el("dropdownBtn").disabled = tab !== "duitnow";

  el("methodHint").textContent = tab === "online"
    ? pt("p51")
    : tab === "transfer" ? pt("p52")
    : pt("p53");
  updateContinueButton();
  renderBankList();

  if (
    tab === "transfer" &&
    !el("transferModal").open
  ) {
    el("transferModal").showModal();
  }
}

function toggleDropdown() {
  const dialog = el("dropdownList");

  if (dialog.open) {
    return closeDropdown();
  }

  if (activeTab !== "duitnow") return;

  renderBankList();
  dialog.showModal();

  el("dropdownBtn").setAttribute(
    "aria-expanded",
    "true"
  );

  const selected =
    dialog.querySelector(".is-selected") ||
    dialog.querySelector(".bank-option");

  selected?.focus({
    preventScroll: true
  });
}

function closeDropdown() {
  if (el("dropdownList").open) {
    el("dropdownList").close();
  }

  el("dropdownBtn").setAttribute(
    "aria-expanded",
    "false"
  );
}

function bankTextColor(bank) {
  return bank.color === "#FFCC00"
    ? "#493b00"
    : "#ffffff";
}

function renderBankList() {
  el("bankListContainer").innerHTML = BANKS
    .filter(bank => bank.cat === activeTab)
    .map(
      bank =>
        '<button type="button" class="bank-option' +
        (
          selectedBank?.id === bank.id
            ? " is-selected"
            : ""
        ) +
        '" data-bank-id="' +
        bank.id +
        '" aria-pressed="' +
        (selectedBank?.id === bank.id) +
        '">' +
        '<span class="bank-logo" style="background:' +
        bank.color +
        ";color:" +
        bankTextColor(bank) +
        '">' +
        bank.initials +
        "</span>" +
        '<span class="bank-option-name">' +
        bank.name +
        "</span>" +
        '<span class="bank-option-check" aria-hidden="true">' +
        (
          selectedBank?.id === bank.id
            ? '<svg class="icon"><use href="#icon-check"/></svg>'
            : ""
        ) +
        "</span></button>"
    )
    .join("");
}

function selectBank(id) {
  const bank = BANKS.find(
    item =>
      item.id === id &&
      item.cat === activeTab
  );

  if (!bank) return;

  selectedBank = bank;

  el("dropdownText").textContent = bank.name;
  el("dropdownText").classList.remove("placeholder");

  el("selectedCard").hidden = false;

  el("selectedLogo").style.background = bank.color;
  el("selectedLogo").style.color = bankTextColor(bank);
  el("selectedLogo").textContent = bank.initials;

  el("selectedName").textContent = bank.name;
  el("selectedOwner").textContent = bank.owner;

  updateContinueButton();

  // Tutup dropdown selepas bank dipilih.
  closeDropdown();

  el("dropdownBtn").focus({
    preventScroll: true
  });
}

function prepareQRDownloads() {
  const fileName =
    "DuitJom-QR-" +
    generateNoRef().replace(/[^a-zA-Z0-9_-]/g, "") +
    ".png";

  for (const id of [
    "qrDownloadButton",
    "qrDownloadLink"
  ]) {
    el(id).download = fileName;
  }
}

function goToQR() {
  if (
    !selectedBank ||
    selectedBank.cat !== activeTab ||
    !validAmount()
  ) {
    return;
  }

  closeDropdown();

  el("selectionPage").hidden = true;
  el("qrPage").hidden = false;

  el("qrBankName").textContent = selectedBank.name;
  el("qrOwnerName").textContent = selectedBank.owner;

  // ID HTML asal dikekalkan.
  // Kandungan kini memaparkan nota pembayaran.
  el("qrAccountNo").textContent = selectedBank.note;

  el("qrJumlah").textContent = formatAmount(amount);
  el("qrRefDisplay").textContent = generateNoRef();

  el("qrLogo").style.background = selectedBank.color;
  el("qrLogo").style.color =
    bankTextColor(selectedBank);
  el("qrLogo").textContent = selectedBank.initials;

  el("fileInput").value = "";
  el("fileName").textContent =
    pt("p33");
  el("fileError").hidden = true;
  el("uploadBtn").disabled = true;

  prepareQRDownloads();
  startCountdown();

  window.scrollTo(0, 0);
}

function openQRPreview() {
  if (
    el("qrPage").hidden ||
    timeLeft <= 0
  ) {
    return;
  }

  prepareQRDownloads();

  const dialog = el("qrPreview");

  if (!dialog.open) {
    dialog.showModal();
  }

  const viewport = el("qrPreviewViewport");

  requestAnimationFrame(() => {
    viewport.scrollLeft = Math.max(
      0,
      (
        viewport.scrollWidth -
        viewport.clientWidth
      ) / 2
    );

    viewport.scrollTop = 0;
  });

  // Muat turun imej QR asal.
  el("qrDownloadLink").click();
}

function closeQRPreview() {
  if (el("qrPreview").open) {
    el("qrPreview").close();
  }
}

function backToSelection() {
  clearInterval(countdownInterval);
  clearTimeout(verifyTimeout);

  for (const id of [
    "qrPreview",
    "verifyModal"
  ]) {
    if (el(id).open) {
      el(id).close();
    }
  }

  el("qrPage").hidden = true;
  el("selectionPage").hidden = false;

  currentRef = "";
  el("noRefDisplay").textContent = generateNoRef();
  el("continueBtn").focus();
  timeLeft = SESSION_SECONDS;
  updateCountdownDisplay();

  window.scrollTo(0, 0);
}

function updateCountdownDisplay() {
  el("countdown").textContent = timeLeft + "s";

  el("countdownProgress").style.width =
    (
      timeLeft /
      SESSION_SECONDS *
      100
    ) + "%";

  el("countdown").parentElement.classList.toggle(
    "is-urgent",
    timeLeft <= 30
  );
}

function tickCountdown() {
  timeLeft = Math.max(
    0,
    Math.ceil(
      (expiresAt - Date.now()) / 1000
    )
  );

  updateCountdownDisplay();

  if (timeLeft === 0) {
    backToSelection();

    showExpiry();
  }
}

function startCountdown() {
  clearInterval(countdownInterval);

  timeLeft = SESSION_SECONDS;
  expiresAt =
    Date.now() + SESSION_SECONDS * 1000;

  updateCountdownDisplay();

  countdownInterval = setInterval(
    tickCountdown,
    1000
  );
}

function showExpiry() {
  const preferred = navigator.languages?.length ? navigator.languages : [navigator.language];
  const locale = preferred.map(tag => tag?.toLowerCase().split("-")[0])
    .find(lang => ["en", "ms", "zh"].includes(lang)) || "en";
  const labels = window.DUITJOM_I18N.locales[locale].payment;
  const dialog = el("expiryDialog");
  dialog.lang = locale;
  el("expiryMessage").textContent = labels.p55;
  el("expiryOk").textContent = labels.expiryOk;
  dialog.showModal();
  clearTimeout(expiryTimeout);
  expiryTimeout = setTimeout(closeExpiry, 5000);
}

function closeExpiry() {
  clearTimeout(expiryTimeout);
  if (el("expiryDialog").open) el("expiryDialog").close();
}

function showNotice(message) {
  clearTimeout(noticeTimeout);

  el("pageNotice").textContent = message;
  el("pageNotice").hidden = false;

  noticeTimeout = setTimeout(() => {
    el("pageNotice").hidden = true;
  }, 5000);
}

function onFileSelected(input) {
  const file = input.files[0];

  el("uploadBtn").disabled = true;
  el("fileError").hidden = true;

  if (!file) {
    el("fileName").textContent =
      pt("p33");

    return;
  }

  const allowedTypes = [
    "image/png",
    "image/jpeg",
    "application/pdf"
  ];

  if (
    !allowedTypes.includes(file.type) ||
    file.size > 5 * 1024 * 1024
  ) {
    input.value = "";

    el("fileName").textContent =
      pt("p33");

    el("fileError").textContent =
      pt("p56");

    el("fileError").hidden = false;

    return;
  }

  el("fileName").textContent = file.name;
  el("uploadBtn").disabled = false;
}

// Aliran semakan resit asal.
function startUpload() {
  if (
    !el("fileInput").files.length ||
    el("uploadBtn").disabled ||
    el("verifyModal").open
  ) {
    return;
  }

  clearInterval(countdownInterval);

  el("verifyLoading").hidden = false;
  el("verifySuccess").hidden = true;

  el("verifyModal").showModal();

  verifyTimeout = setTimeout(() => {
    el("verifyLoading").hidden = true;
    el("verifySuccess").hidden = false;
  }, 5000);
}

function goToLogin() {
  clearTimeout(verifyTimeout);

  window.location.href = "../index.html";
}

function closeTransferModal() {
  if (el("transferModal").open) {
    el("transferModal").close();
  }
}

function contactWhatsapp() {
  window.open(
    "https://wa.me/601168462807?text=PM-BANKTRANSFER",
    "_blank",
    "noopener,noreferrer"
  );
}

function closeOnBackdrop(dialog, close) {
  dialog.addEventListener("click", event => {
    const rect = dialog.getBoundingClientRect();

    const outsideDialog =
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom;

    if (
      event.target === dialog &&
      outsideDialog
    ) {
      close();
    }
  });
}

function init() {
  const params = new URLSearchParams(
    window.location.search
  );

  if (params.get("nama")) {
    el("namaDisplay").textContent =
      params.get("nama");
  }

  if (params.get("id")) {
    el("idDisplay").textContent =
      params.get("id");
  }

  if (params.has("jumlah")) {
    amount = Number(params.get("jumlah"));
  }

  el("jumlahDisplay").textContent =
    validAmount()
      ? formatAmount(amount)
      : "—";

  el("qrJumlah").textContent =
    el("jumlahDisplay").textContent;

  el("noRefDisplay").textContent =
    generateNoRef();

  el("dropdownBtn").disabled = true;
  el("methodHint").textContent = pt("p50");
  startRealtimeClock();
  renderBankList();
  updateContinueButton();

  if (!validAmount()) {
    showNotice(
      pt("p57")
    );
  }

  el("bankListContainer").addEventListener(
    "click",
    event => {
      const option = event.target.closest(
        "[data-bank-id]"
      );

      if (option) {
        selectBank(option.dataset.bankId);
      }
    }
  );

  el("dropdownList").addEventListener(
    "close",
    () => {
      el("dropdownBtn").setAttribute(
        "aria-expanded",
        "false"
      );
    }
  );

  el("qrPreview").addEventListener(
    "close",
    () => {
      if (!el("qrPage").hidden) {
        el("qrImageButton").focus({
          preventScroll: true
        });
      }
    }
  );

  closeOnBackdrop(
    el("dropdownList"),
    closeDropdown
  );

  closeOnBackdrop(
    el("qrPreview"),
    closeQRPreview
  );

  closeOnBackdrop(
    el("transferModal"),
    closeTransferModal
  );

  el("verifyModal").addEventListener(
    "cancel",
    event => event.preventDefault()
  );

  document.querySelector(".method-tabs")
    .addEventListener("keydown", event => {
      const supportedKeys = [
        "ArrowLeft",
        "ArrowRight",
        "Home",
        "End"
      ];

      if (!supportedKeys.includes(event.key)) {
        return;
      }

      event.preventDefault();

      const tabs = [
        "duitnow",
        "online",
        "transfer"
      ];

      const current = tabs.indexOf(activeTab);

      const index =
        event.key === "Home"
          ? 0
          : event.key === "End"
            ? 2
            : (
                current +
                (
                  event.key === "ArrowRight"
                    ? 1
                    : 2
                )
              ) % 3;

      switchTab(tabs[index]);

      if (!el("transferModal").open) {
        el("tab-" + tabs[index]).focus();
      }
    });

  el("tab-online").tabIndex = -1;
  el("tab-transfer").tabIndex = -1;

  document.addEventListener(
    "visibilitychange",
    () => {
      if (
        !document.hidden &&
        !el("qrPage").hidden &&
        !el("verifyModal").open
      ) {
        tickCountdown();
      }
    }
  );

  if (window.location.hash === "#duitnow-qr" && validAmount()) {
    switchTab("duitnow");
    selectBank("duitnow_qr");
    goToQR();
  }

  window.addEventListener("pageshow", event => {
    if (event.persisted) {
      startRealtimeClock();
      if (el("expiryDialog").open) closeExpiry();
      if (!el("qrPage").hidden && !el("verifyModal").open) {
        countdownInterval = setInterval(tickCountdown, 1000);
        tickCountdown();
      }
    }
  });

  window.addEventListener("pagehide", () => {
    clearInterval(countdownInterval);
    clearInterval(clockInterval);
    clearTimeout(expiryTimeout);
    clearTimeout(noticeTimeout);
  });
}

init();