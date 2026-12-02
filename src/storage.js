const K = { notes: "clinicnote.notes", log: "clinicnote.log", stats: "clinicnote.stats", settings: "clinicnote.settings" };
const read = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { console.error("Storage error", e); } };

export const getNotes = () => read(K.notes, []);
export const addNote = (n) => write(K.notes, [n, ...getNotes()]);
export const deleteNote = (id) => write(K.notes, getNotes().filter((n) => n.id !== id));
export const clearNotes = () => write(K.notes, []);

export const getLog = () => read(K.log, []);
export const addLog = (msg) => write(K.log, [{ t: new Date().toISOString(), msg }, ...getLog()].slice(0, 200));
export const clearLog = () => write(K.log, []);

export const getStats = () => read(K.stats, { local: 0, cloud: 0, sent: 0 });
export const bumpStat = (name, n = 1) => { const s = getStats(); s[name] += n; write(K.stats, s); };

export const getSettings = () => ({ displayName: "", restoreName: true, ...read(K.settings, {}) });
export const saveSettings = (s) => write(K.settings, s);

export const isGuest = () => sessionStorage.getItem("clinicnote.guest") === "1";
export const setGuest = (on) => (on ? sessionStorage.setItem("clinicnote.guest", "1") : sessionStorage.removeItem("clinicnote.guest"));
