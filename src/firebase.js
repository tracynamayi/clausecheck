import { initializeApp } from "firebase/app";
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from "firebase/app-check";
import { getAI, getGenerativeModel, GoogleAIBackend, InferenceMode } from "firebase/ai";

const firebaseConfig = {
    apiKey: "AIzaSyCw4bu8ncgwNYaYAZPzwpRlw28Qz2Mw05Q",
    authDomain: "clinicalnote-3843a.firebaseapp.com",
    projectId: "clinicalnote-3843a",
    storageBucket: "clinicalnote-3843a.firebasestorage.app",
    messagingSenderId: "704964352476",
    appId: "1:704964352476:web:87536ece5fd81eaf5d5719"
};

const app = initializeApp(firebaseConfig);

// Debug token is for local development only and is never put in the code.
// Option A: set VITE_APPCHECK_DEBUG_TOKEN in .env.local
// Option B: leave it unset, run `npm run dev`, copy the token the browser console prints,
//           and register it in Firebase console > App Check > Manage debug tokens.
if (import.meta.env.DEV) {
  self.FIREBASE_APPCHECK_DEBUG_TOKEN = import.meta.env.VITE_APPCHECK_DEBUG_TOKEN || true;
}
initializeAppCheck(app, {
  provider: new ReCaptchaEnterpriseProvider("6LcM9TYuAAAAAGQshBFJwJmh0GBwfxqPryIwBlEq"),
  isTokenAutoRefreshEnabled: true,
});

const ai = getAI(app, { backend: new GoogleAIBackend() });

// Runs ONLY on the device. Throws an error if Gemini Nano isn't available.
export const localModel = getGenerativeModel(ai, {
  mode: InferenceMode.ONLY_ON_DEVICE,
  onDeviceParams: {
    createOptions: {
      expectedInputs: [{ type: "text", languages: ["en"] }],
      expectedOutputs: [{ type: "text", languages: ["en"] }],
    },
  },
});

// Runs ONLY in the cloud.
export const cloudModel = getGenerativeModel(ai, { mode: InferenceMode.ONLY_IN_CLOUD });