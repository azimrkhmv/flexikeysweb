"""Sending email (B124): the sign-in codes and the invites. `MAIL_PROVIDER=fake` shows the code on screen (dev and
tests only); `smtp` sends a real email through an SMTP server, for FlexiKeys Zoho Mail with info@flexikeys.org
(deploy/README.md "Email (Zoho)"). Production refuses `fake` (app/settings.py)."""

import asyncio
import logging
import smtplib
import ssl
from email.message import EmailMessage
from email.utils import make_msgid
from typing import Protocol

from app.settings import settings

log = logging.getLogger("app.mail")


class MailSender(Protocol):
    simulated: bool

    async def send(self, to: str, subject: str, text: str) -> None: ...


class MailError(Exception):
    """The email could not be sent (the server refused the login or the message, or could not be reached)."""


class FakeMail:
    """Sends nothing. The sign-in code goes back to the website as `demoCode` and into the log."""

    simulated = True

    async def send(self, to: str, subject: str, text: str) -> None:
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

    async def send(self, to: str, subject: str, text: str) -> None:
        message = EmailMessage()
        message["From"] = self.sender
        message["To"] = to
        message["Subject"] = subject
        message["Message-ID"] = make_msgid(domain=self.sender.rpartition("@")[2].strip("> ") or None)
        message.set_content(text)
        try:
            await asyncio.to_thread(self._send, message)
        except (smtplib.SMTPException, OSError) as e:
            raise MailError(f"{type(e).__name__}: {e}") from e
        log.info("email sent to %s…@%s: %s", to[:2], to.rpartition("@")[2], subject)


def get_mail() -> MailSender:
    """FastAPI dependency."""
    match settings.mail_provider:
        case "fake":
            return FakeMail()
        case "smtp":
            return SmtpMail(
                settings.smtp_host, settings.smtp_port, settings.smtp_user, settings.smtp_password, settings.mail_from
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
