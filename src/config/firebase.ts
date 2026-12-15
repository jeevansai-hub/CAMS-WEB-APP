import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

const firebaseConfig = {
  apiKey: 'AIzaSyDV9Wow_7rI_QjHL-UfW8u2JGX6uDWTp2E',
  authDomain: 'cams-2f532.firebaseapp.com',
  projectId: 'cams-2f532',
  storageBucket: 'cams-2f532.firebasestorage.app',
  messagingSenderId: '650107744949',
  appId: '1:650107744949:web:42c7730dba6127b4ed04fc',
};

export const firebaseApp =
  getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

export const firebaseAuth = getAuth(firebaseApp);
export const firestoreDb = getFirestore(firebaseApp);
export const firebaseStorage = getStorage(firebaseApp);
