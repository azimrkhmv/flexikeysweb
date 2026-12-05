import { sel } from "@/lib/api/selectors";
import type { Role, User } from "@/lib/types";

/**
 * Where a dashboard area sends this person instead of showing it, or null when they may see it. UX only: the server
 * enforces the real rules. An admin who has not entered the authenticator code yet goes back to the login page,
 * which opens on that step (it reads `needsSecondStep`); the server refuses every admin call until then (403).
 */
export function gateRedirect(me: User | null | undefined, roles: Role[], path: string, childMode: boolean): string | null {
  if (childMode) return "/play";
  const login = `/login?next=${encodeURIComponent(path)}`;
  if (!me) return login;
  if (me.needsSecondStep) return login;
  if (!roles.includes(me.role)) return `/${me.role}`; // homeFor (components/brand)
  if (sel.needsSignup(me)) return "/signup"; // sign-up not finished (consent, district)
  return null;
}
