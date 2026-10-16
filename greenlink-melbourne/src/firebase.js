// For Firebase JS SDK v7.20.0 and later, measurementId is optional

import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyDG1iH5EynbD23PXfKZ3E_xeVr2c_Krs4U",
  authDomain: "greenlink-melbourne-a3-92680.firebaseapp.com",
  projectId: "greenlink-melbourne-a3-92680",
  storageBucket: "greenlink-melbourne-a3-92680.firebasestorage.app",
  messagingSenderId: "535315473018",
  appId: "1:535315473018:web:39f10bd85d806b3803d1c3",
  measurementId: "G-M8G3E5922K"
};
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

export { auth, db };