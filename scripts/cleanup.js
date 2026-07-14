const { initializeApp, cert } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");

// Service account credentials come from a GitHub Actions secret (see workflow file).
// Locally, you can instead set GOOGLE_APPLICATION_CREDENTIALS to a file path.
const serviceAccountJson = process.env.FIREBASE_SERVICE_ACCOUNT;
if (serviceAccountJson) {
  initializeApp({ credential: cert(JSON.parse(serviceAccountJson)) });
} else {
  initializeApp(); // falls back to GOOGLE_APPLICATION_CREDENTIALS env var
}

const db = getFirestore();
const GRACE_PERIOD_DAYS = 14;

async function cleanupExpiredListings() {
  const todayStr = new Date().toISOString().slice(0, 10);

  const snapshot = await db.collection("listings").where("dateTo", "<", todayStr).get();
  if (snapshot.empty) {
    console.log("No expired listings to clean up.");
    return;
  }

  const docs = snapshot.docs;
  const chunkSize = 450; // Firestore batch write limit is 500
  for (let i = 0; i < docs.length; i += chunkSize) {
    const batch = db.batch();
    docs.slice(i, i + chunkSize).forEach((doc) => batch.delete(doc.ref));
    await batch.commit();
  }
  console.log(`Deleted ${docs.length} expired listing(s).`);
}

async function cleanupOldEvents() {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - GRACE_PERIOD_DAYS);
  const cutoffStr = cutoff.toISOString().slice(0, 10);

  const eventsSnap = await db.collection("events").where("endDate", "<", cutoffStr).get();
  if (eventsSnap.empty) {
    console.log("No old events to clean up.");
    return;
  }

  for (const eventDoc of eventsSnap.docs) {
    const listingsSnap = await db.collection("listings").where("eventId", "==", eventDoc.id).get();
    const batch = db.batch();
    listingsSnap.forEach((doc) => batch.delete(doc.ref));
    batch.delete(eventDoc.ref);
    await batch.commit();
  }
  console.log(`Deleted ${eventsSnap.size} old event(s) and their remaining listings.`);
}

(async () => {
  try {
    await cleanupExpiredListings();
    await cleanupOldEvents();
    process.exit(0);
  } catch (err) {
    console.error("Cleanup failed:", err);
    process.exit(1);
  }
})();
