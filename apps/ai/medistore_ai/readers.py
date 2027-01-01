"""Readers turn a prescription file into lines. Swap one for another without touching the API."""

import hashlib
import json
from importlib.resources import files
from typing import Protocol

from pydantic import BaseModel, Field

from .schemas import PrescriptionLine, Reading


class UnreadableError(Exception):
    """The file is valid but the reader can't get medicines from it. The message is user-facing."""


class Reader(Protocol):
    name: str

    def read(self, content: bytes, content_type: str) -> Reading: ...


class Sample(BaseModel):
    file: str
    sha256: str
    lines: list[PrescriptionLine] = Field(min_length=1)


def load_samples() -> list[Sample]:
    raw = files("medistore_ai").joinpath("samples/samples.json").read_text(encoding="utf-8")
    return [Sample.model_validate(item) for item in json.loads(raw)]


class DemoReader:
    """Replays recorded readings of the bundled, made-up prescriptions.

    It refuses every other file. Returning invented medicines for a real photo
    would be worse than returning nothing.
    """

    name = "demo"

    def __init__(self) -> None:
        self._by_hash = {sample.sha256: sample for sample in load_samples()}

    def read(self, content: bytes, content_type: str) -> Reading:
        sample = self._by_hash.get(hashlib.sha256(content).hexdigest())
        if sample is None:
            raise UnreadableError(
                "The demo reader only knows the sample prescriptions. Try one of those."
            )
        return Reading(reader=self.name, lines=sample.lines)
