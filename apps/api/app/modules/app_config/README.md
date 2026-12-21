# app_config
What the phone app asks when it starts (B180).
- Address: /app/config, without signing in.
- An app older than `minAppVersion` asks for an update. Raise APP_MIN_VERSION only when old versions really cannot work.
- `features` says what is on. The app must accept names that it does not know (docs/architecture.md section 6).
- Everything comes from the settings, so there is no repository.
