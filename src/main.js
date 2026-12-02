import "./style.css";
import { localModel } from "./firebase.js";
import { isOnDeviceAvailable, redactLocally, generateReviewInCloud, scanIdentifiers } from "./router.js";
import * as S from "./storage.js";
import { readContractFile } from "./readfile.js";

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
const SUB = {
  dashboard: "Your contracts stay private. Only de-identified text reaches the cloud.",
  new: "Your personal details are removed on your device first.",
  saved: "Stored only in this browser. Never uploaded.",
  settings: "Preferences, on-device AI and the routing log.",
};
// Synthetic sample contract (no real people).
const SAMPLE =
  "PAYMENT AND TREATMENT AGREEMENT. This agreement is between Sunrise Family Clinic (the Clinic) and Jane Wanjiru (the Patient), " +
  "ID 12345678, phone +254 712 345 678, of 12 Ngong Road. " +
  "1. The Patient pays a deposit of KES 20,000 before treatment starts. The deposit is non-refundable. " +
  "2. The Patient is responsible for all charges not covered by insurance, including any charges the insurer later rejects. " +
  "3. Appointments cancelled with less than 48 hours notice are charged at 50% of the fee. " +
  "4. This agreement renews automatically every 12 months unless the Patient gives 90 days written notice. " +
  "5. The Clinic may change its fees at any time by posting a notice at reception. " +
  "6. The Clinic's liability is limited to the fees paid in the last 3 months. " +
  "7. Any dispute will be settled by an arbitrator chosen by the Clinic. " +
  "8. The Clinic may share the Patient's records with its partners and affiliates. Signed on 02/12/2026.";
let draft = "", tab = "free";

const log = (m) => { S.addLog(m); renderLog(); };

// ---------- tabs ----------
const setTab = (t) => {
  tab = t;
  document.querySelectorAll(".tab").forEach((b) => b.classList.toggle("on", b.dataset.tab === t));
  ["free", "upload"].forEach((x) => ($("t-" + x).hidden = x !== t));
};
document.querySelectorAll(".tab").forEach((b) => (b.onclick = () => setTab(b.dataset.tab)));
const getRaw = () => $("raw").value.trim();

// ---------- navigation ----------
function show(v) {
  document.querySelectorAll(".view").forEach((s) => (s.hidden = s.id !== "view-" + v));
  document.querySelectorAll(".nav[data-view]").forEach((b) => b.classList.toggle("on", b.dataset.view === v));
  $("subtitle").textContent = SUB[v];
  if (v === "dashboard") renderDash();
  if (v === "saved") renderSaved();
  if (v === "settings") renderSettings();
}
document.querySelectorAll("[data-view]").forEach((b) => (b.onclick = () => show(b.dataset.view)));

// ---------- dashboard ----------
function renderDash() {
  const st = S.getStats(), notes = S.getNotes();
  $("sSaved").textContent = notes.length; $("sLocal").textContent = st.local; $("sCloud").textContent = st.cloud; $("sSent").textContent = st.sent;
  const box = $("recent"); box.replaceChildren();
  notes.slice(0, 3).forEach((n) => box.append(el("div", "row", `${n.contractType || "Review"} · ${new Date(n.createdAt).toLocaleString()}`)));
  if (!notes.length) box.append(el("p", "tiny", "No saved reviews yet."));
}

// ---------- new review flow ----------
$("sample").onclick = () => { $("pname").value = "Jane Wanjiru"; $("ctype").selectedIndex = 0; $("raw").value = SAMPLE; };
$("file").onchange = async (e) => {
  const f = e.target.files[0]; if (!f) return;
  $("msg").textContent = "Reading the file on your device…";
  try {
    const { text, truncated } = await readContractFile(f);
    $("raw").value = text; setTab("free");
    $("msg").textContent = truncated ? "⚠️ The file is long, so only the first part was loaded." : "";
    log(`Loaded a .${f.name.split(".").pop().toLowerCase()} file (read in the browser, not uploaded).`);
  } catch (err) {
    console.error(err);
    $("msg").textContent = err.message || "Could not read that file.";
  }
  e.target.value = "";
};

$("redactBtn").onclick = async () => {
  const raw = getRaw();
  if (!raw) { $("msg").textContent = "Paste or load a contract first."; return; }
  $("msg").textContent = "Working on your device…"; $("draftPanel").hidden = true;
  const { redacted, usedNano, ms } = await redactLocally(raw, $("pname").value, log);
  $("msg").textContent = usedNano ? "" : "⚠️ On-device AI was not used, so names and addresses may remain. Check the text carefully.";
  $("redacted").value = redacted; $("review").hidden = false;
  S.bumpStat("local"); log(`⚡ Redacted on-device in ${ms} ms (${usedNano ? "Gemini Nano" : "rules only"}).`);
  checkReview();
};
function checkReview() {
  const left = scanIdentifiers($("redacted").value).length;
  $("check").textContent = left
    ? `⛔ ${left} possible identifier(s) remain. Edit the text above to remove them.`
    : "✅ No emails, phone numbers, dates or ID numbers found. Names and addresses are not auto-checked, so read the text yourself before approving.";
  $("cloudBtn").disabled = left > 0;
}
$("redacted").oninput = checkReview;

$("cloudBtn").onclick = async () => {
  const text = $("redacted").value, left = scanIdentifiers(text).length;
  if (left) return;
  if (!navigator.onLine) { $("check").textContent = "You're offline. Reconnect to review in the cloud."; return; }
  $("draftPanel").hidden = false; $("draft").textContent = "Reviewing in the cloud…";
  try {
    const r = await generateReviewInCloud(text, $("ctype").value, log);
    draft = r.text; $("draft").textContent = draft; $("restore").checked = S.getSettings().restoreName; $("saveBtn").textContent = "Save on this device";
    S.bumpStat("cloud"); S.bumpStat("sent", left); log(`☁️ Cloud review ready in ${r.ms} ms.`);
  } catch (e) {
    console.error("CLOUD ERROR:", e); draft = "";
    $("draft").textContent = "Cloud unavailable. Your cleaned contract text is still safe on this device.";
    log("☁️ Cloud request failed. Nothing was saved.");
  }
};

// ---------- save + download (local only) ----------
const current = () => ({ id: Date.now().toString(), createdAt: new Date().toISOString(), patientName: $("pname").value.trim(), contractType: $("ctype").value, draft });
function download(n, withName) {
  const body = withName && n.patientName ? n.draft.replaceAll("[YOU]", n.patientName) : n.draft;
  const text = `ClauseCheck review, ${new Date(n.createdAt).toLocaleString()}\nGeneral information only. Not legal or medical advice. Ask a qualified lawyer about important contracts.\n\n${body}\n`;
  const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
  const a = el("a"); a.href = url; a.download = `clausecheck-${n.createdAt.slice(0, 10)}-${n.id.slice(-4)}.txt`; a.click(); URL.revokeObjectURL(url);
  log("Downloaded a review to this computer. Nothing was uploaded.");
}
$("saveBtn").onclick = () => { if (!draft) return; S.addNote(current()); $("saveBtn").textContent = "Saved ✓"; log("💾 Review saved on this device only."); };
$("dlBtn").onclick = () => { if (draft) download(current(), $("restore").checked); };

function renderSaved() {
  const box = $("savedList"); box.replaceChildren();
  const notes = S.getNotes();
  if (!notes.length) box.append(el("div", "panel", "No saved reviews yet."));
  notes.forEach((n) => {
    const p = el("div", "panel"); p.append(el("h3", "", `${n.contractType || "Review"} · ${new Date(n.createdAt).toLocaleString()}`));
    const pre = el("pre", "", n.draft); pre.hidden = true;
    const v = el("button", "soft", "View"); v.onclick = () => (pre.hidden = !pre.hidden);
    const d = el("button", "soft", "Download"); d.onclick = () => download(n, S.getSettings().restoreName);
    const x = el("button", "soft", "Delete"); x.onclick = () => { S.deleteNote(n.id); renderSaved(); };
    p.append(v, d, x, pre); box.append(p);
  });
}

// ---------- settings ----------
function renderSettings() {
  const s = S.getSettings(); $("dname").value = s.displayName; $("restoreDefault").checked = s.restoreName; renderLog(); refreshStatus();
}
function renderLog() {
  const ul = $("logList"); ul.replaceChildren();
  const items = S.getLog(); if (!items.length) ul.append(el("li", "", "No activity yet."));
  items.forEach(({ t, msg }) => ul.append(el("li", "", `${new Date(t).toLocaleTimeString()}  ${msg}`)));
}
$("saveName").onclick = () => { S.saveSettings({ ...S.getSettings(), displayName: $("dname").value.trim() }); greet(); };
$("restoreDefault").onchange = (e) => S.saveSettings({ ...S.getSettings(), restoreName: e.target.checked });
$("delNotes").onclick = () => { if (confirm("Delete all saved reviews from this browser?")) { S.clearNotes(); log("All saved reviews deleted from this device."); } };
$("clearLog").onclick = () => { S.clearLog(); renderLog(); };

async function refreshStatus() {
  const ok = await isOnDeviceAvailable();
  const t = ok ? "⚡ On-device AI ready" : "On-device AI not ready (rules-only redaction)";
  $("chip").textContent = t; $("status").textContent = t; $("chip").classList.toggle("ok", ok);
}
$("enableBtn").onclick = () => {
  localModel.initializeDeviceModel((p) => { $("status").textContent = `Downloading model… ${Math.round(p * 100)}%`; });
  setTimeout(refreshStatus, 1500);
};

// ---------- guest session + network ----------
const greet = () => { const h = new Date().getHours(); $("greeting").textContent = `Good ${h < 12 ? "morning" : h < 18 ? "afternoon" : "evening"}, ${S.getSettings().displayName || "Guest"}`; };
function enter() { $("welcome").hidden = true; $("app").hidden = false; greet(); show("dashboard"); refreshStatus(); }
$("guestBtn").onclick = () => { const n = $("guestName").value.trim(); if (n) S.saveSettings({ ...S.getSettings(), displayName: n }); S.setGuest(true); enter(); };
$("exitBtn").onclick = () => { S.setGuest(false); location.reload(); };
const net = () => { $("offline").hidden = navigator.onLine; };
addEventListener("online", net); addEventListener("offline", net); net();
if (S.isGuest()) enter();