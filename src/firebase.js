import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyAJ6dCl0dzBQJuTbgqd6iMwlqcorAU3L7w",
  authDomain: "snake-game-2ac31.firebaseapp.com",
  projectId: "snake-game-2ac31",
  storageBucket: "snake-game-2ac31.firebasestorage.app",
  messagingSenderId: "368686182834",
  appId: "1:368686182834:web:fedbe3f5fd74fdc69134ab",
  measurementId: "G-008RZP5VWB"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
