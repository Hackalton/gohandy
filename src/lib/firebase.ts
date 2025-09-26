
import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import { getFirestore, Firestore } from 'firebase/firestore';
import { getStorage, FirebaseStorage } from 'firebase/storage'; // Import Firebase Storage
// import { getAuth } from 'firebase/auth'; // Uncomment if you use Firebase Authentication

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

let app: FirebaseApp;
let db: Firestore;
let storage: FirebaseStorage; // Declare storage
// let auth: Auth; // Uncomment if you use Firebase Authentication

if (typeof window !== 'undefined' && !getApps().length) {
  app = initializeApp(firebaseConfig);
  db = getFirestore(app);
  storage = getStorage(app); // Initialize storage
  // auth = getAuth(app); // Uncomment if you use Firebase Authentication
} else if (typeof window !== 'undefined') {
  app = getApp();
  db = getFirestore(app);
  storage = getStorage(app); // Initialize storage
  // auth = getAuth(app); // Uncomment if you use Firebase Authentication
} else {
  // Handle server-side initialization if needed, or ensure this only runs client-side.
  if (!getApps().length) {
    app = initializeApp(firebaseConfig);
  } else {
    app = getApp();
  }
  db = getFirestore(app);
  storage = getStorage(app); // Initialize storage even for server-side context if needed, though uploads are client-side
}


export { db, storage /*, auth */ }; // Export storage
