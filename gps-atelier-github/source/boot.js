// ===================== DÉMARRAGE : document du plan (import / export / sauvegarde) =====================
// Le plan n'est jamais dans le code : il vient d'un « document » (.gpsatelier) importé sur ce PC.
const EMBEDDED_PKG = __EMBEDDED__;
const LSK = {points:"gps-atelier-points-v2", zones:"gps-atelier-zones-v1", passages:"gps-atelier-passages-v1", blocks:"gps-atelier-blocages-v1", mroutes:"gps-atelier-trajets-v1", ov:"gps-atelier-calque-v2"};
const $b = id => document.getElementById(id);
const idb = {
  db: null,
  open() { return this.db ? Promise.resolve(this.db) : new Promise((res, rej) => {
    const r = indexedDB.open("gps-atelier", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("kv");
    r.onsuccess = () => { this.db = r.result; res(r.result); };
    r.onerror = () => rej(r.error); }); },
  async get(k) { const db = await this.open(); return new Promise((res, rej) => { const q = db.transaction("kv").objectStore("kv").get(k); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); },
  async set(k, v) { const db = await this.open(); return new Promise((res, rej) => { const t = db.transaction("kv", "readwrite"); t.objectStore("kv").put(v, k); t.oncomplete = () => res(); t.onerror = () => rej(t.error); }); },
  async del(k) { const db = await this.open(); return new Promise((res, rej) => { const t = db.transaction("kv", "readwrite"); t.objectStore("kv").delete(k); t.oncomplete = () => res(); t.onerror = () => rej(t.error); }); }
};
const lsGet = k => { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; };
const docFb = (m, bad) => { const f = $b("doc-fb"); f.textContent = m; f.className = "text-xs " + (bad ? "text-rose-300" : "text-emerald-400"); };
const DATA_IMG = /^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/=]+$/;

function validBase(b, imported) {
  if (!b || !(b.W > 0) || !(b.H > 0) || !b.img || !b.grid_p || !b.grid_e) return false;
  if (!Array.isArray(b.points) || !Array.isArray(b.envelope) || !Array.isArray(b.zones) || !Array.isArray(b.arrows)) return false;
  for (const k of ["sobre", "detail", "structure"]) { const v = b.img[k]; if (v == null) continue;
    if (typeof v !== "string") return false; if (imported && !DATA_IMG.test(v)) return false; }
  return typeof b.img.sobre === "string";
}
async function download(name, text) {
  // Dans Claude, le téléchargement passe par la permission « downloads » ; ailleurs (GitHub, PC), par un lien classique.
  if (window.claude && typeof window.claude.use === "function") {
    const dl = await window.claude.use("downloads").catch(() => null);
    if (dl) { await dl.save({filename: name, data: text}); return; }
  }
  const blob = new Blob([text], {type: "application/json"}), a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
}
async function asDataURL(src) {
  if (!src || src.startsWith("data:")) return src;
  const blob = await (await fetch(src)).blob();
  return new Promise(res => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(blob); });
}
function mergeByUid(local, incoming, withIds) {
  const out = local.map(x => ({...x})), idx = new Map(out.map((x, i) => [x.uid, i]));
  let next = out.reduce((m, x) => Math.max(m, +x.id || 0), 0);
  for (const x of incoming) {
    if (!x || !x.uid) continue;
    if (idx.has(x.uid)) { const i = idx.get(x.uid); out[i] = {...x, id: out[i].id}; }
    else { const y = {...x}; if (withIds) y.id = ++next; out.push(y); idx.set(y.uid, out.length - 1); }
  }
  return out;
}
function applyData(d, mode) {
  const rep = mode === "replace";
  if (Array.isArray(d.points) && d.points.length) { const l = lsGet(LSK.points); lsSet(LSK.points, rep || !Array.isArray(l) ? d.points : mergeByUid(l, d.points, true)); }
  if (Array.isArray(d.zones)) { const l = lsGet(LSK.zones); lsSet(LSK.zones, rep || !Array.isArray(l) ? d.zones : mergeByUid(l, d.zones, false)); }
  if (Array.isArray(d.passages)) { const l = lsGet(LSK.passages);
    if (rep || !Array.isArray(l)) lsSet(LSK.passages, d.passages);
    else { const seen = new Set(l.map(p => JSON.stringify(p))); lsSet(LSK.passages, l.concat(d.passages.filter(p => !seen.has(JSON.stringify(p))))); } }
  if (Array.isArray(d.blocks)) { const l = lsGet(LSK.blocks);
    if (rep || !Array.isArray(l)) lsSet(LSK.blocks, d.blocks);
    else { const seen = new Set(l.map(p => JSON.stringify(p))); lsSet(LSK.blocks, l.concat(d.blocks.filter(p => !seen.has(JSON.stringify(p))))); } }
  if (d.mroutes && typeof d.mroutes === "object" && !Array.isArray(d.mroutes)) { const l = lsGet(LSK.mroutes);
    lsSet(LSK.mroutes, rep || !l || typeof l !== "object" ? d.mroutes : {...l, ...d.mroutes}); }
  if (d.ov && (rep || !lsGet(LSK.ov))) lsSet(LSK.ov, d.ov);
}
async function importDoc(file) {
  if (!file) return;
  let d; try { d = JSON.parse(await file.text()); } catch (e) { docFb("Fichier illisible : ce n'est pas un document GPS Atelier.", true); return; }
  if (!d || d.app !== "gps-atelier") { docFb("Ce fichier n'est pas un document GPS Atelier.", true); return; }
  let mode = (document.querySelector("[name=doc-mode]:checked") || {}).value || "merge";
  if (d.base && d.base.readonly) mode = "replace";
  try {
    if (d.base) {
      if (!validBase(d.base, true)) { docFb("Document du plan incomplet ou abîmé.", true); return; }
      await idb.set("base", d.base);
      if (mode === "replace") Object.values(LSK).forEach(k => { try { localStorage.removeItem(k); } catch (e) {} });
    } else {
      let has = null; try { has = await idb.get("base"); } catch (e) {}
      if (!has && !EMBEDDED_PKG) { docFb("Ce fichier contient seulement des modifications. Importez d'abord le document du plan.", true); return; }
      if ((has || EMBEDDED_PKG).readonly) { docFb("Plan en lecture seule : impossible d'ajouter des modifications. Demandez un nouveau document du plan.", true); return; }
    }
    if (d.data) applyData(d.data, mode);
    docFb(d.base ? "Plan importé ! Ouverture…" : "Modifications ajoutées ! Rechargement…");
    setTimeout(() => location.reload(), 700);
  } catch (e) { docFb("Impossible d'enregistrer sur ce PC (stockage du navigateur bloqué ?).", true); }
}
async function currentBase() { let b = null; try { b = await idb.get("base"); } catch (e) {} return b || EMBEDDED_PKG; }
function currentData() { return window.__gpsState ? window.__gpsState() : {points: lsGet(LSK.points) || [], zones: lsGet(LSK.zones) || [], passages: lsGet(LSK.passages) || [], blocks: lsGet(LSK.blocks) || [], mroutes: lsGet(LSK.mroutes) || {}, ov: lsGet(LSK.ov)}; }
async function exportDoc(withPlan, readonly) {
  const base = await currentBase();
  if (!base) { docFb("Aucun plan chargé sur ce PC.", true); return; }
  if (base.readonly) { docFb("Document en lecture seule : export impossible.", true); return; }
  const out = {app: "gps-atelier", v: 1, kind: readonly ? "lecture" : withPlan ? "plan" : "modifs", created: new Date().toISOString(), data: currentData()};
  if (withPlan) { docFb("Préparation du fichier…");
    const img = {}; for (const k of Object.keys(base.img || {})) img[k] = await asDataURL(base.img[k]);
    out.base = {...base, img}; if (readonly) out.base.readonly = true; else delete out.base.readonly; }
  const label = readonly ? "lecture-seule" : withPlan ? "plan-complet" : "modifications";
  try { await download(`GPS-Atelier-${label}-${today()}.gpsatelier`, JSON.stringify(out)); }
  catch (e) { docFb("Téléchargement annulé ou impossible.", true); return; }
  if (readonly) { docFb("Fichier « lecture seule » téléchargé : donnez-le à vos collègues, ils pourront consulter sans rien modifier."); return; }
  docFb(withPlan ? "Fichier « plan complet » téléchargé : gardez-le pour vous ou donnez-le à un collègue." : "Fichier « modifications » téléchargé : envoyez-le à un collègue, il l'importera chez lui.");
}
let delArmDoc = false;
async function deletePlan() {
  if (!delArmDoc) { delArmDoc = true; $b("doc-del").textContent = "Confirmer : tout effacer de ce PC (exportez avant !)"; return; }
  try { await idb.del("base"); } catch (e) {}
  Object.values(LSK).forEach(k => { try { localStorage.removeItem(k); } catch (e) {} });
  docFb("Plan et données effacés de ce PC."); setTimeout(() => location.reload(), 700);
}

// --- boutons communs (marchent même sans plan) ---
$b("btn-csv").addEventListener("click", () => $b("csv-modal").classList.remove("hidden"));
document.querySelectorAll(".m-close").forEach(b => b.addEventListener("click", () => $b("csv-modal").classList.add("hidden")));
$b("doc-file").addEventListener("change", e => { importDoc(e.target.files[0]); e.target.value = ""; });
$b("empty-file").addEventListener("change", e => { importDoc(e.target.files[0]); e.target.value = ""; });
$b("doc-exp-full").addEventListener("click", () => exportDoc(true));
$b("doc-exp-mod").addEventListener("click", () => exportDoc(false));
$b("doc-exp-ro").addEventListener("click", () => exportDoc(true, true));
$b("doc-del").addEventListener("click", deletePlan);
{ const m = document.querySelector("main");
  m.addEventListener("dragover", e => { e.preventDefault(); });
  m.addEventListener("drop", e => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) importDoc(f); }); }

(async () => {
  const base = await currentBase();
  if (base && validBase(base, false)) {
    $b("empty").remove();
    if (base.readonly) { ["doc-modes", "doc-exports"].forEach(id => $b(id).classList.add("hidden")); $b("doc-ro-note").classList.remove("hidden"); }
    try { startApp(base); }
    catch (e) { console.error(e); docFb("Erreur au chargement du plan.", true); }
  } else {
    $b("empty").classList.remove("hidden");
    const l = $b("loading"); if (l) l.remove();
    $b("count").textContent = "Aucun plan chargé";
    ["doc-exp-full", "doc-exp-mod", "doc-exp-ro", "doc-del"].forEach(id => { $b(id).disabled = true; $b(id).classList.add("opacity-40"); });
  }
})();
