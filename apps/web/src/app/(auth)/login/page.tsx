"use client";

import { PhoneFlow } from "@/features/auth/PhoneFlow";

/** B124: email + a 6-digit code (no SMS provider yet; Google sign-in after launch). */
export default function LoginPage() {
  return <PhoneFlow showDemos />;
}
