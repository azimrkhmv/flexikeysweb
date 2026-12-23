"""Sending email (B124, B158): the sign-in codes and the invites. `MAIL_PROVIDER` is one of:

- `fake`: sends nothing and shows the code on screen (dev and tests only; production refuses it, app/core/settings.py);
- `zeptomail`: production. Zoho CPaaS (ex-ZeptoMail) HTTP API, from no-reply@flexikeys.org (deploy/README.md
  "Email (Zoho CPaaS)");
- `smtp`: a Zoho Mail mailbox (info@flexikeys.org) over SMTP, kept as a fallback.
"""

import asyncio
import json
import logging
import smtplib
import ssl
import urllib.error
import urllib.request
from email.message import EmailMessage
from email.utils import make_msgid, parseaddr
from typing import Any, Protocol

from app.core.settings import settings

log = logging.getLogger("app.mail")


class MailSender(Protocol):
    simulated: bool

    async def send(self, to: str, subject: str, text: str, html: str | None = None) -> None: ...


def _masked(to: str) -> str:
    return f"{to[:2]}…@{to.rpartition('@')[2]}"


class MailError(Exception):
    """The email could not be sent (the server refused the login or the message, or could not be reached)."""


class FakeMail:
    """Sends nothing. The sign-in code goes back to the website as `demoCode` and into the log."""

    simulated = True

    async def send(self, to: str, subject: str, text: str, html: str | None = None) -> None:
        log.info("simulated email to %s: %s | %s", to, subject, text)


class SmtpMail:
    simulated = False

    def __init__(self, host: str, port: int, user: str, password: str, sender: str) -> None:
        self.host, self.port, self.user, self.password, self.sender = host, port, user, password, sender

    def _send(self, message: EmailMessage) -> None:
        context = ssl.create_default_context()
        if self.port == 465:  # TLS from the start (Zoho's default)
            with smtplib.SMTP_SSL(self.host, self.port, context=context, timeout=20) as s:
                s.login(self.user, self.password)
                s.send_message(message)
        else:  # 587: plain, then STARTTLS
            with smtplib.SMTP(self.host, self.port, timeout=20) as s:
                s.starttls(context=context)
                s.login(self.user, self.password)
                s.send_message(message)

    async def send(self, to: str, subject: str, text: str, html: str | None = None) -> None:
        message = EmailMessage()
        message["From"] = self.sender
        message["To"] = to
        message["Subject"] = subject
        message["Message-ID"] = make_msgid(domain=self.sender.rpartition("@")[2].strip("> ") or None)
        message.set_content(text)
        if html:
            message.add_alternative(html, subtype="html")
        try:
            await asyncio.to_thread(self._send, message)
        except (smtplib.SMTPException, OSError) as e:
            # The caller logs this. Never the server's words: they repeat the address (B223).
            code = getattr(e, "smtp_code", None) or getattr(e, "errno", None)
            raise MailError(type(e).__name__ + (f" {code}" if code else "")) from None
        log.info("email sent to %s: %s", _masked(to), subject)


TOKEN_PREFIX = "Zoho-enczapikey "  # noqa: S105 (the header's scheme name, not a token)


def _zoho_reason(raw: bytes) -> str:
    """Zoho's error code and messages from a JSON error answer, or "" when it is not JSON."""
    try:
        body = json.loads(raw or b"{}")
    except ValueError:
        return ""
    error = body.get("error") if isinstance(body, dict) else None
    if not isinstance(error, dict):
        return ""
    parts = [str(error.get("code") or "")]
    details = error.get("details")
    if isinstance(details, list):
        parts += [str(d.get("message")) for d in details if isinstance(d, dict) and d.get("message")]
    return " ".join(p for p in parts if p)


class ZeptoMail:
    """Zoho CPaaS (ex-ZeptoMail) email API: one HTTPS POST per email. No retry here: the person can press "Send
    again" after 60 s. The token and the email's text never go into an error or the log."""

    simulated = False

    def __init__(self, url: str, token: str, sender: str, reply_to: str = "") -> None:
        token = token.strip()
        if token.startswith(TOKEN_PREFIX.strip()):
            token = token[len(TOKEN_PREFIX.strip()) :].strip()
        self.url, self.token, self.reply_to = url, token, reply_to.strip()
        self.sender_name, self.sender_address = parseaddr(sender)

    def body(self, to: str, subject: str, text: str, html: str | None) -> dict[str, Any]:
        sender: dict[str, str] = {"address": self.sender_address}
        if self.sender_name:
            sender["name"] = self.sender_name
        body: dict[str, Any] = {
            "from": sender,
            "to": [{"email_address": {"address": to}}],
            "subject": subject,
            "textbody": text,
            "track_clicks": False,  # children's families: no tracking
            "track_opens": False,
        }
        if self.reply_to:
            body["reply_to"] = [{"address": self.reply_to}]
        if html:
            body["htmlbody"] = html
        return body

    def _post(self, body: dict[str, Any]) -> None:
        request = urllib.request.Request(  # noqa: S310 (a fixed https address from the settings)
            self.url,
            data=json.dumps(body).encode(),
            headers={
                "Accept": "application/json",
                "Content-Type": "application/json",
                "Authorization": f"{TOKEN_PREFIX}{self.token}",
            },
            method="POST",
        )
        try:
            with urllib.request.urlopen(request, timeout=20) as r:  # noqa: S310
                status = r.status
        except urllib.error.HTTPError as e:
            reason = _zoho_reason(e.read())
            raise MailError(f"Zoho CPaaS answered HTTP {e.code}" + (f": {reason}" if reason else "")) from None
        except (urllib.error.URLError, TimeoutError, OSError) as e:
            raise MailError(f"Zoho CPaaS could not be reached: {type(e).__name__}") from None
        if not 200 <= status < 300:
            raise MailError(f"Zoho CPaaS answered HTTP {status}")

    async def send(self, to: str, subject: str, text: str, html: str | None = None) -> None:
        await asyncio.to_thread(self._post, self.body(to, subject, text, html))  # MailError: the caller logs it
        log.info("email sent to %s: %s", _masked(to), subject)


def get_mail() -> MailSender:
    """FastAPI dependency."""
    match settings.mail_provider:
        case "fake":
            return FakeMail()
        case "smtp":
            return SmtpMail(
                settings.smtp_host, settings.smtp_port, settings.smtp_user, settings.smtp_password, settings.mail_from
            )
        case "zeptomail":
            return ZeptoMail(
                settings.zeptomail_url, settings.zeptomail_token, settings.mail_from, settings.mail_reply_to
            )


# The texts, in the person's language. Plain text: short, no links in the code email (looks less like phishing).
CODE_SUBJECT = {"uz": "FlexiKeys: kirish kodi", "ru": "FlexiKeys: код для входа", "en": "FlexiKeys: your sign-in code"}
CODE_TEXT = {
    "uz": "Sizning FlexiKeys kirish kodingiz: {code}\n\nKod 5 daqiqa amal qiladi. Agar siz soʻramagan boʻlsangiz, "
    "bu xatni eʼtiborsiz qoldiring.",
    "ru": "Ваш код для входа в FlexiKeys: {code}\n\nКод действует 5 минут. Если вы его не запрашивали, просто "  # noqa: RUF001
    "не обращайте внимания на это письмо.",
    "en": "Your FlexiKeys sign-in code: {code}\n\nThe code works for 5 minutes. If you did not ask for it, you can "
    "ignore this email.",
}

# The HTML part (B158): inline CSS only (Gmail drops <style>), a 480 px card on the Warm hills cream, the name as text
# (no images), no links and no buttons. Only the code is put in, with .replace("{code}", code).
_CODE_HTML_TEMPLATE = """<!DOCTYPE html>
<html lang="{lang}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">\
<title>{title}</title></head>
<body style="margin:0;padding:0;background-color:#FFF7EF;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#FFF7EF;">
<tr><td align="center" style="padding:32px 16px;">
<table role="presentation" width="480" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:480px;\
background-color:#FFFFFF;border-radius:16px;font-family:Arial,Helvetica,sans-serif;color:#2B2B2B;">
<tr><td style="padding:28px 32px 0 32px;font-size:22px;font-weight:bold;color:#E07A3F;">FlexiKeys</td></tr>
<tr><td style="padding:20px 32px 0 32px;font-size:18px;font-weight:bold;">{title}</td></tr>
<tr><td align="center" style="padding:24px 32px;">
<div style="display:inline-block;padding:14px 24px;background-color:#FFF7EF;border-radius:12px;font-size:36px;\
font-weight:bold;letter-spacing:8px;font-family:'Courier New',Courier,monospace;color:#2B2B2B;">{{code}}</div>
</td></tr>
<tr><td style="padding:0 32px 20px 32px;font-size:15px;line-height:22px;">{line}</td></tr>
<tr><td style="padding:16px 32px 28px 32px;border-top:1px solid #F1E4D6;font-size:13px;line-height:19px;\
color:#7A6F66;">{footer}<br><br>FlexiKeys · flexikeys.org</td></tr>
</table>
</td></tr>
</table>
</body>
</html>
"""

_CODE_HTML_WORDS = {
    "uz": {
        "title": "Kirish kodingiz",
        "line": "Kod 5 daqiqa amal qiladi. Uni hech kimga aytmang.",
        "footer": "Agar siz soʻramagan boʻlsangiz, bu xatni eʼtiborsiz qoldiring.",
    },
    "ru": {
        "title": "Ваш код для входа",
        "line": "Код действует 5 минут. Никому его не сообщайте.",  # noqa: RUF001
        "footer": "Если вы не запрашивали код, просто не обращайте внимания на это письмо.",
    },
    "en": {
        "title": "Your sign-in code",
        "line": "The code works for 5 minutes. Do not share it with anyone.",
        "footer": "If you did not ask for this code, you can ignore this email.",
    },
}

CODE_HTML = {lang: _CODE_HTML_TEMPLATE.format(lang=lang, **words) for lang, words in _CODE_HTML_WORDS.items()}
