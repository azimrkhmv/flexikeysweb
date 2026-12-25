"use client";

import { PhoneFlow } from "@/features/auth/PhoneFlow";
import { LIVE } from "@/lib/api";

/** B124: email + a 6-digit code (no SMS provider yet; Google and Telegram: features/auth). The demo accounts exist only in
 * the demo (mock mode); on the real site they would ask the server for a code to an address nobody owns (B145).
 * In the demo too no page lists them: /login?demo signs in to one at once (Bekzod, 23 Dec 2026). */
export default function LoginPage() {
  return <PhoneFlow demos={!LIVE} />;
}
