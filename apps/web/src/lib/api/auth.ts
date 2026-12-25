"use client";

// /auth/*, /users/me, notifications.

import type { Lang } from "../i18n";
import { read, write, net } from "./db";
import { requireUser, purgeChild } from "./guards";
import { sel } from "./selectors";
import { ApiError, DEMO_EMAILS, PRIVACY_VERSION, id, iso, OTP_MAX_TRIES, OTP_RESEND_MS } from "./schema";
import type { User } from "../types";

/** "+998 90 123-45-67", "90 123 45 67" → "+998901234567"; null when it isn't an Uzbek mobile number. */
export function normalizePhone(raw: string): string | null {
  const d = raw.replace(/\D/g, "");
  const local = d.length === 12 && d.startsWith("998") ? d.slice(3) : d;
  return /^\d{9}$/.test(local) ? `+998${local}` : null;
}
/** " Name@Example.COM " → "name@example.com"; null when it does not look like an email (same rule as the server). */
export function normalizeEmail(raw: string): string | null {
  const email = raw.trim().toLowerCase();
  return email.length <= 254 && /^[^@\s]{1,64}@[^@\s]+\.[^@\s]{2,}$/.test(email) ? email : null;
}
const OTP_TTL_MS = 5 * 60_000;

/** POST /auth/telegram/finish (B168): signed in, or "this Telegram has no account yet: new, or link to an email?". */
export type TelegramFinished = { needsChoice: true; name: string } | { needsChoice?: false; user: User; isNew: boolean };

export const authApi = {
  /** GET /auth/methods (B168, B231) — which sign-in buttons to show. The demo signs in by email only. */
  async authMethods(): Promise<{ email: boolean; telegram: boolean; google: boolean }> {
    return { email: true, telegram: false, google: false };
  },
  /** Live only (B231): the demo has no Google button. */
  async googleFinish(_ticket: string, _lang: Lang): Promise<{ user: User; isNew: boolean }> {
    throw new ApiError("not_available");
  },
  /** Live only (B168): the demo has no Telegram button. */
  async telegramFinish(_ticket: string, _lang: Lang, _opts?: { create?: boolean; invite?: string | null }): Promise<TelegramFinished> {
    throw new ApiError("not_available");
  },
  /** Live only (B168): DELETE /auth/telegram. */
  async unlinkTelegram(): Promise<boolean> {
    throw new ApiError("not_available");
  },
  /** POST /auth/email/start — sends a 6-digit code by email (B124). Mock: the code comes back so the demo can show it. */
  async requestCode(rawEmail: string, _uiLang?: Lang) {
    const email = normalizeEmail(rawEmail);
    if (!email) throw new ApiError("invalid_email");
    const prev = read().otp.find((o) => o.to === email);
    const demo = (Object.values(DEMO_EMAILS) as string[]).includes(email); // mock: demo buttons can sign in again at once
    if (prev && !demo && Date.now() - prev.sentAt < OTP_RESEND_MS) throw new ApiError("code_too_soon");
    const code = String(Math.floor(100000 + Math.random() * 900000));
    write((db) => {
      db.otp = db.otp.filter((o) => o.to !== email).concat({ to: email, code, sentAt: Date.now(), tries: 0 });
    });
    return net({ email, resendAfterMs: OTP_RESEND_MS, demoCode: code }, 300);
  },
  /** POST /auth/email/verify — signs in, or creates a parent account the first time this email is used. A new
   * email a parent invited as a therapist, or one opening an unused therapist link (`invite`), becomes a therapist. */
  async verifyCode(rawEmail: string, code: string, uiLang: Lang, invite?: string) {
    const email = normalizeEmail(rawEmail);
    const otp = read().otp.find((o) => o.to === email);
    if (!email || !otp) throw new ApiError("code_expired");
    if (Date.now() - otp.sentAt > OTP_TTL_MS) throw new ApiError("code_expired");
    if (otp.tries >= OTP_MAX_TRIES) throw new ApiError("too_many_tries");
    if (otp.code !== code.trim()) {
      write((db) => {
        db.otp.find((o) => o.to === email)!.tries++;
      });
      throw await net(new ApiError("invalid_code"), 300);
    }
    let user = read().users.find((u) => u.email === email);
    if (user?.status === "disabled") throw new ApiError("account_disabled");
    const isNew = !user;
    const invited = read().careLinks.some((l) => l.status === "invited" && (l.email === email || (!!invite && l.code === invite.trim().toUpperCase())));
    user ??= { id: id(), name: "", role: invited ? "therapist" : "parent", status: "active", uiLang, email, createdAt: iso() };
    const u = user;
    write((db) => {
      db.otp = db.otp.filter((o) => o.to !== email);
      if (isNew) {
        db.users.push(u);
      }
      db.auth.userId = u.id;
    });
    return net({ user: u, isNew });
  },
  /** Live only: demo admins have no authenticator (the server asks for it, A13.1). */
  async verifySecondStep(_code: string): Promise<User> {
    throw new ApiError("second_step_not_set");
  },
  /** PATCH /users/me/signup — basic consent, city and district (spec §4: required before anything else). */
  async completeSignup(input: { name: string; region: string; district: string; consent: boolean; ref?: string | null }) {
    const u = requireUser();
    if (!input.consent) throw new ApiError("consent_required");
    write((db) => {
      const me = db.users.find((x) => x.id === u.id)!;
      me.name = input.name.trim() || me.name;
      me.district = { region: input.region, district: input.district };
      me.consentVersion = PRIVACY_VERSION;
      me.signedUpAt ??= iso();
      // B113: the first known centre code wins; unknown codes are ignored.
      const code = input.ref?.trim().toLowerCase();
      if (!me.ref && code && db.centerLinks?.some((l) => l.code === code)) me.ref = code;
    });
    return net(true);
  },
  /** POST /auth/logout */
  async logout() {
    write((db) => {
      db.auth = { userId: null, child: null };
    });
    return net(true);
  },
  /** POST /me/logout-all — every device signs out (mock: this one). */
  async logoutAll() {
    return authApi.logout();
  },
  /** PATCH /users/me */
  async updateMe(patch: Partial<Pick<User, "name" | "uiLang">> & { region?: string }) {
    const u = requireUser();
    const { region, ...rest } = patch;
    write((db) => {
      const me = Object.assign(db.users.find((x) => x.id === u.id)!, rest);
      if (region) me.district = { region, district: me.district?.region === region ? me.district.district : "" }; // B113
    });
    return net(true);
  },
  /** DELETE /me — deletes the account, the family it owns and that family's children (A12.2). */
  async deleteMe() {
    const u = requireUser();
    write((db) => {
      const family = sel.ownFamily(db, u.id);
      db.children.filter((c) => c.familyId !== null && c.familyId === family).forEach((c) => purgeChild(db, c.id));
      db.familyMembers = db.familyMembers.filter((m) => m.userId !== u.id && m.familyId !== family);
      db.users = db.users.filter((x) => x.id !== u.id);
      db.auth = { userId: null, child: null };
    });
    return net(true);
  },

  // ------------------------------------------------------------ notifications
  async markRead(notificationId?: string) {
    const u = requireUser();
    write((db) => db.notifications.forEach((n) => {
      if (n.userId === u.id && (!notificationId || n.id === notificationId)) n.read = true;
    }));
    return net(true, 0);
  },
};
