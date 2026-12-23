"use client";

// /children/* — consent-first creation, edit, export, delete, consent changes.

import { read, write, net } from "./db";
import { requireUser, requireChildAccess, audit, childRows, purgeChild, FAMILY } from "./guards";
import { ApiError, CONSENT_VERSION, DAY, id, iso, MAX_HELPERS, type DB } from "./schema";
import { normalizeEmail } from "./auth";
import { sel } from "./selectors";
import { accessFromCheck, type AccessSettings } from "../playcheck";
import { isHealthQuestion } from "@/content/questionnaire";
import type { Child, ChildSupport, ConsentScope, Note } from "../types";

/** The family this person owns; 403 owner_only for anyone else (a helper too). */
function ownFamilyOrThrow(userId: string) {
  const familyId = sel.ownFamily(read(), userId);
  if (!familyId) throw new ApiError("owner_only");
  return familyId;
}

export const childrenApi = {
  // ------------------------------------------------------------ helpers (A8.4): one second adult per family
  /** POST /family/helpers — the owner invites a second adult by email (B124). */
  async inviteHelper(contact: string) {
    const user = requireUser(["parent"]);
    const familyId = ownFamilyOrThrow(user.id);
    const email = normalizeEmail(contact);
    if (!email) throw new ApiError("invalid_email");
    const db = read();
    if (sel.helpers(db, familyId).helpers.length >= MAX_HELPERS) throw new ApiError("too_many_helpers");
    const person = db.users.find((u) => u.email === email);
    if (person && person.role !== "parent") throw new ApiError("not_a_parent");
    if (person && db.familyMembers.some((m) => m.familyId === familyId && m.userId === person.id)) throw new ApiError("already_member");
    if (sel.helpers(db, familyId).invites.some((i) => i.email === email)) throw new ApiError("already_invited");
    const invite: DB["helperInvites"][number] = { id: id(), familyId, email, at: iso(Date.now() + 7 * DAY) };
    write((d) => {
      d.helperInvites.push(invite);
      audit(d, user.id, "family.helper_invited", familyId);
    });
    return net(invite);
  },
  /** DELETE /family/helpers/{user_id} — access to the family's children ends at once. */
  async removeHelper(userId: string) {
    const user = requireUser(["parent"]);
    const familyId = ownFamilyOrThrow(user.id);
    write((d) => {
      d.familyMembers = d.familyMembers.filter((m) => !(m.familyId === familyId && m.userId === userId && m.role === "helper"));
      audit(d, user.id, "family.helper_removed", familyId);
    });
    return net(true);
  },
  async cancelHelperInvite(inviteId: string) {
    const user = requireUser(["parent"]);
    const familyId = ownFamilyOrThrow(user.id);
    write((d) => {
      d.helperInvites = d.helperInvites.filter((i) => !(i.id === inviteId && i.familyId === familyId));
    });
    return net(true);
  },
  /** POST /me/helper-invites/{id}/accept — join the family as its helper. */
  async acceptHelperInvite(inviteId: string) {
    const user = requireUser(["parent"]);
    const invite = read().helperInvites.find((i) => i.id === inviteId && sel.isInvited(i, user));
    if (!invite) throw new ApiError("invite_invalid");
    if (sel.helpers(read(), invite.familyId).helpers.length >= MAX_HELPERS) throw new ApiError("too_many_helpers");
    write((d) => {
      d.familyMembers.push({ familyId: invite.familyId, userId: user.id, role: "helper" });
      d.helperInvites = d.helperInvites.filter((i) => i.id !== inviteId);
      audit(d, user.id, "family.helper_joined", invite.familyId);
    });
    return net(true);
  },

  // ------------------------------------------------------------ children (/children/*)
  /** PATCH /children/{id} */
  async updateChild(childId: string, patch: Partial<Pick<Child, "name" | "birthYear" | "learningLang" | "uiLang" | "avatar" | "access">>) {
    requireChildAccess(childId, ["owner", "admin"]);
    write((db) => Object.assign(db.children.find((c) => c.id === childId)!, patch));
    return net(true);
  },
  /** PATCH /children/{id} {support} — parent, or a linked therapist (access settings are clinical work). Audited. */
  async updateSupport(childId: string, support: ChildSupport) {
    const { user } = requireChildAccess(childId, ["owner", "therapist", "admin"]);
    write((db) => {
      db.children.find((c) => c.id === childId)!.support = support;
      audit(db, user.id, "child.support", childId, JSON.stringify(support));
    });
    return net(true);
  },
  /**
   * PUT /children/{id}/access {inputMode, minTargetMm, dwellMs, repeatLock, releaseOk, helpedByAdult} — the play
   * check's stage 1 (spec §7). Every game reads them: the access mode, and floors for hold time, repeat guard and
   * button size (adaptive.ts withFloors), so the games never go below what the check found.
   */
  async saveAccessSettings(childId: string, s: AccessSettings, helpedByAdult: boolean) {
    requireChildAccess(childId, FAMILY);
    if (s.minTargetMm < 12 || s.dwellMs < 500 || s.dwellMs > 3000) throw new ApiError("invalid_answer"); // spec ranges
    write((db) => {
      const old = db.accessProfiles.find((a) => a.childId === childId);
      db.accessProfiles = [...db.accessProfiles.filter((a) => a.childId !== childId), { childId, ...s, helpedByAdult, at: iso() }];
      const child = db.children.find((c) => c.id === childId)!;
      // The hold an earlier check asked for goes with that check; one set in Settings stays.
      const { dwellMs, ...floors } = child.support?.floors ?? {};
      const support = old?.inputMode === "dwell" && dwellMs === old.dwellMs ? { ...child.support, floors } : child.support;
      Object.assign(child, accessFromCheck(s, support));
    });
    return net(true);
  },
  /** B127: "Try again" on one block that did not load. The demo keeps everything in this browser: nothing to load. */
  async reload(childId: string, part: string) {
    void [childId, part];
    return true;
  },
  /** DELETE /children/{id} */
  async deleteChild(childId: string) {
    const { user } = requireChildAccess(childId, ["owner", "admin"]);
    write((db) => {
      purgeChild(db, childId);
      audit(db, user.id, "child.delete", childId);
    });
    return net(true);
  },
  /** GET /children/{id}/export — everything we hold about the child (FR-CHILD-3). */
  async exportChild(childId: string) {
    requireChildAccess(childId, ["owner", "admin"]);
    const db = read();
    const { notes, ...rows } = childRows(db, childId);
    const sessionIds = new Set(sel.sessions(db, childId).map((s) => s.id));
    return net({
      exportedAt: iso(),
      child: sel.child(db, childId),
      ...rows,
      events: db.events.filter((e) => sessionIds.has(e.sessionId)),
      notesVisibleToParent: ((notes ?? []) as Note[]).filter((n) => n.visibleToParent), // a therapist's own notes stay theirs
    });
  },
  /** POST /children/{id}/consent — grant or withdraw one scope. */
  async setConsent(childId: string, scope: ConsentScope, granted: boolean) {
    const { user } = requireChildAccess(childId, ["owner"]);
    if (scope === "core" && !granted) throw new ApiError("core_consent_required_use_delete");
    write((db) => {
      const cur = db.consents.find((c) => c.childId === childId && c.scope === scope && !c.withdrawnAt);
      const again = granted && !cur && db.consents.some((c) => c.childId === childId && c.scope === scope);
      if (granted && !cur) db.consents.push({ id: id(), childId, scope, version: CONSENT_VERSION, grantedBy: user.id, grantedAt: iso() });
      if (!granted && cur) cur.withdrawnAt = iso();
      // Health answers are deleted with the consent; without them exercises can't be kept safe (spec §4).
      if (!granted && scope === "health") {
        db.intakeAnswers = db.intakeAnswers.filter((a) => !(a.childId === childId && isHealthQuestion(a.questionId)));
        db.roadmaps.forEach((r) => {
          if (r.childId !== childId) return;
          r.exercisesAllowed = false;
          r.days.forEach((d) => (d.exercises = []));
        });
      }
      // B186: given again, the last round opens again for its health questions, as on the server.
      const last = sel.intakeRound(db, childId);
      if (again && scope === "health" && last && !Object.keys(sel.intakeAnswers(db, childId, last.round)).some(isHealthQuestion)) last.completedAt = undefined;
      if (!granted && scope === "therapist_sharing")
        db.careLinks.forEach((l) => {
          if (l.childId === childId && l.kind === "therapist" && l.status !== "revoked") Object.assign(l, { status: "revoked", revokedAt: iso() });
        });
    });
    return net(true);
  },
};
