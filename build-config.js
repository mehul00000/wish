// Generates firebase-config.js at build time from Vercel Environment Variables
// so no API keys or Firebase project identifiers are committed to GitHub.
const fs = require("fs");
const path = require("path");

const config = {
  apiKey: process.env.FIREBASE_API_KEY || "",
  authDomain: process.env.FIREBASE_AUTH_DOMAIN || "",
  projectId: process.env.FIREBASE_PROJECT_ID || "",
  storageBucket: process.env.FIREBASE_STORAGE_BUCKET || "",
  messagingSenderId: process.env.FIREBASE_MESSAGING_SENDER_ID || "",
  appId: process.env.FIREBASE_APP_ID || ""
};

const out = `// Auto-generated at build time by build-config.js
window.FIREBASE_CONFIG = ${JSON.stringify(config, null, 2)};
`;

fs.writeFileSync(path.join(__dirname, "firebase-config.js"), out, "utf8");
console.log(
  config.apiKey && config.projectId && config.appId
    ? "firebase-config.js generated with Firebase credentials from environment variables."
    : "firebase-config.js generated in Local Mode (missing FIREBASE_* environment variables)."
);
