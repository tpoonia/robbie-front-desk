// Turns on two-step sign-in. Prints a secret to add to your authenticator app
// (Google Authenticator, 1Password, Authy...) and to .env.local.
import { randomBytes } from "node:crypto";
const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
let bits = 0, value = 0, secret = "";
for (const b of randomBytes(20)) { value = (value << 8) | b; bits += 8; while (bits >= 5) { secret += B32[(value >>> (bits - 5)) & 31]; bits -= 5; } }
const label = encodeURIComponent("Robbie & Co. Front Desk");
const uri = `otpauth://totp/${label}?secret=${secret}&issuer=${encodeURIComponent("Robbie & Co.")}&period=30&digits=6`;
console.log(`\n1. In your authenticator app, add an account by "setup key" and enter:\n\n     ${secret.match(/.{1,4}/g).join(" ")}\n\n   (or open this link on the phone that has the app: ${uri})\n`);
console.log(`2. Add this line to .env.local (and to Vercel's environment variables):\n\n     STAFF_TOTP_SECRET=${secret}\n`);
console.log("3. Restart the app. Sign-in now asks for the password and the 6-digit code.\n");
