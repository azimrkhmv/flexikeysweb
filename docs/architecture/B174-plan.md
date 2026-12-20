# B174 plan: every module into router / schemas / service / repository

Written 17 Dec 2026 by fk-architect on commit 35d04b8. Line numbers are from that commit. Changed after the review of kits:
part 1 (rules 1, 4, 5, 8, 9, 10), and the README texts about what is deleted, what stays and who sees what.
A worker reads part 1 and the section of its module in part 2, nothing else in this file. Not repeated here:
`docs/agents/backend-task-file.md` §0, §3, §5.

# 1. The shape (every worker reads this)

```
app/modules/<name>/
  router.py       HTTP only: path, dependencies, one call into a service file, return its answer. Also HTTP: ip, headers,
                  cookies, redirects, 200 or 201, Response(204). All addresses of the module are in this one file.
  schemas.py      every request and response class, with its field limits and validators
  service.py      the rules, in the old order. The public door. Only service files end a transaction.
  <topic>.py      one more service file where a module has several subjects (play/cards.py). Same rules as service.py.
  repository.py   every query, one function each. No rules, no commit.
  models.py       tables, unchanged
  <domain>.py     pure logic without a database, unchanged (engine.py, safety.py, questionnaire.py)
  README.md       the text from your section, written last: with it the module counts as finished in test_architecture.py
```

1. An address and the function behind it have the same name: `return await service.order(db, user, body)`. Arguments in
   this order: `db`, other tools (`redis`, `ai`), the person, ids, `body`, the rest. A service takes plain values, never a
   `Request`. The person is a `User`, never `CurrentUser` or `Admin` (they belong to FastAPI), under the router's name:
   `user: User`, for our team `admin: User`. A person whom the router only checks (`_: Admin`) is not passed on.
2. A service returns the response class, or nothing for a 204. Where the status depends on what happened it returns a pair
   `(answer, created)` and the router sets 200 or 201. Helpers that turn a row into a response class (`_out`) are service code.
3. `db.get`, `db.add`, `db.delete(row)`, `db.flush`, `db.refresh`, `db.commit` and `db.rollback` stay in the service, in the
   old order, so that the steps of one change are read in one place. After a `db.rollback()` never read a row that was
   loaded before it.
4. A repository function is named after what it returns (`orders_of(db, family_id)`); one that changes rows starts with a verb
   (`upsert_answer`, `remove_helper`), one that locks is named `lock_...`. It returns `list[Kit]`, `Kit | None`, a plain value,
   or for several columns `Sequence[Row[FamilyMember, User]]` (from `.all()`). It takes ids and values, not schema classes.
   First the query (`query = select(...)`), then a line that runs it, as in kits `orders_of`.
   It imports `app.core`, SQLAlchemy and `models.py` files, its own and other modules': reading their tables is fine.
   A query that takes an email **or** a phone compares only the one it was given: `User.phone == None` means "has no
   phone" and would find a stranger.
5. The order of checks stays (it decides which error the website sees). Moved code keeps its comments, logger name,
   `# noqa`, `# type: ignore`, `# fmt: skip` and `ponytail:` notes. Docstrings of addresses and of schema classes are in
   openapi.json: not one word changes, and an address or class without one stays without one. A service or repository
   function gets one line that says why. `# product rule N` stands on the line that enforces the rule. For rule 6 that is
   also every line that compares a row with the family or the child (`o.family_id != family_id` in kits `cancel`), but not
   each of the 50 calls of `get_visible_child`.
6. A moved name is imported from its new home (mypy refuses a second-hand import). "Frozen" in your section = other modules
   or tests use it: same name, same file, same arguments.
7. Never name a function `select`, `insert`, `update` or `delete`: the architecture test takes a call to it for a query.
8. No bug fix, no faster query, no new check. Found something? One line in your report, also when a sentence of your README
   text is not true for the code.
9. The order in service.py: constants, what other modules use, private helpers, the address functions in the router's order,
   functions for server commands. A helper that only one part of a long file uses may stand at the top of that part. In
   repository.py the queries stand in the order in which service.py uses them. The lists in part 2 say what moves, not
   in which order.
10. The old text at the top of router.py moves to the top of service.py and replaces the line there. Correct what is no
    longer true in it, for example a file name. router.py, schemas.py and repository.py get one line each, as in kits.

Work order: schemas.py, then `tests/test_openapi.py` green, then repository.py, service.py, router.py, README.md, then §5.
On Bekzod's laptop: `$env:FK_TEST_SLOT='<n>'; $env:PYTHONUTF8='1'; uv run --with tzdata pytest tests/test_kits.py ...`
Example to copy: `app/modules/kits/` (after wave 1).

# 2. The modules

Each section: numbers are lines of today's files. "Run too" = tests of other owners that guard this code: run them, change
nothing in them.

## accounts

Wave 2. Today: `router.py` 105 lines, `admin.py` 116, `helpers.py` 246, `access.py` 60, `service.py` 20. `consent.py` (the
consent texts) does not change.

**Frozen**: everything in `access.py` (`family_role`, `may_see_child`, `require_child_access`, `require_role`,
`admin_with_second_step`, which a test replaces, `Admin`, `Therapist`), `service.check_place`, `admin.create_staff`
(app/cli.py), `models.py`.

**schemas.py**: from router `Me`, `ConsentText`, `Signup`, `MeChange`; from admin `NewStaff`, `UserChange`; from helpers
`HelperIn`, `InviteOut` (first line `__module__ = "app.modules.accounts.helpers"  # keeps its name in openapi.json`),
`HelperOut`, `Helpers`, `InviteForMe`.

**repository.py**
- `member_role(db, family_id, user_id)`: access 22.
- `email_used`, `phone_used`: admin 49, 56.
- `helper_count`, `helpers_of` (member and person), `open_invites`: helpers 95-110.
- `person_with(db, email, phone)` helpers 139; `is_member(db, family_id, user_id)` 143 and 238, the same query twice;
  `has_open_invite(db, family_id, email, phone)` 146-149.
- `remove_helper`, `remove_invite`: return whether a row went (181-188, 200-203; keep `# type: ignore[attr-defined]`).
- `invites_for(db, user)` with the owner's name 212-220, `invite_for(db, invite_id, user)` 229. Both use today's
  `invites_for` 66-72 as the private `_made_for(user)`: it never matches an empty email or phone.
- `lock_family(db, family_id)`: helpers 235.

**Service files**
- `service.py`, your own account: `_REGIONS`, `check_place`, `_me`, `basic_consent(lang)`, `get_me(user, second_step_done)`,
  `signup`, `change_me`.
- `helpers.py`: the text at its top, the logger `app.helpers`, `INVITE_TTL`, the invite texts, the six address functions,
  `_own_family`, `_helpers`. `invite_helper` splits by meaning: the address 131-136 into
  `_address(body)`, the count 137-138 stays, the person 139-151 into `_check_person`, the write 152-158 stays, the email
  159-164 into `_tell`.
- `admin.py`: `create_staff` unchanged, `add_staff`, `change_user`, `delete_user`.
- `access.py`: only `family_role` changes (it asks the repository).

**router.py**: `router` (tags me), `helpers_router` (tags helpers), `admin_router` (prefix /admin, tags admin); the last two
replace the lines of Step 0. The parameter `admin: Admin` hides a module named `admin`, so import it as
`from app.modules.accounts import admin as staff`. `mail: Depends(get_mail)` stays here (tests replace it) and goes on as
`helpers.invite_helper(db, mail, user, body)`. `get_me` passes `getattr(request.state, "mfa", False)`.

**Order and transactions**
- invite_helper: owner_only, invalid_email / invalid_phone, too_many_helpers, not_a_parent, already_member, already_invited.
  Then add, flush (the id), audit, commit, and only then the email. A failed email is logged; the invite stays.
- accept_invite: read the invite, two checks, `lock_family`, count, member, add and `db.delete(invite)`, audit, commit, read
  again. The lock stands before the count: two accepts at the same moment.
- change_user: `tokens.revoke_all` is in the same transaction as the new status. delete_user: `erase_user` commits by itself.
- change_me: a new region alone clears the old district before `check_place`.

**Product rules**: 6, in `access.family_role` and `require_child_access` (404, as if the child did not exist); removing a helper
deletes the membership, so the next request is already refused.

**Tests**: own test_accounts_me, test_accounts_tables, test_admin_changes, test_admin_delete_user, test_helpers. Run too:
test_access, test_other_family, test_second_step, test_auth_email, test_auth_telegram, test_pilot.

**README.md**
```
# accounts
People and families: your own account, the sign-up step with the basic consent, the one helper a family may invite, and
the staff accounts an admin makes.
- Addresses: /consents/basic, /me, /me/signup, /family/helpers, /family/helper-invites, /me/helper-invites, /admin/users.
- service.py: your own account. helpers.py: helpers and invites. admin.py: staff accounts. consent.py: the consent texts.
- access.py: who may see what. `require_child_access` for a child, `_: Admin` and `_: Therapist` for an address.
- Other modules use access.py, models.py (User, Family, FamilyMember) and `service.check_place` (region and district);
  app/cli.py uses `admin.create_staff`.
- Product rule 6 is decided here: for a stranger the child does not exist (404).
- Disabling an account signs the person out everywhere in the same step.
```

## assistant

Wave 5. Today: `router.py` 378 lines, `summaries.py` 218, `ai.py` 92. `safety.py` and `research.py` are pure and do not change.

**Frozen**: in `ai.py` `Ai`, `AiReply`, `FakeAi`, `OpenRouterAi`, `make_ai`, `get_ai` (tests replace it), `over_budget` (plans,
therapists, the worker); `research.py` (plans); `models.py`. `pyproject.toml` allows Cyrillic in `safety.py`, `summaries.py` and
`research.py` by file name: `FALLBACK` stays in `summaries.py`.

**schemas.py**: from router `Question`, `Answer`, `MessageOut`, `ChatOut`, `TopicCount`, `ChatWarning`, `ChatSummary`; from
summaries `WeekFacts`, `PlanFacts`, `Written`, `WeekSummary`, `PlanExplanation`. `tests/test_summaries.py:11` then takes
`WeekFacts` from schemas and `only_given` from summaries.

**repository.py**
- `spent_since(db, since)`: ai.py 82 (`over_budget` stays in ai.py).
- The chat: `chat_of(db, child_id, user_id)` 147-149, `questions_since(db, family_id, since)` 173-177, `last_messages(db,
  chat_id, limit)` 188-195 (oldest first), `messages_of(db, child_id, user_id)` 266-271, `remove_chats` 280,
  `chats_about(db, child_id, only_user)` 309-320, `family_messages(db, child_id)` 359-366 (without therapists' own chats).
- The plan in words: `newest_plan(db, child_id)` 104, `tasks_done_since(db, child_id, day)` 123.
- summaries.py: `done_since(db, child_id, day)` 157-163, `days_paused_since(db, plan_id, day)` 164, `goals_of(db, plan_id)`
  199-203, `exercise_count(db, plan_id)` 204-208.

**service.py** (new, the chat): `RESTRICTED`, `HISTORY`, `SYSTEM`, `without_child`, `asking_about`, `plan_words`, `ask`, `my_chat`,
`delete_my_chat`, `chats`, `delete_chat`, `summary`. `ask` (114 lines) splits into:

| Piece | Lines | Meaning |
|---|---|---|
| `_store(db, chat, lang, speaker, text, emergency, topics)` | 155-161 | one message, encrypted; keep the comment about `now()` |
| `_limit_today(db, child, therapist)` | 169-179 | the day's limit and what is used, or 429 daily_limit |
| `_messages_for_ai(...)` | 188-211 | instructions, the plan, the recent chat, the question |
| `_checked_answer(...)` | 214-233 | library, the AI, the check for forbidden movements; returns answer, blocked, calls |
| `ask` itself | the rest | the order of the steps, and the one commit at the end |

**summaries.py** keeps `KEEP`, `GOAL_WORDS`, `WRITE`, `FALLBACK`, `only_given`, `_write`, `weekly_summary`, `plan_explanation`. The
two equal `LANG_NAME` become one, in `ai.py`.

**router.py**: `router` and `summaries_router` (tags assistant), `therapist_router` (prefix /therapist, tags assistant).
`Depends(get_ai)` and `Depends(get_redis)` stay here.

**Order and transactions**
- ask: child, language, chat (add and flush if new), emergency words (answer and commit, before any limit), daily limit,
  month's budget (resting answer and commit), history and instructions, then the question is added, then the AI, then the
  answer and `AiUsage`, one commit. The history is read before the question is added: the other way round the question
  goes to the AI twice, because a query first writes what was added.
- The AI does not answer (503): nothing is saved, not even a new chat. Do not add a commit before the AI call.
- A therapist's question has no `family_id` in `AiUsage`, so it does not use up the family's day.
- `_write`: Redis, AI, `AiUsage`, commit, the check, Redis. A fixed sentence that stands in for a missing AI is not cached.
- `summary`, `delete_my_chat`, `delete_chat`: audit and commit, also for a view.

**Product rules**: 2 in `_messages_for_ai` (what to avoid) and `_checked_answer` (`breaks_restriction`, `names_any` with the
limits from `therapists.form.child_limits`); 1 in `summaries.only_given`; 6 in `asking_about` (`get_visible_child` or
`get_shared_child`). Also: `without_child` runs on every text that goes to the AI; the owner's list of chats and the
therapist's summary never hold the words.

**Tests**: own test_assistant_chat, test_assistant_research, test_assistant_tables, test_summaries. Run too: test_intake_bridge,
test_plan_ai, test_other_family.

**README.md**
```
# assistant
The AI chat about one child, and two short AI texts: the week in two sentences, and why the plan is what it is.
- Addresses: /children/{id}/assistant/messages, /children/{id}/chats, /therapist/children/{id}/assistant-summary,
  /children/{id}/weekly-summary, /children/{id}/plan-explanation.
- service.py: the chat. summaries.py: the two texts. ai.py: the AI (OpenRouter, or a pretend one for tests) and the month's
  budget. safety.py: emergency words, forbidden movements, the child's name. research.py: the research library.
- plans and therapists take the AI from ai.py.
- The AI gets the child's age in years, the condition, the plan and what to avoid, never the name or the birth date. In a
  typed text `service.without_child` replaces the name in every form and the birth date in every usual form (B188), but not a
  day without its year.
- Emergency words get the fixed 103 answer first, without any limit and without the AI.
- Product rule 2: the AI is told what to avoid, and an answer that still names it is replaced by a fixed safe one.
- Product rule 1: a text with a percentage, or a number that is not a fact, is thrown away (`summaries.only_given`).
- Product rule 6: `service.asking_about`. A therapist sees topics and warnings of the family's chat, never the words.
```

## audit

Finished in Step 0 (part 5); no worker. `models.py`: the table `AuditEntry`. `service.py`: `record(db, actor_id, action, target_id,
**details)`, moved from models.py 26-33 with its docstring. No router, no schemas, no repository.

**Frozen**: both names. `record` only does `db.add`: the entry is saved by the caller's commit, in the same transaction as the
change it describes. Never add a commit or a flush to it.

**Tests**: test_admin_changes, test_child_consents, test_children, test_console look at the entries.

**README.md**
```
# audit
The log of who did what: staff accounts, consents, shares, approved videos, deleted chats, views by a therapist.
- `service.record(db, actor_id, action, target_id, ...)` adds one entry. It is saved together with the change itself, in the
  caller's commit, so there is no change without an entry and no entry without a change.
- The app never changes or deletes an entry. When an account is deleted, its entries stay; only `actor_id` (who did it)
  becomes empty. Health answers and the words of a chat never go into an entry.
- No addresses: the admin reads the log in the console module, GET /admin/audit-logs.
- Used by almost every module that changes something.
```

## auth

Wave 3. Today: `router.py` 576 lines, `tokens.py` 110, `service.py` 53. Unchanged: `session.py` (FastAPI's side of "who is
signed in"), `otp.py`, `mail.py`, `sms.py`, `totp.py`, `telegram.py`, `models.py`.

**Frozen**: `service.normalize_phone`, `normalize_email`, `new_account`; `schemas.UserOut`; all of `session.py`; `mail.py`
(`get_mail`, `MailSender`, `MailError`), `sms.py` (`get_sms`, `SmsSender`, `SmsError`); `tokens.revoke_all`, `access_token`, `issue`
and the other names of `tokens.py` (tests); `otp`, `totp`, `telegram` (tests, cli).

**schemas.py** (has `UserOut`): the 13 classes of router.py, from `PhoneStart` to `TelegramChoice`.

**repository.py**
- `user_with(db, *, email=None, phone=None)`: 209-210, 217, 503. `user_with_telegram(db, telegram_id)`: 458, 499, 555.
- `stop_all_tokens(db, user_id, now)`: the two updates of tokens.py 76-81, both as they are.
- `stop_chain(db, token_hash, now)`: tokens.py 86-91. `lock_refresh_token(db, token_hash)`: tokens.py 97-99, with the lock.

**service.py**: the frozen three, `LOADTEST_PREFIX`, `SECOND_STEP_TRIES`, `_CODE_ERRORS`, the logger `app.auth`, a small dataclass
`NewSession(user, is_new, pair)`, and
- `phone_start(redis, sms, ip, phone, loadtest_key)` 68-83; `_loadtest(phone, given)` gets the header's value, not the request
  (the comment in `otp.py` 40 names its old file: write service.py there).
- `email_start(redis, mail, ip, body)` 106-123.
- `phone_verify(db, redis, body)`, `email_verify(db, redis, body)`: the code, then `_sign_in` (209-218: find or make the
  account), then `open_session(db, user, is_new)` (225-228: 403 account_disabled, tokens, commit). Return `NewSession`.
- `refresh(db, token)` (rotate and commit), `logout(db, token)`, `logout_all(db, user)`, `second_step(db, redis, user, code)`
  301-313, `auth_methods()`.

**telegram_login.py** (new; same rules as service.py): `TG_TTL`, `TG_STARTS_PER_IP_PER_HOUR`, `_safe_next`, `NeedsChoice`,
`telegram_account` (482-515, unchanged), and
- `count_start(redis, ip)`: the limit. The router calls it before `_optional_user`, so that the order of errors stays.
- `telegram_start(redis, lang, next_path, invite, link_user)`: the saved state; returns Telegram's address and the state.
- `telegram_callback(db, redis, cookie, code, state, error)` 438-471: returns a dataclass `GoTo(path, query, keep_state)`, the page
  of the website to open. The link mode 454-467 becomes `_link(db, who, link_id, back)`.
- `held_ticket(redis, ticket, cookie)` 542-545 and `telegram_finish(db, redis, signed_in, held, body)` 546-563: `NewSession` or
  `NeedsChoice`. `telegram_unlink(db, user)`. `telegram_fake(state)`: 404 or the page's text.

**router.py** keeps what is HTTP: the ip, the headers, `_refresh_token`, `_optional_user`, `_site`, `_set_state_cookie`,
`TG_STATE_COOKIE`, `TG_COOKIE_PATH`, and two small helpers around `session.deliver` that build `SignedIn` and `Tokens`. All
decorator arguments stay (`response_model=...`, `response_class`, `include_in_schema=False`), and the parameter names `next`,
`invite`, `link`. The docstrings that say `_new_account` keep saying it.

**Order and transactions**
- refresh: `_refresh_token` runs inside the `try`, so that its errors also clear the cookies (`problem(...)`, `session.clear`).
- `tokens.rotate`: lock, then the checks; a token used twice: `revoke_all`, commit, then 401. That commit stays in rotate.
- `_sign_in`: `new_account` in a `try`; IntegrityError (the same address a moment ago): rollback, read the account again,
  `is_new = False`. `open_session` commits the account and its tokens together.
- telegram_finish in the router: first `held_ticket` (400 telegram_expired), then `_optional_user` (403 csrf_failed), then the
  service: two calls, so that the order of errors stays. `telegram_account` commits nothing. IntegrityError: rollback, read
  by Telegram id, raise again if there is nobody. The ticket is deleted only after the session is open.
- telegram_callback, link mode: commit in a `try`; IntegrityError: rollback and `tg=taken`; read no row after it.
- second_step: wrong tries count in Redis (15 minutes); `totp_last_step` and the new tokens go in one commit.
- `telegram_unlink` calls `get_sms()` itself, as today.

**Product rules**: none of the seven directly. Guarded here: cookies and CSRF (session.py), one use per refresh token, the
second step of an admin, the basic consent before anything else (`session.current_user`).

**Tests**: own test_auth_email, test_auth_phone_start, test_auth_session, test_auth_telegram, test_auth_verify,
test_second_step, test_mail_zeptomail, test_sms_eskiz, test_invite_sms. Run too: test_loadtest_bypass, test_access,
test_accounts_me, test_admin_changes, test_pilot, test_settings, test_therapists.

**README.md**
```
# auth
Signing in: a 6-digit code by email or SMS (SMS is off in production until a real provider is set), "Log in with Telegram",
the admin's second step, and the tokens that keep a person signed in.
- Addresses: everything under /auth.
- service.py: codes, new accounts, sessions. telegram_login.py: the steps of a Telegram sign-in. telegram.py: talking to
  Telegram. otp.py: codes and their limits. mail.py, sms.py: the senders. totp.py: the authenticator code.
- tokens.py: access token (15 minutes) and refresh token (30 days, one use; used twice, it signs the person out everywhere).
- session.py: cookies and CSRF for the website, Bearer tokens for an app. `user: session.CurrentUser` on an address means:
  signed in, and the basic consent is given.
- Used by: every module takes CurrentUser; accounts, kits, places and therapists use `normalize_email`, `normalize_phone` and
  the senders; accounts signs people out with `tokens.revoke_all`.
- An admin's rights need the second step: an email code alone is not enough.
```

## billing

Wave 2. Today: `router.py` 215 lines, `service.py` 62.

**Frozen**: `service.family_of`, `plan_of`, `is_pro`, `require_pro`, `status_of`; `schemas.PlanStatus`; `models.py` (pilot reads
`ManualPayment`, console `FamilyPlan`).

**schemas.py** (has `PlanStatus`): `PaymentIn`, `Upgrade`, `ManualPaymentIn`, `ManualPaymentOut`, `FamilyBilling`.

**repository.py** (s = service.py, r = router.py)
- `family_and_role(db, user_id)` s 36-42, `family_of_child(db, child_id)` s 55, `owned_family(db, user_id)` r 108-110.
- `add_payment(db, payment_id, family_id, months)` r 82-87: returns whether it is new (`on_conflict_do_nothing`).
- `owners(db, family_id=None)` r 150-157, `plans_of(db, family_ids)` r 159, `payments_of(db, family_ids)` r 161-163.

**service.py**: what is there, plus `MONTH`, `extend`, `get_plan`, `start_trial`, `pay`, `upgrade`, `_billing`, `billing`,
`record_payment`. No function needs a split.

**router.py**: `router` (prefix /family, tags plan), `admin_router` (prefix /admin, tags admin).

**Order and transactions**
- pay: refused in production before anything else (403 payments_not_available), then owner_only. The same payment id again:
  the plan's state is returned, nothing is written, no audit entry, no commit. A new one: `extend`, audit, commit.
- record_payment: `_billing` first (404 no_family), add the payment, the plan row (never to an earlier day), audit, commit,
  `_billing` again for the answer.
- start_trial, upgrade: the row is made if missing, one commit. There are no locks today; add none.

**Product rules**: none directly. `require_pro` is the one place of the Free limits.

**Tests**: own test_billing_plan, test_free_limits. Run too: test_pilot, test_kits, test_play_games.

**README.md**
```
# billing
The family's plan: Free or Pro, the 7-day trial, and the payments the team takes by hand.
- Addresses: /family/plan, /family/trial, /family/pay, /admin/users/{id}/pro, /admin/billing,
  /admin/families/{id}/payments.
- Used by: modules with a Free limit ask `service.require_pro` (clips, therapists, today), `service.is_pro` (plans, play,
  therapists) or `service.plan_of` (assistant); accounts and kits ask `service.family_of`.
- Pro means: the paid time or the 7-day trial is not over yet. Only the family's owner starts the trial or pays.
- /family/pay is a simulated payment; the production server refuses it. Real payments are recorded by an admin.
- The same payment id sent twice counts once. A payment by hand never makes the paid time shorter.
```

## children

Wave 2, after Step 0 (which put `ConsentKind` and `ChildConsent` into `models.py`). Today: `router.py` 170 lines,
`consents.py` 31, `consent_settings.py` 88, `service.py` 30.

**Changed by B186 (17 Dec), after this plan was written.** The two addresses of the consents are now in
`consent_settings.py`, because `set_consent` makes a new plan (`therapists/form.rebuild_plan`) and the plan itself imports
`consents.py`: in one file that is an import circle. So `c` lines below from 80 on are now in `consent_settings.py`.

**Frozen**: `service.get_visible_child`, `require_owner`, `forget_files`; `consents.has_consent`, `require_consent`; `models.py`.

**schemas.py**: `Color`, `ChildPrefs` (with its docstring and the validator `_small`), `ChildIn`, `ChildChange`, `ChildOut`,
`Consents`, `ConsentChange`.

**repository.py** (r = router.py, c = consents.py)
- `has_plan(db, child_id)` r 82, `has_access_settings(db, child_id)` r 83: they read tables of plans and play.
- `owned_family(db, user_id)` r 105-107, `lock_family(db, family_id)` r 112, `child_count(db, family_id)` r 113,
  `children_of_member(db, user_id)` r 127-132.
- `consent_granted(db, child_id, kind)` c 53-55, `consent_states(db, child_id)` c 80, `consent_row(db, child_id, kind)` c 104.

**Service files**
- `service.py`: the frozen three, `_out`, `_check_birth_date`, `add_child`, `list_children`, `get_child`, `change_child`,
  `delete_child`.
- `consents.py` keeps its name and the text at its top: `has_consent`, `require_consent`. It imports only the repository.
- `consent_settings.py` (the consents page): `_consents`, `get_consents`, `set_consent`. It imports `service` and
  `therapists/form`; no other module imports it, and `service` and `consents` never do.

**router.py**: `router` and `consents_router`, both prefix /children, tags children. `consents_router` replaces the line of
Step 0. `delete_child` returns nothing (no `Response`), as today.

**Order and transactions**
- add_child: owner_only, birth date, `lock_family`, count (409 too_many_children), add, flush (the id), audit, commit. The
  lock stands before the count: two adds at the same moment.
- change_child: `prefs` is merged with what is stored; only the fields that were sent change.
- delete_child: audit, `forget_files`, `db.delete`, one commit. The database deletes every row with this `child_id`, except the
  Home Kit orders: they only lose the link.
- set_consent: no change means no audit entry and no commit. Taken back `therapist_share`: `stop_all`; taken back
  `voice_recording`: `forget_voices`; `health` taken back or given again: flush, then `rebuild_plan`. All in the same
  transaction as the consent.

**Product rules**: 6 in `service.get_visible_child` (404, also for an id that does not exist).

**Tests**: own test_children, test_children_prefs, test_child_consents. Run too: test_delete, test_other_family,
test_helpers, test_intake_save, test_play_cards, test_therapists, test_clips.

**README.md**
```
# children
The children of a family, and each child's consents.
- Addresses: /children, /children/{id}, /children/{id}/consents.
- Every member of the family sees its children. Only the owner adds, changes or deletes a child, or gives a consent.
- service.py: the children. consents.py: asking for one of the four consents (health answers, movement videos, sharing
  with a therapist, recorded voice). consent_settings.py: the page where the owner gives them or takes them back.
- Used by: every address of the family about a child starts with `service.get_visible_child` (a therapist's with
  `therapists/service.get_shared_child`). A feature that needs a consent asks
  `consents.require_consent` or `has_consent` at the moment of use.
- Taking back the sharing stops every share. Taking back the voice deletes the recordings; the cards stay.
- Taking back the health answers makes a new plan with games only at once, and the AI and the therapist no longer get the
  answers (B186); given again, a new plan is made with them. The answers stay stored until Bekzod decides.
- Taking back the videos deletes nothing: the server refuses new ones, and a therapist no longer sees the clips.
- Product rule 6: for another family the child does not exist (404).
- Deleting a child deletes its data at once and its files overnight (`service.forget_files`, module privacy). Its Home Kit
  orders stay, without the child (module kits), and so do the entries of the audit log.
```

## client_log

Wave 3, very small. Today: `router.py` 37 lines, `service.py` 13. No repository.py: there is no table.

**schemas.py**: `ClientLogIn`.
**service.py**: `PER_IP_PER_MINUTE`, `AN_ID`, `clean_path`, the logger `app.client` (a test reads its lines) and
`client_log(redis, ip, body)`: the counter in Redis (lines 30-35: +1, expires after 60 seconds, 429) and the log line.
**router.py**: the ip, `Depends(get_redis)`, `Response(204)`.

Nothing is stored and the line never says who it was. Keep both.

**Tests**: own test_client_log. Run too: test_accounts_me.

**README.md**
```
# client_log
One line in the server's log when a page stayed on "Still loading" in somebody's browser.
- Address: POST /client-log, signed in or not, at most 10 a minute from one ip address (counted in Redis).
- Nothing goes into the database, and the line does not say who it was: ids in the path are replaced (`service.clean_path`).
- To read it: the lines "client slow_load" in the server's log.
```

## clips

Wave 3. Today: `router.py` 200 lines, `models.py`; no service yet. Nothing of this module is used by others except
`models.py`.

**schemas.py**: `ClipUpload`, `ClipIn`, `ReplyIn`, `ReplyOut`, `ClipOut`.

**repository.py**: `clips_of(db, child_id)` 72, `replies_to(db, clip_ids)` with the therapist's name 73-78,
`clip_count(db, child_id, kind)` 123.

**service.py** (new): the logger `app.clips`, `MAX`, `_clips`, `upload_link`, `add_clip`, `family_clips`, `delete_clip`,
`_shared_with_clips`, `therapist_clips`, `reply`. Call storage as `storage.remove(...)` through `from app.core import storage`: a
test replaces `storage.remove`.

**router.py**: `router` (prefix /children) and `therapist_router` (prefix /therapist), both tags clips.

**Order and transactions**
- add_clip: child, consent, the file (422 unknown_file), then for a feedback clip the Free limit and the exercise, then the
  count (409 too_many_clips), then add and commit.
- delete_clip: delete, audit, commit, and only then the file. If storage fails: a `StorageCleanup` row and a second commit, so
  the file goes overnight. Read `clip.storage_key` before the delete.
- therapist_clips: audit and commit on every view, before the list is read. reply: commit, then `db.refresh` (created_at).

**Product rules**: 6 through `get_visible_child` (family) and `get_shared_child` plus the consent `movement_videos` (therapist):
without it the therapist gets 404, not 403.

**Tests**: own test_clips. Run too: test_delete, test_other_family.

**README.md**
```
# clips
Short films of the child: how it moves (up to 3) and feedback on one exercise (up to 30). A therapist can answer them.
- Addresses: /children/{id}/clips, /children/{id}/clips/upload-link, /therapist/children/{id}/clips, .../replies.
- The browser sends the file straight to the file storage with a link from `upload-link`; the server keeps only its key.
- Adding needs the consent "movement_videos". Without it a therapist does not see the clips at all.
- Every time a therapist opens the clips it goes into the audit log.
- Deleting a clip deletes its file at once; if the storage does not answer, the nightly cleanup does it (module privacy).
- Product rule 6: the family through `get_visible_child`, the therapist through `get_shared_child`.
```

## console

Wave 3. Today: `router.py` 199 lines, `models.py` 32; no service yet. Nothing here is used by others.

**schemas.py**: `AdminUser`, `Health`, `Overview`, `AuditOut`, `FlagOut`, `FlagChange`, `FeedbackIn`, `FeedbackOut`.

**repository.py**
- `people(db, limit, offset)` 48, `audit_entries(db, limit, target)` 113-116, `stored_flags(db)` 126,
  `feedback_with_sender(db)` 190-195 (keep the limit of 500).
- The overview: `ai_calls_by_role(db)` 74-76, `ai_calls_by_day(db, since)` 77-80, and one function per number 84-87
  (`user_count`, `child_count`, `paying_families(db, now)`, `sessions_since(db, day)`) over a private `_count(db, stmt)` 71-72.

**service.py** (new): `AI_DAYS`, `users`, `overview`, `audit_logs`, `_flags`, `flags`, `feature_flags`, `set_flag`,
`send_feedback`, `feedback`.

**router.py**: `router` (prefix /admin, tags admin) and `flags_router` (tags admin, no prefix). The limits of `limit` and
`offset` stay here as `Query(...)`. Every address of `router` keeps `_: Admin` or `admin: Admin`.

**Order and transactions**
- overview: the two health checks run together with `asyncio.gather`, each on its own connection. The queries run one
  after the other: never gather queries on one `db`.
- set_flag: 404 for an unknown flag, change, audit, commit. send_feedback: add, commit.

**Product rules**: none. Admins only, with the second step; `/flags` and `/feedback` (POST) are for everyone signed in.

**Tests**: own test_console, test_feedback.

**README.md**
```
# console
What the team sees in the admin console: people, the overview numbers, the audit log, feature flags, feedback.
- Addresses: /admin/users, /admin/overview, /admin/audit-logs, /admin/feature-flags, /admin/feedback (admins with the second
  step only); /flags and POST /feedback for everyone signed in.
- It only reads the other modules' tables, through its own repository.py. It changes only flags and feedback.
- The flags and their defaults are in models.py (`FLAGS`); the table keeps only what an admin changed.
- The health numbers come from the module health.
```

## health

Wave 3. Only the README: `router.py` (24 lines) and `service.py` (31) already have the right shape. No schemas.py (the
answers are plain data, a response class would change openapi.json) and no repository.py (`check_db` opens a connection of its
own, because it checks the database itself).

**Frozen**: `service.CHECKS` (tests replace entries), `run_check` (console). Docker and `deploy.sh` ask `/healthz`.

**Tests**: own test_health. (`test_health_encryption` belongs to intake.)

**README.md**
```
# health
Is the server alive, and do its database and Redis answer?
- Addresses (without /api/v1): /healthz, the process is up (Docker and deploy.sh ask it); /readyz, the database and Redis
  answer too, else 503.
- The admin console shows the same checks (`service.CHECKS`).
- A check waits at most 3 seconds and uses its own connection.
```

## intake

Wave 4. Today: `router.py` 340 lines; no service yet. Unchanged: `questionnaire.py`, `rules.py`, `bridge.py` (pure; copies of the
website's logic, tests compare the two), `models.py`.

**Frozen**: those three files and `models.py` (therapists, play).

**schemas.py**: `AnswersIn`, `RoundOut`, `RoundSummary`, `VoiceLink`, `VoiceNote`, `FileLink`, `QuestionnaireOut`.

**repository.py**
- `round_of(db, child_id, number)` 64 and `lock_round(db, child_id, number)` 64-67: `with_for_update(key_share=True)` with its
  comment.
- `answers_of(db, round_id)` 79-81, `saved_answers(db, round_id)` 257 (whole rows), `upsert_answer(db, round_id, question_id,
  value, secret, user_id)` 135-148 (constraint `uq_intake_answers_round_id`).
- `rounds_of(db, child_id)` 159, `last_round(db, child_id)` 242-244.
- `has_full_plan(db, round_id)` 170-171, `newest_plan(db, child_id)` 177, `last_answer_at(db, round_id)` 180.

**service.py** (new)
- `_round(db, child_id, number, create_first, lock)` 61-75, `_out`, `get_round`, `list_rounds`, `_has_this_quick_plan`,
  `voice_link`, `voice_note`, `file_link`, `active_questionnaire`.
- `save_answers` (56 lines) becomes: child, round, 409 round_finished, `_checked(db, r, child_id, answers)` 108-128 (every answer is
  valid or nothing is saved; returns which ones are health answers), the consent 129-130, `_store(...)` 131-148 (health answers
  encrypted in `secret`), commit.
- `finish_round` (49): the choice of the missing questions 210-217 becomes `_missing(r, answers, health, quick, today)`.
- `start_next_round` (50): the three refusals 245-251 become `_check_ready(last)`, copying the answers 257-282 becomes
  `_carry_over(...)`; the inner `health_question` becomes a function of the file.

Import `create_plan` by name (`from app.modules.plans.service import create_plan`) and call the queue as `refine.enqueue(...)`
(`from app.modules.plans import refine`): tests replace exactly these two. `tests/test_therapist_form.py:10` and `:148` change from
`intake.router` to `intake.service`; that is the only change in that file.

**router.py**: `router` (prefix /children) and `sets` (prefix /intake), both tags intake; main.py knows the name `sets`.

**Order and transactions**
- save_answers: the first round is added and flushed before the answers are checked; an error leaves nothing, because the
  commit comes last. Do not commit earlier.
- finish_round: `lock_round` first (a second press waits), then 409 round_finished or 200 with the plan that is there, then the
  consent (403), quick_not_offered, round_incomplete. `completed_at`, the plan and its rows go in **one** commit (`create_plan`
  does not commit). `refine.enqueue` only after the commit: the worker must find the plan.
- start_next_round: add, flush (the id), copy, one commit.

**Product rules**: 2: without an answer the cautious choice, `bridge.p_view` adds `_hold` (no exercises) and `_restrictions`;
4: finish_round 225, `answers_in_use` puts a therapist's answer over the parent's. Health answers need the consent
`health` and are stored encrypted only.

**Tests**: own test_intake_bridge, test_intake_questionnaire, test_intake_quick, test_intake_rounds, test_intake_rules,
test_intake_save, test_intake_voice, test_questionnaire, test_health_encryption. Run too: test_therapist_form,
test_plan_create, test_plan_refine, test_today_daily.

**README.md**
```
# intake
The questions about the child: saving answers a few at a time, finishing a round (which makes the plan), and a new round
every 3 months.
- Addresses: /children/{id}/intake, /children/{id}/intake/{number}, .../finish, .../voice, .../voice-link, .../file-link,
  /intake/questionnaire.
- A round keeps its question set for good: P1-P41 (rules.py) or the CEO's questionnaire of 16 Oct 2026 (questionnaire.py).
  bridge.py reads the new answers as P answers for the plan, the games and the assistant.
- Finishing a round and making the plan are one step: there is never a finished round without a plan. With AI_PLAN on, the
  worker looks at the plan afterwards (plans/refine.py).
- Health answers are saved only with the parent's consent, and encrypted. They stay when the consent is taken back.
- Product rule 2: "Not sure" or no answer means the cautious choice (bridge.py `_hold`, `_restrictions`).
- Product rule 4: a therapist's answer wins over the parent's (therapists/form.py `answers_in_use`).
- The same logic runs in the website; tests compare both with the same example children.
```

## kits

Wave 1, the pattern: every later worker copies its shape, so take the time for names. Today: `router.py` 209 lines,
`service.py` 26, `models.py` 61.

**Frozen**: `service.load_kits` (app/cli.py), `models.py`.

**schemas.py**: `KitOut`, `KitOrderIn`, `KitOrderOut`, `StatusChange`.

**repository.py** (r = router.py, s = service.py): `active_kits(db)` r 90, `orders_of(db, family_id)` r 152-154,
`all_orders(db)` r 181-182, `upsert_kits(db, rows)` s 21-23, `hide_kits_except(db, slugs)` s 24.

**service.py**: `KITS`, `load_kits`, `NEXT` with its comment, `_out` (keep `o.__dict__`), `_owner_family`, and the six address
functions `kits`, `order`, `family_orders`, `cancel`, `all_orders`, `move`. `order` (45 lines) splits by meaning:

| Piece | Lines | Meaning |
|---|---|---|
| in `order` | 105-108 | who orders, for which child |
| `_which_allergy(body)` | 109-111 | product rule 2: no order without the answer |
| in `order` | 112-114 | the box |
| `_check_delivery(db, body)` | 115-121 | district, address or pickup place |
| in `order` | 122-145 | phone, the order, audit, commit |

**router.py**: `router` (no prefix) and `admin_router` (prefix /admin/kit-orders), both tags "home kit". `kits` has no docstring
today: do not add one. The shape of one address, through the three files:

```python
# router.py
@router.get("/family/kit-orders")
async def family_orders(user: CurrentUser, db: Annotated[AsyncSession, Depends(get_session)]) -> list[KitOrderOut]:
    """The family's orders, newest first; every member sees them."""
    return await service.family_orders(db, user)

# service.py
async def family_orders(db: AsyncSession, user: User) -> list[KitOrderOut]:
    """Every member of the family, so that a helper knows when the box comes."""
    family_id, _ = await family_of(db, user)
    return [_out(o) for o in await repository.orders_of(db, family_id)]

# repository.py
async def orders_of(db: AsyncSession, family_id: uuid.UUID) -> list[KitOrder]:
    """Newest first."""
    query = select(KitOrder).where(KitOrder.family_id == family_id).order_by(KitOrder.created_at.desc())
    return list(await db.scalars(query))
```

**Order and transactions**
- order: owner_only, not_found, allergy_needed, unknown_kit, invalid_district, address_needed, unknown_place, invalid_phone;
  then add, flush (the id for the audit entry), audit, commit.
- cancel, move: change, audit, commit. There are no locks today; add none.
- load_kits: two statements, one commit.

**Product rules**: 2 (material allergies): `_which_allergy` in `order`, and in `move` 202-205 (an order with an allergy is confirmed
only after our team checked the box). 6: `order` (107) and `cancel` (165) compare the row with the own family.

**Tests**: own test_kits.

**README.md**
```
# kits
The Home Kit: the box of tools a family can order for a child, by courier or for pickup at a partner centre.
- Addresses: /kits (the boxes), /family/kit-orders (order, list, cancel), /admin/kit-orders (our team moves an order on).
- The boxes come from app/content/kits.json; after each change to it: `uv run python -m app.cli load-kits`.
- Only the family's owner orders or cancels; every member sees the orders. No money passes here yet.
- Steps: placed, confirmed, shipped, delivered (`service.NEXT`). The owner can cancel an order while it is placed, our team
  until it is shipped.
- Product rule 2: no order without an answer about material allergies; with an allergy the order is confirmed only after
  our team checked the materials. The answer is stored encrypted.
- An order keeps the price and the items of its day. When the family is deleted it stays for accounting, no longer linked
  to the family or the child. Once it is delivered or cancelled, a nightly job clears its phone, address and allergy
  answer (B187); the admin list then shows an empty phone and allergy "no", because the address knows only yes or no.
```

## pilot

Wave 2. Today: `router.py` 196 lines, `service.py` 21. `rules.py` is pure (who is retained, who is quiet) and does not change.

**Frozen**: `service.link_for` (accounts, at sign-up), `clean_code`; `rules.py` (tests); `models.py`.

**schemas.py**: `CenterLinkIn`, `CenterLinkOut`, `DayCount`, `RegionCount`, `CenterCount`, `QuietFamily`, `PilotOut`.

**repository.py** (s = service.py)
- `signups_by_code(db)` 49-55 (a dict), `center_links(db)` 56, `link_by_code(db, code)` s 21, `link_names(db)` 159 (a dict).
- `parents(db)` 150-157 (person and family, only who finished sign-up), `done_days(db)` 135 and `tried_days(db)` 136-140 (pairs of
  family and Tashkent day; keep `TASHKENT.key`), `revenue(db)` 179-185 (sum and number of families).

**service.py**: `CODE`, `clean_code`, `link_for`, `_links`, `center_links`, `add_center_link`, `active_days`, `pilot`. Out of `pilot`
(50 lines) goes the list of quiet families 164-178 as `_quiet(parents, days, signed_on, today)`.

**router.py**: `router` (prefix /admin, tags pilot).

**Order and transactions**: add_center_link: 422 invalid_ref_code, add, flush in a `try`; IntegrityError: rollback, 409
code_taken, and no row is read after it. Then audit, commit, the new list.

**Product rules**: none. The pilot numbers are for admins only and name no child.

**Tests**: own test_pilot. Run too: test_accounts_me (the ref code at sign-up).

**README.md**
```
# pilot
The numbers of the pilot for our team, and the links that tell which centre sent a family.
- Addresses (admins only): /admin/center-links, /admin/pilot.
- Used by: accounts asks `service.link_for` at sign-up; the first known code stays on the account.
- rules.py: when a family counts as retained, and when it is "quiet" (we should call it).
- A day counts when an exercise or a game was marked done on it, or when a child of the family made at least one try in a
  game (Tashkent time).
- The money is the sum of the payments taken by hand (module billing). The payments of a deleted family are deleted too, so
  the sum can fall.
```

## places

Wave 3. Today: `router.py` 252 lines, `bookings.py` 228, `clinic.py` 116, `reminders.py` 56; no service.py yet.

**Frozen**: `reminders.send_due` and `reminders.BY_SMS` (the worker; a test replaces BY_SMS, so it is read when the job runs),
`models.py` (kits reads `Place`).

**schemas.py**: from router `PlaceLang`, `PlaceIn`, `PlaceChange` (with its docstring), `PlaceOut`, `PlaceView`, `ReportIn`; from
clinic `MyPlace`, `SlotIn` (with the validator `_mode`), `SlotOut` (first line
`__module__ = "app.modules.places.clinic"  # keeps its name in openapi.json`); from bookings `FreeSlot`, `BookingIn`,
`BookingOut`, `ClinicBooking`, `Decision` (first line `__module__ = "app.modules.places.bookings"  # ...`).

**models.py** gets one constant: `OPEN = (BookingStatus.booked, BookingStatus.confirmed)` from bookings 32 (both a query and the
rules need it).

**repository.py** (r router, c clinic, b bookings, m reminders)
- `all_places(db)` r 115-117, `open_places(db, need)` r 201-203, `reported_by(db, user_id)` r 206 (a set),
  `has_reported(db, place_id, user_id)` r 247.
- `places_of_clinic(db, user_id)` c 60, `slots_from(db, place_id, start)` c 68-70, `slots_near(db, place_id, specialist, start, end)`
  c 87-94, `is_booked(db, slot_id)` c 111.
- `free_slots(db, place_id, now)` b 96-102, `bookings_of_child(db, child_id)` b 136-141, `bookings_of_place(db, place_id, now)`
  b 180-185.
- `due_reminders(db, now, until)` m 29-40: booking, slot, place, person.

**Service files**
- `service.py` (new, the places): `PRICE_FRESH`, `REQUIRED`, `_check`, `_check_clinic`, `_out`, `_km`, `list_places`, `add_place`,
  `change_place`, `search` (keep `p.__dict__` and the `ponytail:` note), `report`.
- `clinic.py`: `AHEAD`, `my_place`, `my_places`, `slots`, `add_slot`, `delete_slot`.
- `bookings.py`: `_out`, `_clinic_out`, `_clinic_booking`, `free_slots`, `book`, `family_bookings`, `family_cancel`,
  `clinic_bookings`, `confirm`, `clinic_cancel`. It imports `clinic.my_place`.
- `reminders.py`: everything stays, only its query moves.

**router.py**: `admin_router` (/admin/places), `router` (/places), both tags places; `clinic_router` (/clinic, tags clinic);
`bookings_router` (no prefix, tags booking); the last two replace the lines of Step 0. `Clinic = Annotated[User,
Depends(require_role(Role.clinic))]` moves here. `add_place`, `change_place`, `my_places`, `delete_slot` and `clinic_cancel` have no
docstring today: add none.

**Order and transactions**
- add_place: the rules, the clinic, add, flush (the id), audit, commit. change_place: 404, invalid_place, the new values are set on
  the row, then checked: an error means no commit, so nothing is saved.
- book: 422 slot_gone, 422 mode_not_offered, add, flush in a `try`; IntegrityError (`uq_bookings_one_per_slot`): rollback and 409
  slot_taken, no row is read after it. Then audit, commit.
- Cancelling a cancelled booking answers 200 and changes nothing: no audit entry, no commit.
- report: a second report by the same person answers 204 and changes nothing.
- send_due: one commit for all reminders of a run.

**Product rules**: 6: `book` and `family_bookings` through `get_visible_child`; a clinic only through `clinic.my_place` (404).

**Tests**: own test_places_admin, test_places_search, test_clinic_slots, test_bookings, test_visit_reminders. Run too:
test_worker (one known failure on Windows), test_kits.

**README.md**
```
# places
"Find help": places for children with special needs, the free times of clinics, and bookings.
- Addresses: /places (search, report, free times), /admin/places, /clinic/places (a clinic's own places and times),
  /clinic/bookings, /children/{id}/bookings.
- service.py: the places. clinic.py: a clinic's places and times. bookings.py: book, confirm, cancel.
- reminders.py: a job of the worker, every 5 minutes. Today it only marks the reminders; no SMS is sent (`BY_SMS`).
- Search order: free state centres first, then by distance, or else the parent's own district and region.
- The database itself refuses a second booking of the same time, so two families can never both get it.
- The family pays the clinic directly; no money passes here. A clinic sees the child's name and birth date, and the phone of
  the person who booked (empty if the account has only an email), only for bookings at its own places.
- Product rule 6, also for clinics: another clinic's place does not exist (404, `clinic.my_place`).
```

## plans

Wave 4. Today: `service.py` 228 lines, `refine.py` 98, `router.py` 74. Unchanged: `engine.py`, `safety.py`, `ai_plan.py` (no
database in them), `models.py`.

**Frozen**: every function of `service.py` (intake, today, therapists, assistant use them), `schemas.ReasonOut`,
`refine.enqueue` and `refine.refine` (the worker, intake; tests replace `refine.enqueue`), `ai_plan.condition_words`,
`engine.DAYS`, `safety.P14_TAGS`, `plan_facts`, `Therapist`; `models.py`.

**schemas.py**: `PlanOut` joins the six that are there.

**repository.py** (s service, r router, f refine)
- For the library: `approved_langs(db)` s 30 (with `servable()`: product rule 3), `active_exercises(db)` s 44,
  `exercise_titles(db)` s 50.
- The plan: `newest_plan(db, child_id)` s 126 and f 50, `items_of(db, plan_id, only)` s 175-178, `exercise_info(db, ids)`
  s 179-181, `done_marks(db, item_ids)` s 186-190, `reasons_of(db, plan_id)` r 49, `paused_on(db, plan_id)` s 160.
- Levels: `exercise_items(db, plan_id)` s 136-140, `feelings(db, plan_id)` s 143-148 (oldest first),
  `fixed_levels(db, child_id)` s 152-154.
- refine.py: `is_started(db, plan_id)` f 53-55, `lock_child(db, child_id)` f 84 (returns the child), `lock_plan(db, plan_id)` f 85.

**service.py**: what is there, plus `current_plan` (r 47-60) and `today` (r 67-74). `create_plan` (63 lines) splits: asking the AI 77-85
becomes `_ask_ai(...)` (returns choice and sources, adds the `AiUsage` row), the rows 100-120 become `_add_rows(db, plan, built,
sources)`. Its arguments do not change.

**refine.py** keeps its name, its three sessions and its comments; only the queries move.

**router.py**: `router` (prefix /children, tags plans), two addresses.

**Order and transactions**
- `create_plan`: add the plan, flush (its id), add items and reasons. **It never commits**: intake, therapists and refine save it
  together with their own change.
- refine: session 1 reads and closes; the AI works without a session (up to a minute); session 2 saves the cost; session 3
  locks the child, then the plan, in this order, then asks `_untouched` again, reads the answers again, makes the plan. Nothing
  of the AI's choice allowed: rollback. Keep the order of the two locks: a done mark and a new plan wait on them.

**Product rules**: 2 in `safety.plan_facts`, `safety.exclusion_reason` and `engine.allowed_exercises`; the AI's choice goes through the
same rules in `engine.build_plan`. 3 in `library` (no approved video: never in a plan). 4 in `safety.plan_facts` (a `Therapist`
value wins) and `exercise_levels` (a fixed level wins over the ratings).

**Tests**: own test_plan_ages, test_plan_ai, test_plan_create, test_plan_engine, test_plan_read, test_plan_refine,
test_plan_safety, test_plans_tables. Run too: test_today_done, test_today_pause, test_free_limits, test_approved_only,
test_intake_quick, test_therapist_rebuild, test_summaries.

**README.md**
```
# plans
The 4-week plan: making it from a finished round of questions, reading it, and today's tasks.
- Addresses: /children/{id}/plan, /children/{id}/today.
- service.py: making and reading a plan. engine.py: builds it by rules. safety.py: which exercises are allowed.
  ai_plan.py: the AI may choose, only inside these rules. refine.py: the worker does that after the parent's request.
- Used by: intake (finishing a round makes the plan), therapists (a changed form makes a new one), today, assistant.
- `service.create_plan` never commits: the caller saves the plan together with its own change.
- Old plans stay as history; the newest is the current one. A paused day moves the rest one day later.
- On Free a family sees the first days only (`service.free_days`).
- Product rule 2: safety.py; without an answer the cautious choice. Rule 3: no exercise without an approved video
  (`service.library`). Rule 4: what a therapist set wins (safety.py `plan_facts`, `service.exercise_levels`).
```

## play

Wave 5, the largest. Today: `router.py` 533 lines, `cards.py` 167, `progress.py` 142, `tries.py` 64, `service.py` 29.
Unchanged: `skill.py` (pure arithmetic), `models.py` with `forget_voices` (children needs it there).

**Frozen**: every name of `tries.py` (the worker, tests, `migrations/env.py` and the pushed migration 0015 import it),
`models.py`, `service.tier_tops`, `service.speed_is_open`.

**schemas.py**: from router `AccessSettings`, `RunOut`, `RunChange`, `TryIn`, `TriesStored`, `SkillOut`, `Placement`, `SessionOut`,
`SessionChange`, `GameOut`, `SlotOut` (first line `__module__ = "app.modules.play.router"  # keeps its name in openapi.json`),
`GamesOut`; from cards `UploadKind`, `CardUpload`, `CardIn`, `CardChange`, `CardOut`; from progress `StepRef`, `WeekLevel`,
`AreaProgress`, `ProgressOut`, `TherapistAreaProgress`, `TherapistProgressOut`. Four have docstrings: keep them.

**repository.py** (r router, s service, c cards, p progress, t tries)
- Settings and runs: `upsert_access(db, child_id, values)` r 73-74, `latest_run(db, child_id)` r 129-131.
- Tries: `session_ids(db, child_id)` r 207, `add_tries(db, rows)` r 216-218 (returns the ids that are new),
  `upsert_game_played(db, child_id, game, first_played, top_level)` r 222-236, `recent_access_events(db, child_id, limit)` s 21-23,
  `try_counts(db, child_id, since)` p 132-136.
- Tiers and levels: `tiers(db, child_id)` r 251 and s 14, `count_clean_tries(db, child_id, games, since)` r 257-269,
  `can_do_tries(db, child_id, games, since)` r 285-296, `upsert_snapshot(db, child_id, area, week, values)` r 317-322,
  `skill_levels(db, child_id)` r 329 and p 74, `snapshots(db, child_id)` p 76.
- The first guess: `last_finished_round(db, child_id)` r 331-336, `plain_answers(db, round_id)` r 337-344 (a dict).
- Games: `seconds_on(db, child_id, day)` r 423-427, `games_played(db, child_id)` r 511.
- Cards: `cards_of(db, child_id)` c 99, `card_count(db, child_id)` c 109.
- The monthly parts: `add_part(db, table, start, end)` t 27-32, `drop_part(db, table)` t 37, `part_names(db)` t 42-47,
  `remove_tries_before(db, moment)` t 58. They take `AsyncSession | AsyncConnection` like today, and the table's name: the
  repository must not import `tries.py` (a circle).

**Service files**
- `scoring.py` (new; what a batch of tries changes): `save_tries`, `_open_tiers`, `_write_snapshots`, `_move_skills`,
  `skill_rows`. Out of `save_tries` (53 lines) goes 220-236 as `_note_games_played(db, child_id, new)`.
- `service.py`: `tier_tops`, `speed_is_open`, `get_access`, `save_access`, `_run_out`, `start_run`, `latest_run`, `change_run`,
  `get_skills`, `_skills_out`, `place`, `seconds_today`, `_session_out`, `start_session`, `update_session`, `choose`. It
  imports `scoring`; `scoring` never imports `service`.
- `cards.py`, `progress.py`, `tries.py` keep their names; only addresses, classes and queries leave them.

**router.py**: `router` (prefix /children, tags play), `cards_router` (prefix /children, tags "my voice"), `progress_router`
(prefix /children, tags play), `progress_therapist_router` (prefix /therapist, tags play); the last three replace the lines of
Step 0. The body of `save_tries` stays `Annotated[list[TryIn], Field(max_length=500)]` here.

**Order and transactions**
- save_tries, all in **one** commit at the end: too old tries out, the month's part made (`tries.add_month`), tries stored, games
  played, the clean tries move the levels, tiers open, this week's snapshots. A batch sent twice changes nothing: only the
  ids that `add_tries` returns go on. The tiers must be counted after the tries are stored.
- `get_skills` and `choose` are GETs that write: `skill_rows` adds a first guess for a new child, and they commit it. Keep it.
- save_access: the settings and `child.prefs["access"]` in one commit.
- start_run, start_session, add_card, change_card: commit, then `db.refresh`.
- choose: after 20 minutes today an empty answer, before any other query. start_session: 409 daily_limit.
- add_card: 409 too_many_cards, then the consent, then the files. change_card and delete_card remove the old file **before** the
  commit, as today. Call `storage` through its module.

**Product rules**
- 5: the line `clean = [...]` in save_tries (237): an access event or a skipped try never moves a level; also the filters in
  `count_clean_tries` and `can_do_tries`, and `skill.speed_open`. Put the comment `# product rule 5` on all of them.
- 1: `progress._areas` gives only `skill.shown_level` (1 to 100, nothing under 10 clean tries); θ goes out only in
  `get_skills`, for choosing games. 6: `get_visible_child`, `get_shared_child`.

**Tests**: own test_play_access, test_play_cards, test_play_clean, test_play_games, test_play_progress, test_play_skill,
test_play_tables, test_play_tries. Run too: test_children_prefs, test_child_consents, test_pilot, test_delete, test_worker.

**README.md**
```
# play
The child's games: access settings, the play check, the tries, the skill levels, today's games, the My Voice cards and
the progress panel.
- Addresses under /children/{id}: /access, /play-check, /tries, /skills, /game-sessions, /games, /voice-cards, /progress;
  and /therapist/children/{id}/progress.
- service.py: settings, play check, sittings, choosing games. scoring.py: storing tries and what they change. cards.py: My
  Voice. progress.py: the panel. skill.py: the arithmetic of levels and tiers, no database.
- tries.py: every night the worker deletes the tries older than 90 days. The table `tries` has one part per month, so a
  whole old month goes at once. The levels, week by week, and the list of games played stay.
- A batch of tries that is sent twice is stored once. 20 minutes of games a day, then the games sleep until tomorrow.
- Product rule 5: a missed tap (access event) is stored, but never moves a level (`scoring.save_tries`).
- Product rule 1: adults see a level from 1 to 100, never a percentage (`skill.shown_level`); the child sees no number.
- A recorded voice needs the consent "voice_recording"; taking it back deletes the recordings.
```

## privacy

Wave 2. Today: `router.py` 83 lines, `service.py` 55. No schemas.py: the export is a file, the delete has no body.

**Frozen**: `service.erase_user` (accounts), `purge_files` (the worker), `child_tables` (test_export); `models.py`
(`StorageCleanup`, used by children and clips).

**repository.py** (r router, s service)
- For the export: `child_row(db, child_id)` r 48-56, `rows_about(db, table, parent, child_id, parent_ids)` r 59-64 (both return
  plain dicts; they read `Base.metadata`, so a new table is in the file without a change).
- `owned_family(db, user_id)` s 35-37, `child_ids(db, family_id)` s 39, `remove_children(db, family_id)` s 41,
  `remove_family(db, family_id)` s 42, `cleanup_jobs(db)` s 51.

**service.py**: `child_tables`, `_readable`, `export(db, user, child_id)` (returns the file's name and its data), `delete_account(db,
user)` (403 ask_admin, then `erase_user`), `erase_user`, `purge_files`. The line `from app import models  # noqa: F401` stays here:
it makes every table known. The text at the top of router.py explains the export: take it along.

**router.py**: `router` (prefix /children), `me_router` (prefix /me), both tags "your data". Here stay `jsonable_encoder`,
`JSONResponse`, the header `Content-Disposition` and `session.clear(response)`.

**Order and transactions**
- export: the audit entry and its commit come before the answer is sent. Two filters stay in `rows_about` (B185, 17 Dec):
  no section L of `therapist_answers`, and only the owner's own `chats` (so it also takes the `user_id`).
- erase_user: `forget_files` for each child, delete the children, the family, then the audit entry, then the person; it
  commits by itself (accounts relies on it). The rest goes by ON DELETE CASCADE, or only loses its link (SET NULL). Its
  docstring says "everything about them": write there too what stays (see the README).
- purge_files: one commit per prefix, on purpose: after a crash only the rest is done again.

`_download_as` (B182, 17 Dec, after this plan was written; so router.py lines moved) makes the header: it stays in router.py.

**Product rules**: 6: `export` through `get_visible_child` and `require_owner`.

**Tests**: no own file. Run: test_delete, test_export, test_admin_delete_user, test_clips.

**README.md**
```
# privacy
Your data: everything stored about a child as one file, deleting an account, and deleting files.
- Addresses: GET /children/{id}/export (the family's owner), DELETE /me (a parent deletes their own account).
- The export is made from the database's own description: every table with a `child_id`, and every table under one of
  them. A new table is in the file without changing this code. Encrypted answers are written out readable. Two
  things stay out (B185): the therapist's scores (section L, product rule 1) and other people's own chats about the child.
- Used by: accounts (an admin deletes a person with `service.erase_user`), children and clips (`StorageCleanup`: files to
  delete), the worker (`service.purge_files`, every night).
- Deleting an account also deletes the family this person owns and its children: in the database at once, the files with
  the next nightly job (03:30 in Tashkent).
- Some rows stay and only lose their link to the person: Home Kit orders (without the phone, the address and the allergy
  answer once the order is finished, see module kits), the audit log, feedback, reports about a place, what the AI cost; what a helper or a therapist added for a child
  of another family (answers, done and paused days, clips and replies, voice cards, bookings); and, from staff, video
  approvals and reviews, recorded payments, a clinic's places.
- Staff and therapist accounts are closed by an admin.
```

## therapists

Wave 5. Today: `form.py` 518 lines, `router.py` 311, `service.py` 34, `models.py` 110 with `stop_all`, `pending_for`,
`link_for_code`, `code_hash`, which stay there (children and auth need them; moving them makes a circle).

**Frozen**: `service.get_shared_child`; in `form.py` `answers_in_use`, `therapist_input`, `child_limits`,
`latest_parent_answers`, `plan_inputs`, `rebuild_plan`; `models.py`.

**questions.py** (new, pure: which values each question takes and what they replace): from form 59-176 and 308, unchanged:
`one_of`, `Level`, `Text`, `CpType`, `must_not`, `MustNot`, `Goals`, `Exercises`, `SECTION_L`, `section_l`, `FORM`, `HEALTH`,
`required`, `GMFCS_TO_P12`, `replaces`, `REPLACING`, `REBUILDS`. These four classes are not in openapi.json.

**schemas.py**: from router `TherapistInvite`, `ShareOut`, `InviteOut` (first line
`__module__ = "app.modules.therapists.router"  # keeps its name in openapi.json`), `SharedChild`, `Accept`; from form `UpdatedBy`,
`Message`, `InUse`, `ProfileIn`, `ProfileOut`, `FormIn`, `FormOut`, `PlanReasons`.

**repository.py** (r router, f form, s service)
- Shares: `shared_with(db, child_id, therapist_id)` s 20-29 (child and link), `open_links(db, child_id)` r 115-116 and 181-185
  (by creation), `person_with(db, email, phone)` r 124, 137, `has_open_link(db, child_id, email, phone, therapist_id)` r 127-130,
  140-143, `is_shared(db, child_id, therapist_id)` r 241-247, `waiting_invites(db, therapist_id)` r 260-269,
  `shared_children(db, therapist_id)` r 292-297.
- The form: `therapist_answers(db, child_id, questions)` f 199-205 (answer, name, profession; oldest first),
  `answers_by(db, child_id, therapist_id)` f 411-413, `answer_row(...)` f 471, `upsert_answer(...)` f 476-488 (constraint
  `uq_therapist_answers_child_id`), `known_exercises(db, ids)` f 463.
- The parent's side: `saved_answers(db, round_id)` f 251-255, `questionnaire_of(db, round_id)` f 261 and 278,
  `latest_round_id(db, child_id)` f 266-268, `last_finished_round(db, child_id)` f 287-292 and 325-330 (the whole round; one
  caller needs only its id), `exercise_limits(db)` f 299, `newest_plan(db, child_id)` f 333 and 509, `reasons_of(db, plan_id)` f 512.

**Service files**
- `service.py` (shares): `get_shared_child`, the logger `app.therapists`, `INVITE_TTL`, `MAX_OPEN`, the invite texts with their
  comments, `_out`, `invite`, `shares`, `stop`, `_shared`, `_accept`, `my_invites`, `accept_link`, `accept_phone`, `my_children`,
  `my_child`. `invite` (74 lines) splits: checks 111-117 stay; the email and the phone branch 120-145 are the same steps, one
  `_whom(db, child_id, body)` returns email, phone and therapist id; the write 149-160 stays; 161-171 becomes
  `_tell(sms, mail, user, link)`.
- `form.py` keeps its name and the text at its top: `_therapist_rows` and the frozen six, `_saved_answers`, `_round_answers`,
  (both take `health`: without the consent the health answers are left out, B186), `_not_asked`, `in_use`, `_profile`, `get_profile`, `set_profile`, `_form`, `_profession`, `get_form`, `save_form`,
  `plan_reasons`. `save_form` (54 lines) splits: 450-465 becomes `_checked(db, answers)` (all valid, or 422), 468-488 becomes
  `_store(db, child_id, user_id, clean)`.

**router.py**: four objects, because their order is the order in openapi.json: `router` and `form_router` (prefix /children),
`therapist_router` and `form_therapist_router` (prefix /therapist), all tags therapists; the two `form_` ones replace the lines of
Step 0. `sms`, `mail` and `ai` stay dependencies here (tests replace them). Only here the name `Therapist` means the
signed-in therapist; in form.py it is `plans.safety.Therapist as TherapistInput`.

**Order and transactions**
- invite: child, owner, consent, Free limit, too_many_shares, then the address; add, flush (the id), audit, commit, refresh, and
  only then SMS or email. A failed message is logged; the invite stays. The link's code is in this one answer, never again.
- _accept: invite_not_found, already_shared, change, audit, commit, then `get_shared_child` (which can still say 404).
- save_form: child, profile_needed, all answers checked, consent, stored, audit, `rebuild_plan`, **one** commit for the answers and
  the new plan. The AI may be asked inside this transaction; that is task B176, leave it.
- my_child: audit and commit on every view. my_children leaves out children whose consent was taken back.
- There are no row locks here; add none.

**Product rules**: 4 in `answers_in_use` (with `questions.replaces`) and `therapist_input`: the newest answer wins, but every
restriction (T6) and every excluded exercise (T8) counts. 2 in `child_limits` (no answers yet: every restriction) and in
`therapist_answers`: it does **not** ask whether the share is still active, and a deleted therapist's answers count too. 1:
`in_use` never shows section L, and neither does the export of privacy (B185). 6 in `get_shared_child` (404).

**Tests**: own test_therapists, test_therapist_form, test_therapist_rebuild, test_therapist_section_l. Run too:
test_invite_sms, test_auth_telegram, test_free_limits, test_helpers, test_child_consents, test_clips, test_play_progress,
test_intake_questionnaire, test_plan_ai, test_plan_refine, test_assistant_chat, test_summaries.

**README.md**
```
# therapists
A child shared with a therapist: the invite, the share, and the therapist's form, whose answers win over the parent's.
- Addresses: /children/{id}/therapists (the owner invites and stops), /children/{id}/answers-in-use, /therapist/invites,
  /therapist/children, /therapist/profile, /therapist/children/{id}/form, .../plan-reasons.
- service.py: invites and shares. form.py: the form and what it changes. questions.py: which values a question takes.
- Used by: every address of a therapist about a child starts with `service.get_shared_child`; intake, plans and assistant
  read the answers through form.py (`answers_in_use`, `therapist_input`, `child_limits`).
- The share and the consent are checked on every request, so stopping one works at once. Opening a child is in the audit log.
- Product rule 4: a therapist's answer replaces the parent's. Two therapists: the newer answer, but every restriction.
- Product rule 2: the answers stay after the share ends or the therapist's account is deleted, so that no restriction quietly
  disappears. A change to T2 or T5-T8 makes a new plan in the same step.
- Product rule 1: the therapist's scores (section L) are never in the parent's answers (`in_use`) and not in
  the file that the owner can download (module privacy).
```

## today

Wave 4. Today: `router.py` 324 lines, `service.py` 42.

**Frozen**: `service.load_daily_questions` (app/cli.py), `service.daily_updates` (intake), `service.DAILY` (a test), `models.py`.

**schemas.py**: `DoneIn`, `FeelingIn`, `DoneOut`, `GameDoneIn`, `GameDoneOut`, `DailyOut`, `DailyIn`, `OfflineVideo`.

**repository.py** (s = service.py)
- Done: `exercise_item(db, plan_id, day, exercise_id)` 76-83, `game_items(db, plan_id, day)` 128-134,
  `add_done(db, child_id, item_id, day, user_id)` 89-94 and 141-146 (the same; returns whether it is new),
  `done_of(db, item_id)` 98 and 150, `done_with_item(db, done_id, child_id, plan_id)` 165-176 (exercises only: a game has no
  easy / hard).
- Pause: `add_pause(db, plan_id, day, user_id)` 195-199, `remove_pause(db, plan_id, day)` 210.
- The question: `active_questions(db)` 219, `answer_on(db, child_id, day)` 248-250, `upsert_answer(...)` 267-275,
  `upsert_questions(db, rows)` s 21-23, `hide_questions_except(db, ids)` s 24-28, `answers_since(db, child_id, since)` s 36-41.
- `upcoming_videos(db, plan_id, days, lang)` 304-312, with `servable()`: product rule 3.

**service.py**: what is there, plus `_out`, `mark_done`, `mark_game_done`, `rate_done`, `pause_today`, `resume_today`, `question_on`,
`todays_question`, `answer_question`, `offline_videos`. `mark_done` and `mark_game_done` share 86-98 = 138-150: one
`_tick(db, user, child_id, plan, item)`: 409 not_yet, insert, commit, read; returns the row and whether it is new.

**router.py**: `router` (prefix /children, tags today). mark_done and mark_game_done get `(answer, created)` and set
`response.status_code = 200` when it was there already; the decorators keep `status_code=201`.

**Order and transactions**
- mark_done: plan (404), Free limit (403), the item (404), not_yet (409), insert with `on_conflict_do_nothing`, commit, read. Keep the
  insert as it is: `plans.refine` locks the child and the plan and counts on this insert to wait.
- offline_videos: the plan, the Free limit, then the child's language.
- Every day is a Tashkent day: `datetime.now(TASHKENT).date()`, never `date.today()`.

**Product rules**: 3 in `upcoming_videos`; 6 through `plans.service.current_plan_of` and `get_visible_child`; 4 by using
`plans.service.exercise_levels` for the level.

**Tests**: own test_today_daily, test_today_done, test_today_game_done, test_today_pause, test_today_videos. Run too:
test_approved_only, test_plan_refine, test_free_limits, test_assistant_chat.

**README.md**
```
# today
Daily use: marking an exercise or a game done, how it went, pausing a day, the daily question, videos for offline use.
- Addresses under /children/{id}: /done, /done-games, /pause, /daily, /videos. Today's tasks come from plans (/today).
- One tap is enough, and a second tap changes nothing (200 instead of 201).
- Two "hard" in a row lower an exercise's level, two "easy" raise it, unless a therapist fixed it (module plans).
- A paused day is not a missed day: the rest of the plan moves one day later.
- The daily questions come from app/content/daily.json; after each change: `uv run python -m app.cli load-daily-questions`.
  Their answers go into the child's next round of questions (intake asks `service.daily_updates`).
- Product rule 3: only approved videos get a link (`repository.upcoming_videos`). The links work for 7 days.
- Every day is a Tashkent day.
```

## videos

Wave 3. Today: `router.py` 204 lines, `service.py` 109, `models.py` 103 with `servable()`, which stays there (plans and today
put it into their queries).

**Frozen**: `service.load_exercises`, `load_placeholders`, `add_video_file` (app/cli.py), `PLACEHOLDER_FILES` (a test),
`models.servable`, `models.py`. `LIBRARY` and `PLACEHOLDER_FILES` count folders upwards, so service.py stays in this folder.

**schemas.py** (has `VideoFile`, `NewVideo`, `VideoOut`): `UploadLink`, `ReviewNote`, `ReviewItem(VideoOut)`, `Decision` (first line
`__module__ = "app.modules.videos.router"  # keeps its name in openapi.json`), `ApprovedVideo`, `FamilyVideo`.

**repository.py** (r router, s service)
- The library: `upsert_exercises(db, rows)` s 29-31, `hide_exercises_except(db, ids)` s 32-34, `exercise_is_active(db, id)` s 74.
- Files: `add_placeholder(db, exercise_id, lang, key)` s 54-67 (returns whether it is new), `lock_video_of(db, exercise_id, lang)`
  s 84-86, `lock_video(db, video_id)` r 150.
- Reading: `videos_with_status(db, status)` r 98-103 (video and exercise), `reviews_of(db, video_ids)` r 106-108,
  `approved_langs(db)` r 176, `approved_video(db, exercise_id, lang)` r 196; the last two with `servable()`.

**service.py**: what is there, plus `upload_link`, `register`, `review_queue`, `decide`, `approved`, `watch`. No function needs a split.

**router.py**: `router` (/admin/videos), `review_router` (/review/videos), `family_router` (/videos), all tags videos. The alias
`Physio` with its comment stays here. `status` is the name of a query parameter: keep it.

**Order and transactions**
- register: unknown_exercise, wrong_storage_key, file_missing, then `_set_file`.
- decide: note_required, `lock_video`, 404, the review row, the new status, audit, commit. The lock: two decisions at once go one
  after the other.
- _set_file: `lock_video_of`, a new row if there is none, status `waiting_review` and no approval, flush (the id), audit, commit.
- load_placeholders: refused in production first; `load_exercises` commits by itself, then one commit for all clips.

**Product rules**: 3, the heart of it: `models.servable` (what a family may see), `Physio` (only a physiotherapist decides, not even an
admin), `decide`, and `_set_file` (a new file always waits for review again). Put `# product rule 3` on each.

**Tests**: own test_videos_family, test_videos_placeholders, test_videos_register, test_videos_review, test_videos_tables,
test_approved_only. Run too: test_today_videos, test_plan_create, test_therapist_form, test_clips.

**README.md**
```
# videos
The exercise library and one video per exercise and language. A physiotherapist approves every video first.
- Addresses: /admin/videos (upload and register), /review/videos (the physiotherapist), /videos (families).
- The library comes from app/content/exercises.json; after each change: `uv run python -m app.cli load-exercises`.
- A video is uploaded straight to the file storage with a link from `upload-link`, then registered.
- Product rule 3: `models.servable()` is the one definition of "a family may see it"; plans, today and this module use it.
  Only the role physio decides, not even an admin. A new file always waits for review again.
- Every decision is kept: when, which file, the note for the video team, and who (until that account is deleted).
- Placeholder clips (`load-placeholder-videos`) are for test servers; production refuses to load them.
```

# 3. openapi.json and the six classes with a file path in their name

**Answer: move each class to its `schemas.py` and write its old path as the first line of the class.** Nothing else.

```python
class InviteOut(ApiModel):
    __module__ = "app.modules.accounts.helpers"  # keeps its name in openapi.json

    id: uuid.UUID
```

| Class, new home | First line |
|---|---|
| `accounts/schemas.py` InviteOut | `__module__ = "app.modules.accounts.helpers"` |
| `places/schemas.py` SlotOut(SlotIn) | `__module__ = "app.modules.places.clinic"` |
| `places/schemas.py` Decision | `__module__ = "app.modules.places.bookings"` |
| `play/schemas.py` SlotOut | `__module__ = "app.modules.play.router"` |
| `therapists/schemas.py` InviteOut | `__module__ = "app.modules.therapists.router"` |
| `videos/schemas.py` Decision | `__module__ = "app.modules.videos.router"` |

Why it works. FastAPI leaves the naming to pydantic (`fastapi/_compat/v2.py`, `get_definitions`). Pydantic uses the short
class name; only when two classes share it, it uses the long one, built from `__module__` and the class name
(`pydantic/_internal/_type_refs.py`, `model_type_ref`; `pydantic/json_schema.py`, `get_defs_ref`). The folder is not used.

Proof, on copies of `app/` outside the repository (FastAPI 0.143.2, pydantic 2.14.1):

| Copy | openapi.json |
|---|---|
| unchanged (control) | byte-identical, 120 paths |
| all 143 schema classes of all modules moved to `schemas.py`, nothing else | differs, only in these six names (28 lines) |
| the same, plus the six lines above | **byte-identical**; ruff and mypy strict clean; no import circles |

Two rules follow for everyone:
- Never add a schema class with a name that another module already has, and never rename one: both classes would get long names.
- The website uses two of the long names (`apps/web/src/lib/server/types.ts:33,44`), so they stay until after the design merge.

Also in openapi.json, so it stays as it is: the name, path, docstring, status code and return type of an address function;
names, order, types and defaults of its path, query and body parameters; the order of the addresses (order of
`include_router` in main.py, then order in each router object); names, docstrings, fields and field order of schema classes
and enums. Not in it: the dependencies `user`, `db`, `redis`, `ai`, `request`, `response`.

# 4. Small modules, job files and the architecture test

**client_log, health and audit get no repository.py.** client_log has no table (one Redis counter). health runs `select 1` on
a connection of its own, because it checks the database itself. audit only does `db.add`.
audit gets no router.py and no schemas.py either (the console shows the log); health and privacy get no schemas.py (they
return plain data, and new response classes would change openapi.json).

**Files with queries that are neither service.py nor repository.py get no exception.** `accounts/access.py`,
`auth/tokens.py`, `assistant/ai.py`, `places/reminders.py`, `plans/refine.py`, `play/tries.py` keep their names, their place
and what others import from them; only their queries move to the module's repository.py.
Two files may know FastAPI besides router.py: `accounts/access.py` (`_: Admin`) and `auth/session.py` (`user: CurrentUser`).

**Queries that stay in models.py on purpose** (moving them makes an import circle): `play.forget_voices`,
`therapists.stop_all`, `pending_for`, `link_for_code`, `code_hash`, `videos.servable`.

**The change I want in `tests/test_architecture.py`** (tried on a copy: 34 tests green, ruff and mypy clean; with every
module switched on it finds today's 550 wrong lines and nothing in audit, health and client_log):

```python
MODULES = API / "app/modules"

# A module is finished (B174) when it has its README.md, its worker's last file. Nobody keeps a list by hand.
DONE_MODULES = {readme.parent.name for readme in MODULES.glob("*/README.md")}
NOT_NEEDED = {  # files that would be empty
    "audit": {"router.py", "schemas.py"},  # no addresses of its own: every module writes to it
    "health": {"schemas.py"},
    "privacy": {"schemas.py"},
}
DEPENDENCIES = {"app/modules/accounts/access.py", "app/modules/auth/session.py"}  # `_: Admin`, `user: CurrentUser`


def inside_problems(path: str, source: str) -> list[str]:
    """The layer rules for one file of a finished module: router -> service -> repository -> models. A file with
    another name (play/cards.py) follows the rules of service.py."""
    parts = path.split("/")
    module, file = parts[2], parts[-1]
    found = []
    for line, name in imports(source, ".".join(parts[:-1])):
        bits = name.split(".")
        if bits[0] in ("fastapi", "starlette") and file != "router.py" and path not in DEPENDENCIES:
            if name != "fastapi.BackgroundTasks" or file in ("schemas.py", "repository.py", "models.py"):
                found.append(f"{path}:{line} only router.py knows HTTP; a service raises AppError ({name})")
        if file == "router.py" and name.startswith(f"app.modules.{module}.repository"):
            found.append(f"{path}:{line} a router asks its service, not its repository")
        if file == "repository.py" and bits[:2] == ["app", "modules"] and len(bits) > 3 and bits[3] != "models":
            found.append(f"{path}:{line} a repository knows only models.py files ({name})")
    for node in ast.walk(ast.parse(source)):
        if not isinstance(node, ast.Call) or file == "models.py":
            continue
        call = node.func
        if isinstance(call, ast.Name) and call.id in QUERIES and file != "repository.py":
            found.append(f"{path}:{node.lineno} {call.id}() belongs in repository.py")
        if isinstance(call, ast.Attribute) and isinstance(call.value, ast.Name) and call.value.id in ("db", "session"):
            on, what = call.value.id, call.attr
            if file == "router.py" and (on == "db" or what in RUNS_QUERY):  # `session` there is auth/session.py
                found.append(f"{path}:{node.lineno} a router never uses the database ({on}.{what}())")
            elif file == "repository.py" and what in ("commit", "rollback"):
                found.append(f"{path}:{node.lineno} only a service ends the transaction ({on}.{what}())")
            elif file not in ("router.py", "repository.py") and what in RUNS_QUERY:
                found.append(f"{path}:{node.lineno} {on}.{what}() belongs in repository.py")
    return found
```

In `test_finished_modules_keep_their_layers` the parts become
`{"router.py", "schemas.py", "service.py"} - NOT_NEEDED.get(module, set())`.
New lines for `test_the_check_sees_a_broken_layer`:
`("router.py", "async def f(db): await db.commit()")`, `("orders.py", "from fastapi import APIRouter")`,
`("orders.py", "async def f(db): await db.execute(q)")`, `("schemas.py", "from fastapi import BackgroundTasks")`,
`("repository.py", "from app.modules.children.service import get_visible_child")`,
`("repository.py", "async def f(db): await db.commit()")`.
`test_the_check_lets_a_right_layer_pass` takes the path from the module on (`"kits/router.py"`) and gets
`("auth/router.py", "from app.modules.auth import session\ndef f(response): session.clear(response)")`,
`("accounts/access.py", "from fastapi import Depends, Request")`,
`("kits/service.py", "async def f(db): db.add(x); await db.flush(); await db.commit()")`,
`("kits/repository.py", "from app.modules.children.models import Child")`.

Why a README and not a list: three workers of one wave would change the same line, a merge conflict each time.
After wave 5 the lead adds `test_every_module_is_finished`: every folder in `app/modules/` with an `__init__.py` is in
`DONE_MODULES`.

# 5. Step 0 and the waves

**Step 0, one commit on main before wave 1**: `refactor: B174 step 0: routers from router.py, audit.service, consent table in
models.py`. One fk-api-coder, with the lead's OK for `app/main.py` and `app/models.py` in this commit; the lead changes the
test. Tried on a copy: openapi.json byte-identical, the CREATE text of all 51 tables identical, ruff and mypy clean.

1. `main.py` takes every router from a `router.py`, so no later worker needs main.py. Until a worker moves the addresses,
   `router.py` passes the old objects on, right after its last `APIRouter(...)` line:

   | `router.py` of | new lines |
   |---|---|
   | accounts | `helpers_router = helpers.router`, `admin_router = admin.router` |
   | assistant | `summaries_router = summaries.router` |
   | children | `consents_router = consents.router` |
   | places | `clinic_router = clinic.router`, `bookings_router = bookings.router` |
   | play | `cards_router = cards.router`, `progress_router = progress.router`, `progress_therapist_router = progress.therapist_router` |
   | therapists | `form_router = form.router`, `form_therapist_router = form.therapist_router` |

   In main.py six import lines go and eleven `include_router` lines take the new names. **Their order does not change.**
2. `record` moves from `audit/models.py` to a new `audit/service.py`. In 18 files the line
   `from app.modules.audit import models as audit` becomes `from app.modules.audit import service as audit`.
   With its README, audit is then finished.
3. `ConsentKind` and the table `ChildConsent` move from `children/consents.py` to `children/models.py` (a repository may
   import only models.py). Import lines change in assistant/summaries, clips/router, intake/router, play/cards,
   therapists/form, therapists/router, therapists/service, `app/models.py` and `tests/test_child_consents.py:15`.
4. The lead: `tests/test_architecture.py` as in part 4.

**The waves stay as they are**, only audit moves to Step 0:

| Wave | Worker 1 (slot 1) | Worker 2 (slot 2) | Worker 3 (slot 3) |
|---|---|---|---|
| before 1 | Step 0 (with audit) | | |
| 1 | kits | | |
| 2 | billing + pilot | children + privacy | accounts |
| 3 | auth | places + clips | videos + console + health + client_log |
| 4 | plans | intake | today |
| 5 | play | therapists | assistant |

Checked for every wave: the modules share only frozen names (listed in each section), no two workers own the same test file,
and only three test files need a changed line for a moved name: `test_child_consents.py:15` (Step 0),
`test_therapist_form.py` (intake, wave 4) and `test_summaries.py:11` (assistant).

Corrections to the test list in §3 of the task file: `test_health_encryption` belongs to intake, not health (it checks the
encrypted answers). `test_invite_sms` stays with auth, but therapists runs it too. `test_loadtest_bypass` and
`test_settings` stay lead only; auth runs them.

For the lead after the waves: two texts outside the modules name a file that its function has left: `app/core/settings.py:120`
(`phone_start`, then in auth/service.py) and `deploy/README.md:193` (`INVITE_SMS`, then in therapists/service.py).

# 6. Questions for the lead

1. **Topic files as doors.** §2 rule 1 allows other modules only `service.py` or a pure `<domain>.py`. I keep eight more service
   files that other code already imports: `accounts/admin.py`, `assistant/ai.py`, `auth/tokens.py`, `children/consents.py`,
   `places/reminders.py`, `plans/refine.py`, `play/tries.py`, `therapists/form.py`. Is it fine to read the rule as
   "service.py, or another service file that the README names"? I recommend yes. The other way changes 24 import lines in
   other modules, the tests that patch `refine.enqueue` and `reminders.BY_SMS`, and makes `service.py` in play and
   therapists longer than 500 lines. `play/tries.py` must keep its name in any case: the pushed migration 0015 imports it.
2. **Step 0**: may the coder change `app/main.py` and `app/models.py` in that one commit?

Found on the way, not part of B174 (a new task each, please):

3. **Fixed on main as B182 (17 Dec).** Bug: `GET /children/{id}/export` fails with a 500 for a child whose name has a Cyrillic letter or
   the Uzbek ʻ: the name goes into a header that takes only Latin-1 (`privacy/router.py`, `Content-Disposition`). The
   tests only use "Ali".
4. No code writes the table `FixedLevel` ("the therapist fixed this level"), only a test; `plans.exercise_levels` reads it.
5. `billing.extend` has no lock: two payments for one family in the same moment can count as one month.
6. For B170 (lag): `children._out` asks the database twice for each child, `_out` in `places/bookings.py` twice for each booking.

Found while checking the README texts. What the server does in 7 to 10 was tried with real requests on 17 Dec:

7. **Fixed on main as B185 (17 Dec).** Breaks product rule 1 and IQ6. `GET /children/{id}/export` gives the parent the therapist's section L, also the percentages
   (L3). The spec: "No scores, percentages or comparisons shown to parents". I recommend to leave section L out of the file.
   The owner also gets the words of the helper's and the therapist's own chats, which `/children/{id}/chats` hides: decide.
8. **Fixed on main as B186 (17 Dec), except deleting the stored answers.** Health consent taken back: nothing changes. Spec §4: without it "Games and Find help only; no physical exercises". But the
   plan keeps its exercises, the AI is still told the condition (`assistant/router.py` 203), the therapist's form still shows
   the parent's answers (`therapists/form.py` 415-419), and the answers stay stored. The privacy page says "kept only with
   your health consent" and "Taking a consent back stops that use at once"; the demo deletes the answers and the
   exercises. B122 relies on the server here.
9. **The server part is fixed on main as B187 (17 Dec); the page's text is open.** The privacy page (`apps/web/src/messages/launch.ts`) "lists every kind of data we keep", but not the Home Kit orders: phone,
   address and allergy answer, also after the account is deleted. The delete dialogs say that everything goes.
10. **Fixed on main as B188 (17 Dec).** A birth date typed as 1.5.2019, 01/05/2019 or "1 May 2019" goes to the AI (`without_child` knows two ways to write it).
