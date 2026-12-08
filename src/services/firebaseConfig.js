import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';

// COLE AQUI O OBJETO QUE ESTÁ NA TELA DO SEU NAVEGADOR:
const firebaseConfig = {
    apiKey: "AIzaSyCcJycYCLNAv7i3ahP7cMC-Gaqws2ayuR0",
    authDomain: "barberflow-app-a520e.firebaseapp.com",
    projectId: "barberflow-app-a520e",
    storageBucket: "barberflow-app-a520e.firebasestorage.app",
    messagingSenderId: "957409014336",
    appId: "1:957409014336:web:e97a094defc3120e1265a5"
};

// Inicializa o Firebase
const app = initializeApp(firebaseConfig);

// Inicializa e exporta o banco Firestore
export const db = getFirestore(app);