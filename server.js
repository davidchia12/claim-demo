require("dotenv").config();

const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const express = require("express");
const { DatabaseSync } = require("node:sqlite");

const PORT = Number(process.env.PORT || 3000);
const HMAC_SECRET = process.env.HMAC_SECRET;
const SESSION_SECRET = process.env.SESSION_SECRET;
const DEMO_SMS = String(process.env.DEMO_SMS || "").toLowerCase() === "true";
const OFFICE_PHONE = process.env.OFFICE_PHONE || "0722498845";
const OFFICE_CONTACT = {
  name: "אסרף סיני | משרד עורכי דין",
  phone: OFFICE_PHONE,
  phoneDisplay: "072-2498845",
  whatsapp: "972722498845",
  address: "שלמה המלך 4, לוד",
  hoursDays: "ימים א׳–ה׳",
  officeHoursFrom: "9:00",
  officeHoursTo: "17:00",
  phoneHoursFrom: "13:00",
  phoneHoursTo: "17:00",
};

const CASE_STATUSES = {
  waiting_poa: {
    text: "ממתין ליפוי כוח חתום",
  },
  waiting_documents: {
    text: "ממתין להשלמת מסמכים מהלקוח",
  },
  documents_complete: {
    text: "הושלמו כל המסמכים",
  },
  demand_sent: {
    text: "נשלחה דרישה לצד ג ממתינים לתגובתם",
    note: "לצד ג יש עד 30 ימי עסקים לתגובה ראשונית ועד 90 יום לסילוק מלא של התיק",
  },
  full_payment: {
    text: "התקבל תשלום מלא (סגור)",
  },
  waiting_lawsuit: {
    text: "ממתין להגשת תביעה משפטית",
  },
  lawsuit_filed: {
    text: "תביעה הוגשה ממתינים למועד דיון",
  },
};

if (!HMAC_SECRET || !SESSION_SECRET) {
  console.error("חסרים סודות בקובץ .env");
  process.exit(1);
}

const dataDir = path.join(__dirname, "data");
fs.mkdirSync(dataDir, { recursive: true });

const db = new DatabaseSync(path.join(dataDir, "claims.db"));
const pendingLogins = new Map();

function hmac(value) {
  return crypto.createHmac("sha256", HMAC_SECRET).update(value).digest("hex");
}

function sessionHmac(token) {
  return crypto.createHmac("sha256", SESSION_SECRET).update(token).digest("hex");
}

function normalizeId(value) {
  return String(value || "").replace(/\D/g, "").padStart(9, "0");
}

function normalizePhone(value) {
  let digits = String(value || "").replace(/\D/g, "");
  if (digits.startsWith("972")) {
    digits = "0" + digits.slice(3);
  }
  return digits;
}

function clientHmac(idNumber, phone) {
  return hmac(normalizeId(idNumber) + "|" + normalizePhone(phone));
}

function isValidId(idNumber) {
  const digits = String(idNumber || "").replace(/\D/g, "");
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

function tableColumns(tableName) {
  return db.prepare("PRAGMA table_info(" + tableName + ")").all().map(function (column) {
    return column.name;
  });
}

function ensureSchema() {
  const caseColumns = tableColumns("cases");
  if (caseColumns.length > 0 && !caseColumns.includes("case_id")) {
    db.exec("DROP TABLE cases");
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS cases (
      case_id TEXT PRIMARY KEY,
      client_hmac TEXT NOT NULL,
      case_number TEXT NOT NULL,
      status_text TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      session_hmac TEXT PRIMARY KEY,
      client_hmac TEXT NOT NULL,
      expires_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_cases_client ON cases (client_hmac);
  `);
}

function seedDemoData() {
  db.exec("DELETE FROM cases");

  const insert = db.prepare(`
    INSERT INTO cases (case_id, client_hmac, case_number, status_text, updated_at)
    VALUES (?, ?, ?, ?, ?)
  `);

  const demoCases = [
    {
      idNumber: "123456782",
      phone: "0501111111",
      caseId: "case-1001",
      caseNumber: "2026-1001",
      statusKey: "waiting_poa",
      updatedAt: "25.12.2026",
    },
    {
      idNumber: "222222226",
      phone: "0502222222",
      caseId: "case-2001",
      caseNumber: "2026-2001",
      statusKey: "waiting_poa",
      updatedAt: "12.12.2026",
    },
    {
      idNumber: "222222226",
      phone: "0502222222",
      caseId: "case-2002",
      caseNumber: "2026-2002",
      statusKey: "waiting_documents",
      updatedAt: "14.12.2026",
    },
    {
      idNumber: "222222226",
      phone: "0502222222",
      caseId: "case-2003",
      caseNumber: "2026-2003",
      statusKey: "documents_complete",
      updatedAt: "16.12.2026",
    },
    {
      idNumber: "222222226",
      phone: "0502222222",
      caseId: "case-2004",
      caseNumber: "2026-2004",
      statusKey: "demand_sent",
      updatedAt: "20.12.2026",
    },
    {
      idNumber: "222222226",
      phone: "0502222222",
      caseId: "case-2005",
      caseNumber: "2026-2005",
      statusKey: "full_payment",
      updatedAt: "18.12.2026",
    },
    {
      idNumber: "222222226",
      phone: "0502222222",
      caseId: "case-2006",
      caseNumber: "2026-2006",
      statusKey: "waiting_lawsuit",
      updatedAt: "24.12.2026",
    },
    {
      idNumber: "222222226",
      phone: "0502222222",
      caseId: "case-2007",
      caseNumber: "2026-2007",
      statusKey: "lawsuit_filed",
      updatedAt: "27.12.2026",
    },
    {
      idNumber: "111111118",
      phone: "0503333333",
      caseId: "case-3001",
      caseNumber: "2026-3001",
      statusKey: "full_payment",
      updatedAt: "18.12.2026",
    },
  ];

  for (const item of demoCases) {
    insert.run(
      item.caseId,
      clientHmac(item.idNumber, item.phone),
      item.caseNumber,
      CASE_STATUSES[item.statusKey].text,
      item.updatedAt
    );
  }
}

ensureSchema();
seedDemoData();

function parseCookies(header) {
  const cookies = {};
  String(header || "")
    .split(";")
    .forEach(function (part) {
      const index = part.indexOf("=");
      if (index === -1) {
        return;
      }
      const key = part.slice(0, index).trim();
      const value = part.slice(index + 1).trim();
      cookies[key] = decodeURIComponent(value);
    });
  return cookies;
}

function getSessionClient(req) {
  const token = parseCookies(req.headers.cookie).sid;
  if (!token) {
    return null;
  }

  const row = db
    .prepare("SELECT client_hmac, expires_at FROM sessions WHERE session_hmac = ?")
    .get(sessionHmac(token));

  if (!row || row.expires_at < Date.now()) {
    if (row) {
      db.prepare("DELETE FROM sessions WHERE session_hmac = ?").run(sessionHmac(token));
    }
    return null;
  }

  return row.client_hmac;
}

function statusNoteFor(statusText) {
  const match = Object.values(CASE_STATUSES).find(function (status) {
    return status.text === statusText;
  });
  return match && match.note ? match.note : "";
}

function publicCase(row) {
  return {
    caseId: row.case_id,
    caseNumber: row.case_number,
    statusText: row.status_text,
    statusNote: statusNoteFor(row.status_text),
    updatedAt: row.updated_at,
  };
}

function listClientCases(clientKey) {
  return db
    .prepare("SELECT * FROM cases WHERE client_hmac = ? ORDER BY case_number")
    .all(clientKey)
    .map(publicCase);
}

function issueLoginCode(clientKey) {
  const code = String(crypto.randomInt(100000, 1000000));
  const loginToken = crypto.randomBytes(24).toString("hex");

  pendingLogins.set(loginToken, {
    clientHmac: clientKey,
    codeHmac: hmac(code),
    expiresAt: Date.now() + 5 * 60 * 1000,
    attempts: 0,
  });

  const payload = {
    loginToken: loginToken,
    message: "נשלח קוד אימות לנייד.",
  };

  if (DEMO_SMS) {
    payload.demoCode = code;
    console.log("קוד SMS להדגמה:", code);
  }

  return payload;
}

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

app.get("/api/office", function (_req, res) {
  res.json(OFFICE_CONTACT);
});

app.post("/api/login", function (req, res) {
  const idNumber = req.body && req.body.idNumber;
  const phone = req.body && req.body.phone;

  if (!isValidId(idNumber)) {
    return res.status(400).json({ error: "תעודת הזהות אינה תקינה." });
  }

  if (!isValidPhone(phone)) {
    return res.status(400).json({ error: "מספר הנייד אינו תקין. יש להזין מספר שמתחיל ב-05." });
  }

  const key = clientHmac(idNumber, phone);
  const found = db.prepare("SELECT case_id FROM cases WHERE client_hmac = ?").get(key);

  if (!found) {
    return res.status(401).json({ error: "הפרטים לא נמצאו. בדקו את תעודת הזהות והנייד." });
  }

  res.json(issueLoginCode(key));
});

app.post("/api/resend", function (req, res) {
  const loginToken = req.body && req.body.loginToken;
  const pending = pendingLogins.get(loginToken);

  if (!pending) {
    return res.status(401).json({ error: "יש להתחיל את הכניסה מחדש." });
  }

  pendingLogins.delete(loginToken);
  res.json(issueLoginCode(pending.clientHmac));
});

app.post("/api/verify", function (req, res) {
  const loginToken = req.body && req.body.loginToken;
  const code = String((req.body && req.body.code) || "").replace(/\D/g, "");
  const pending = pendingLogins.get(loginToken);

  if (!/^\d{6}$/.test(code)) {
    return res.status(400).json({ error: "יש להזין קוד בן 6 ספרות." });
  }

  if (!pending || pending.expiresAt < Date.now()) {
    pendingLogins.delete(loginToken);
    return res.status(401).json({ error: "הקוד פג תוקף. התחילו את הכניסה מחדש." });
  }

  pending.attempts += 1;
  if (pending.attempts > 5) {
    pendingLogins.delete(loginToken);
    return res.status(429).json({ error: "יותר מדי ניסיונות. התחילו את הכניסה מחדש." });
  }

  if (hmac(code) !== pending.codeHmac) {
    return res.status(401).json({ error: "קוד שגוי. נסו שוב." });
  }

  pendingLogins.delete(loginToken);

  const token = crypto.randomBytes(32).toString("hex");
  db.prepare("INSERT INTO sessions (session_hmac, client_hmac, expires_at) VALUES (?, ?, ?)").run(
    sessionHmac(token),
    pending.clientHmac,
    Date.now() + 2 * 60 * 60 * 1000
  );

  const cases = listClientCases(pending.clientHmac);

  res.setHeader(
    "Set-Cookie",
    "sid=" + token + "; HttpOnly; SameSite=Lax; Path=/; Max-Age=7200"
  );
  res.json({
    ok: true,
    cases: cases,
    office: OFFICE_CONTACT,
  });
});

app.get("/api/cases", function (req, res) {
  const key = getSessionClient(req);
  if (!key) {
    return res.status(401).json({ error: "יש להתחבר מחדש." });
  }

  const cases = listClientCases(key);
  if (cases.length === 0) {
    return res.status(404).json({ error: "לא נמצאו תיקים." });
  }

  res.json({
    cases: cases,
    office: OFFICE_CONTACT,
  });
});

app.get("/api/cases/:caseId", function (req, res) {
  const key = getSessionClient(req);
  if (!key) {
    return res.status(401).json({ error: "יש להתחבר מחדש." });
  }

  const row = db
    .prepare("SELECT * FROM cases WHERE case_id = ? AND client_hmac = ?")
    .get(req.params.caseId, key);

  if (!row) {
    return res.status(404).json({ error: "התיק לא נמצא." });
  }

  res.json({
    case: publicCase(row),
    office: OFFICE_CONTACT,
  });
});

app.post("/api/logout", function (req, res) {
  const token = parseCookies(req.headers.cookie).sid;
  if (token) {
    db.prepare("DELETE FROM sessions WHERE session_hmac = ?").run(sessionHmac(token));
  }

  res.setHeader("Set-Cookie", "sid=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0");
  res.json({ ok: true });
});

app.listen(PORT, function () {
  console.log("האתר רץ בכתובת http://127.0.0.1:" + PORT);
});
