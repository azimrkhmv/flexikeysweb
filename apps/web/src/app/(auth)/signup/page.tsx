"use client";

import { PhoneFlow } from "@/features/auth/PhoneFlow";

/** B124: email + code for everyone; the details step (consent, district) follows a new email. */
export default function SignupPage() {
  return <PhoneFlow />;
}
