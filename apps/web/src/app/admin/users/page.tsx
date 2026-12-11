"use client";

import { useState } from "react";
import { Search, Trash } from "lucide-react";
import { Modal } from "@/components/overlays";
import { notify } from "@/components/Toasts";
import { Button, Card, Chip, Empty, Input, PageHeader, Select, useAction, type Tone } from "@/components/ui";
import { Table, td, th, useMe } from "@/features/pro/shared";
import { fmtDate } from "@/lib/format";
import { api, sel } from "@/lib/api";
import { useLang, useT } from "@/lib/i18n";
import type { Role, User, UserStatus } from "@/lib/types";

const STATUS_TONE: Record<UserStatus, Tone> = { active: "leaf", pending_verification: "sun", disabled: "gray" };
const ROLES: Role[] = ["parent", "therapist", "physio", "clinic", "admin"];

export default function AdminUsers() {
  const t = useT();
  const [lang] = useLang();
  const { db, me } = useMe();
  const [q, setQ] = useState("");
  const [role, setRole] = useState<Role | "">("");
  const status = useAction(api.setUserStatus);
  const comp = useAction(api.grantComp);
  const del = useAction(api.deleteUser);
  const [doomed, setDoomed] = useState<User | null>(null);

  const needle = q.trim().toLowerCase();
  const users = sel.admin.users(db)
    .filter((u) => (!role || u.role === role) && (!needle || (u.email ?? "").includes(needle) || (u.phone ?? "").includes(needle) || u.name.toLowerCase().includes(needle)))
    .sort((a, b) => Number(b.status === "pending_verification") - Number(a.status === "pending_verification") || a.name.localeCompare(b.name));

  return (
    <>
      <PageHeader title={t("admin.users.title")} subtitle={t("admin.audited")} />
      <Card>
        <div className="mb-4 flex flex-wrap gap-3">
          <label className="relative min-w-60 flex-1">
            <span className="sr-only">{t("admin.users.search")}</span>
            <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("admin.users.search")} className="pl-10" />
          </label>
          <Select value={role} onChange={(e) => setRole(e.target.value as Role | "")} className="w-auto" aria-label={t("admin.users.role")}>
            <option value="">{t("admin.users.allRoles")}</option>
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {t(`role.${r}`)}
              </option>
            ))}
          </Select>
        </div>
        {(status.error || comp.error) && <p className="mb-3 text-sm font-semibold text-primary">{status.error || comp.error}</p>}
        {users.length === 0 ? (
          <Empty />
        ) : (
          <Table>
            <thead>
              <tr>
                <th className={th}>{t("admin.users.user")}</th>
                <th className={th}>{t("admin.users.role")}</th>
                <th className={th}>{t("admin.users.status")}</th>
                <th className={th}>{t("admin.users.joined")}</th>
                <th className={th}>{t("admin.users.actions")}</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td className={td}>
                    <div className="font-bold">{u.name}</div>
                    <div className="text-xs text-muted">{u.email ?? u.phone ?? (u.telegramLinked ? `Telegram${u.telegramUsername ? ` @${u.telegramUsername}` : ""}` : "—")}</div>
                  </td>
                  <td className={td}>{t(`role.${u.role}`)}</td>
                  <td className={td}>
                    <Chip tone={STATUS_TONE[u.status]}>{t(`status.${u.status}`)}</Chip>
                  </td>
                  <td className={td}>{fmtDate(u.createdAt, lang, "dayMonth")}</td>
                  <td className={td}>
                    {u.id !== me.id && (
                      <div className="flex flex-wrap gap-2">
                        {u.status === "pending_verification" && (
                          <Button size="sm" onClick={() => status.run(u.id, "active")}>
                            {t("admin.users.approve")}
                          </Button>
                        )}
                        {u.status === "active" && (
                          <Button size="sm" variant="outline" onClick={() => status.run(u.id, "disabled")}>
                            {t("admin.users.disable")}
                          </Button>
                        )}
                        {u.status === "disabled" && (
                          <Button size="sm" variant="outline" onClick={() => status.run(u.id, "active")}>
                            {t("admin.users.enable")}
                          </Button>
                        )}
                        {u.role === "parent" && (
                          <Button size="sm" variant="soft" onClick={() => comp.run(u.id, 30)}>
                            {t("admin.users.comp")}
                          </Button>
                        )}
                        <Button size="sm" variant="danger" onClick={() => setDoomed(u)}>
                          <Trash className="size-4" aria-hidden /> {t("admin.users.delete")}
                        </Button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>

      {/* B161: delete for good, after a confirmation that names the account. */}
      <Modal open={!!doomed} onClose={() => setDoomed(null)} title={t("admin.users.deleteTitle")}>
        <p className="mb-4 text-muted">{t("admin.users.deleteConfirm", { who: doomed ? `${doomed.name || doomed.email || doomed.phone || "—"} (${doomed.email ?? doomed.phone ?? (doomed.telegramLinked ? "Telegram" : "—")})` : "" })}</p>
        {del.error && <p role="alert" className="mb-3 text-sm font-semibold text-primary">{del.error}</p>}
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setDoomed(null)}>
            {t("common.cancel")}
          </Button>
          <Button
            variant="danger"
            pending={del.pending}
            onClick={async () => {
              if (doomed && (await del.run(doomed.id)) !== undefined) {
                notify.ok(t("admin.users.deleted"));
                setDoomed(null);
              }
            }}
          >
            <Trash className="size-4" aria-hidden /> {t("admin.users.delete")}
          </Button>
        </div>
      </Modal>
    </>
  );
}
