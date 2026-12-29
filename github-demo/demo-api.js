// גרסת הדגמה בלבד: מחליף את השרת. כל הנתונים מומצאים, ושום פרט אינו נשמר או נשלח.
(function () {
  const OFFICE = {
    name: "אסרף סיני | משרד עורכי דין", phone: "0722498845", phoneDisplay: "072-2498845",
    whatsapp: "972722498845", address: "שלמה המלך 4, לוד", hoursDays: "ימים א׳–ה׳",
    officeHoursFrom: "9:00", officeHoursTo: "17:00", phoneHoursFrom: "13:00", phoneHoursTo: "17:00",
  };
  const POA = "ממתין ליפוי כוח חתום";
  const DOCS = "ממתין להשלמת מסמכים מהלקוח";
  const PAID = "התקבל תשלום מלא (סגור)";
  const row = function (n, statusText, updatedAt, statusNote) {
    return { caseId: "case-" + n, caseNumber: "2026-" + n, statusText: statusText, statusNote: statusNote || "", updatedAt: updatedAt };
  };
  const CLIENTS = {
    "123456782|0501111111": [row(1001, POA, "25.12.2026")],
    "222222226|0502222222": [
      row(2001, POA, "12.12.2026"),
      row(2002, DOCS, "14.12.2026"),
      row(2003, "הושלמו כל המסמכים", "16.12.2026"),
      row(2004, "נשלחה דרישה לצד ג ממתינים לתגובתם", "20.12.2026", "לצד ג יש עד 30 ימי עסקים לתגובה ראשונית ועד 90 יום לסילוק מלא של התיק"),
      row(2005, PAID, "18.12.2026"),
      row(2006, "ממתין להגשת תביעה משפטית", "24.12.2026"),
      row(2007, "תביעה הוגשה ממתינים למועד דיון", "27.12.2026"),
    ],
    "111111118|0503333333": [row(3001, PAID, "18.12.2026")],
  };
  let pending = null;
  let cases = null;

  function issue(key) {
    const code = String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000));
    pending = { key: key, code: code, expiresAt: Date.now() + 300000, attempts: 0 };
    return { loginToken: "demo", demoCode: code };
  }

  window.demoApi = async function (url, options) {
    const body = options && options.body ? JSON.parse(options.body) : {};
    if (url === "/api/office") return OFFICE;
    if (url === "/api/login") {
      const key = String(body.idNumber).padStart(9, "0") + "|" + body.phone;
      if (!Object.hasOwn(CLIENTS, key)) throw new Error("בהדגמה אפשר להיכנס רק עם נתוני ההדגמה שמופיעים למטה.");
      return issue(key);
    }
    if (url === "/api/resend") {
      if (!pending) throw new Error("יש להתחיל את הכניסה מחדש.");
      return issue(pending.key);
    }
    if (url === "/api/verify") {
      if (!pending || pending.expiresAt < Date.now()) { pending = null; throw new Error("הקוד פג תוקף. התחילו את הכניסה מחדש."); }
      pending.attempts += 1;
      if (pending.attempts > 5) { pending = null; throw new Error("יותר מדי ניסיונות. התחילו את הכניסה מחדש."); }
      if (body.code !== pending.code) throw new Error("קוד שגוי. נסו שוב.");
      cases = CLIENTS[pending.key];
      pending = null;
      return { ok: true, cases: cases, office: OFFICE };
    }
    if (url === "/api/cases") {
      if (!cases) throw new Error("יש להתחבר מחדש.");
      return { cases: cases, office: OFFICE };
    }
    if (url === "/api/logout") { cases = null; pending = null; return { ok: true }; }
    throw new Error("אירעה שגיאה. נסו שוב.");
  };
})();
