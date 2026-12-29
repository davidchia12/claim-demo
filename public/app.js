const loginView = document.getElementById("login-view");
const verifyView = document.getElementById("verify-view");
const casesView = document.getElementById("cases-view");
const statusView = document.getElementById("status-view");
const loginForm = document.getElementById("login-form");
const verifyForm = document.getElementById("verify-form");
const loginError = document.getElementById("login-error");
const verifyError = document.getElementById("verify-error");
const demoCode = document.getElementById("demo-code");
const resendMessage = document.getElementById("resend-message");
const logoutButton = document.getElementById("logout-button");
const backButton = document.getElementById("back-button");
const resendButton = document.getElementById("resend-button");
const backToCasesButton = document.getElementById("back-to-cases");
const casesList = document.getElementById("cases-list");
const idInput = document.getElementById("id-input");
const phoneInput = document.getElementById("phone-input");
const codeInput = document.getElementById("code-input");

let loginToken = "";
let currentCases = [];

function showView(view) {
  loginView.classList.add("hidden");
  verifyView.classList.add("hidden");
  casesView.classList.add("hidden");
  statusView.classList.add("hidden");
  view.classList.remove("hidden");

  const loggedIn = view === casesView || view === statusView;
  logoutButton.classList.toggle("hidden", !loggedIn);
}

function showError(element, message) {
  element.textContent = message;
  element.classList.toggle("hidden", !message);
}

function digitsOnly(value) {
  return String(value || "").replace(/\D/g, "");
}

function normalizePhone(value) {
  let digits = digitsOnly(value);
  if (digits.startsWith("972")) {
    digits = "0" + digits.slice(3);
  }
  return digits;
}

function isValidId(idNumber) {
  const digits = digitsOnly(idNumber);
  if (!/^\d{5,9}$/.test(digits)) {
    return false;
  }

  const padded = digits.padStart(9, "0");
  let sum = 0;
  for (let i = 0; i < 9; i += 1) {
    let value = Number(padded[i]) * ((i % 2) + 1);
    if (value > 9) {
      value -= 9;
    }
    sum += value;
  }
  return sum % 10 === 0;
}

function isValidPhone(phone) {
  return /^05\d{8}$/.test(normalizePhone(phone));
}

async function api(url, options) {
  const response = await fetch(url, Object.assign({ credentials: "same-origin" }, options));
  const data = await response.json().catch(function () {
    return {};
  });
  if (!response.ok) {
    throw new Error(data.error || "אירעה שגיאה. נסו שוב.");
  }
  return data;
}

function renderOffice(office) {
  if (!office) {
    return;
  }

  document.getElementById("office-name").textContent = office.name;
  document.getElementById("office-phone-text").textContent = office.phoneDisplay;
  document.getElementById("office-phone").href = "tel:" + office.phone;
  document.getElementById("office-whatsapp").href = "https://wa.me/" + office.whatsapp;
  document.getElementById("office-address").textContent = office.address;
  renderHours("office-hours", office.hoursDays, office.officeHoursFrom, office.officeHoursTo);
  renderHours("phone-hours", office.hoursDays, office.phoneHoursFrom, office.phoneHoursTo);
}

function renderHours(elementId, days, from, to) {
  if (!days || !from || !to) {
    return;
  }

  const element = document.getElementById(elementId);
  element.replaceChildren();

  const daysLine = document.createElement("span");
  daysLine.className = "hours-days";
  daysLine.textContent = days;
  element.append(daysLine);

  const range = document.createElement("span");
  range.className = "hours-range";
  range.dir = "ltr";
  range.textContent = from + "–" + to;
  element.append(range);
}

function renderCase(item) {
  const statusNote = document.getElementById("status-note");
  document.getElementById("case-number").textContent = item.caseNumber;
  document.getElementById("status-text").textContent = item.statusText;
  document.getElementById("updated-at").textContent = item.updatedAt;

  if (item.statusNote) {
    statusNote.textContent = item.statusNote;
    statusNote.classList.remove("hidden");
  } else {
    statusNote.textContent = "";
    statusNote.classList.add("hidden");
  }

  backToCasesButton.classList.toggle("hidden", currentCases.length < 2);
  showView(statusView);
}

function renderCases(cases) {
  currentCases = cases;
  casesList.innerHTML = "";

  cases.forEach(function (item) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "card case-item";

    const label = document.createElement("span");
    label.className = "case-item-label";
    label.textContent = "מספר תיק";

    const number = document.createElement("strong");
    number.textContent = item.caseNumber;

    const status = document.createElement("span");
    status.className = "case-item-status";
    status.textContent = item.statusText;

    const date = document.createElement("span");
    date.className = "case-item-date";
    date.textContent = "עודכן ב-" + item.updatedAt;

    button.appendChild(label);
    button.appendChild(number);
    button.appendChild(status);
    button.appendChild(date);
    button.addEventListener("click", function () {
      renderCase(item);
    });
    casesList.appendChild(button);
  });

  showView(casesView);
}

function openClientArea(cases, office) {
  renderOffice(office);
  currentCases = cases;

  if (cases.length > 1) {
    renderCases(cases);
    return;
  }

  renderCase(cases[0]);
}

function showDemoCode(code) {
  if (code) {
    demoCode.textContent = "קוד הדגמה: " + code;
    demoCode.classList.remove("hidden");
  } else {
    demoCode.classList.add("hidden");
  }
}

async function loadSession() {
  const data = await api("/api/cases");
  openClientArea(data.cases, data.office);
}

idInput.addEventListener("input", function () {
  idInput.value = digitsOnly(idInput.value).slice(0, 9);
});

phoneInput.addEventListener("input", function () {
  phoneInput.value = digitsOnly(phoneInput.value).slice(0, 10);
});

codeInput.addEventListener("input", function () {
  codeInput.value = digitsOnly(codeInput.value).slice(0, 6);
});

loginForm.addEventListener("submit", async function (event) {
  event.preventDefault();
  showError(loginError, "");

  if (!isValidId(idInput.value)) {
    showError(loginError, "תעודת הזהות אינה תקינה.");
    return;
  }

  if (!isValidPhone(phoneInput.value)) {
    showError(loginError, "מספר הנייד אינו תקין. יש להזין מספר שמתחיל ב-05.");
    return;
  }

  try {
    const data = await api("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        idNumber: idInput.value,
        phone: phoneInput.value,
      }),
    });

    loginToken = data.loginToken;
    codeInput.value = "";
    showError(verifyError, "");
    showError(resendMessage, "");
    showDemoCode(data.demoCode);
    showView(verifyView);
  } catch (error) {
    showError(loginError, error.message);
  }
});

verifyForm.addEventListener("submit", async function (event) {
  event.preventDefault();
  showError(verifyError, "");
  showError(resendMessage, "");

  if (!/^\d{6}$/.test(codeInput.value)) {
    showError(verifyError, "יש להזין קוד בן 6 ספרות.");
    return;
  }

  try {
    const data = await api("/api/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        loginToken: loginToken,
        code: codeInput.value,
      }),
    });
    openClientArea(data.cases, data.office);
  } catch (error) {
    showError(verifyError, error.message);
  }
});

resendButton.addEventListener("click", async function () {
  showError(verifyError, "");
  showError(resendMessage, "");

  try {
    const data = await api("/api/resend", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ loginToken: loginToken }),
    });
    loginToken = data.loginToken;
    codeInput.value = "";
    showDemoCode(data.demoCode);
    resendMessage.textContent = "נשלח קוד חדש לנייד.";
    resendMessage.classList.remove("hidden");
  } catch (error) {
    showError(verifyError, error.message);
  }
});

backButton.addEventListener("click", function () {
  showView(loginView);
});

backToCasesButton.addEventListener("click", function () {
  renderCases(currentCases);
});

logoutButton.addEventListener("click", async function () {
  await api("/api/logout", { method: "POST" });
  loginToken = "";
  currentCases = [];
  codeInput.value = "";
  showView(loginView);
});

api("/api/office")
  .then(renderOffice)
  .catch(function () {});

loadSession().catch(function () {
  showView(loginView);
});
