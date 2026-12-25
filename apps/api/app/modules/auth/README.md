# auth
Signing in: a 6-digit code by email or SMS (SMS is off in production until a real provider is set), "Log in with Telegram",
"Continue with Google",
the admin's second step, and the tokens that keep a person signed in.
- Addresses: everything under /auth.
- service.py: codes, new accounts, sessions, the second step. telegram_login.py: the steps of a Telegram sign-in.
  telegram.py: talking to Telegram. google_login.py, google.py: the same for Google; its checked email
  finds the account. otp.py: codes and their limits. mail.py, sms.py: the senders. totp.py: the
  authenticator code.
- tokens.py: access token (15 minutes) and refresh token (30 days, one use; used twice, it signs the person out everywhere).
- session.py: cookies and CSRF for the website, Bearer tokens for an app. `user: session.CurrentUser` on an address means:
  signed in, and a parent has given the basic consent. `SignedInUser` is for the few addresses before that consent.
- Used by: almost every address outside auth takes CurrentUser; other modules also use `normalize_email`,
  `normalize_phone`, the senders and `UserOut`. accounts signs people out with `tokens.revoke_all`.
- An admin's rights need the second step (checked in accounts/access.py): an email code alone is not enough.
