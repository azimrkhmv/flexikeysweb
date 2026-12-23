"""What the client log address takes."""

from typing import Literal

from pydantic import Field

from app.core.schemas import ApiModel


class ClientLogIn(ApiModel):
    kind: Literal["slow_load"]  # the page showed "Still loading"
    path: str = Field(min_length=1, max_length=300)  # the page's path; ids are replaced here too
    ms: int = Field(ge=0, le=3_600_000)  # how long it had been loading
