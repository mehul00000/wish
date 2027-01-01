// Firebase Firestore real-time backend adapter for New Year Wish 2027
// Automatically activates when valid credentials exist in firebase-config.js.

const cfg = window.FIREBASE_CONFIG || {};
const isConfigured = Boolean(cfg.apiKey && cfg.projectId && cfg.appId);

const noop = async () => null;
const backend = {
  enabled: false,
  ready: Promise.resolve(false),
  createVisitor: noop,
  updateVisitor: noop,
  deleteVisitor: noop,
  clearAllVisitors: noop,
  subscribeVisitors: () => () => {},
  saveEnvelope: noop,
  resetEnvelope: noop,
  subscribeEnvelope: () => () => {}
};

window.NY_FIREBASE = backend;

if (isConfigured) {
  backend.ready = (async () => {
    try {
      const [{ initializeApp }, firestore] = await Promise.all([
        import("https://www.gstatic.com/firebasejs/11.1.0/firebase-app.js"),
        import("https://www.gstatic.com/firebasejs/11.1.0/firebase-firestore.js")
      ]);

      const {
        getFirestore,
        collection,
        doc,
        setDoc,
        updateDoc,
        deleteDoc,
        getDocs,
        writeBatch,
        onSnapshot,
        query,
        orderBy
      } = firestore;

      const app = initializeApp(cfg);
      const db = getFirestore(app);
      const visitorsCol = collection(db, "visitors");
      const envelopeDoc = doc(db, "config", "envelope");

      backend.enabled = true;

      backend.createVisitor = async (entry) => {
        await setDoc(doc(db, "visitors", entry.id), entry);
      };

      backend.updateVisitor = async (id, patch) => {
        if (!id) return;
        await updateDoc(doc(db, "visitors", id), {
          ...patch,
          updatedAt: new Date().toISOString()
        });
      };

      backend.deleteVisitor = async (id) => {
        if (!id) return;
        await deleteDoc(doc(db, "visitors", id));
      };

      backend.clearAllVisitors = async () => {
        const snap = await getDocs(visitorsCol);
        const batch = writeBatch(db);
        snap.forEach((d) => batch.delete(d.ref));
        await batch.commit();
      };

      backend.subscribeVisitors = (onData, onError) => {
        const q = query(visitorsCol, orderBy("createdAt", "desc"));
        return onSnapshot(
          q,
          (snap) => {
            const rows = [];
            snap.forEach((d) => rows.push({ id: d.id, ...d.data() }));
            onData(rows);
          },
          (err) => {
            console.error("Firestore visitors listener error:", err);
            if (onError) onError(err);
          }
        );
      };

      backend.saveEnvelope = async (envelopeCfg) => {
        await setDoc(envelopeDoc, {
          ...envelopeCfg,
          updatedAt: new Date().toISOString()
        });
      };

      backend.resetEnvelope = async (defaultCfg) => {
        await setDoc(envelopeDoc, {
          ...defaultCfg,
          updatedAt: new Date().toISOString()
        });
      };

      backend.subscribeEnvelope = (onData, onError) => {
        return onSnapshot(
          envelopeDoc,
          (snap) => {
            if (snap.exists()) {
              onData(snap.data());
            }
          },
          (err) => {
            console.error("Firestore envelope listener error:", err);
            if (onError) onError(err);
          }
        );
      };

      window.dispatchEvent(new CustomEvent("ny-firebase-ready", { detail: { enabled: true } }));
      return true;
    } catch (err) {
      console.error("Failed to initialize Firebase:", err);
      window.dispatchEvent(new CustomEvent("ny-firebase-ready", { detail: { enabled: false, error: err } }));
      return false;
    }
  })();
} else {
  window.dispatchEvent(new CustomEvent("ny-firebase-ready", { detail: { enabled: false } }));
}
