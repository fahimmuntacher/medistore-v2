"""What the service returns. Field names go over the wire in camelCase for the NestJS API."""

from enum import StrEnum

from pydantic import BaseModel, ConfigDict, Field
from pydantic.alias_generators import to_camel


class DosageForm(StrEnum):
    """Mirrors DOSAGE_FORMS in packages/validators, so the API can filter on it directly."""

    TABLET = "tablet"
    CAPSULE = "capsule"
    SYRUP = "syrup"
    SUSPENSION = "suspension"
    INJECTION = "injection"
    CREAM = "cream"
    OINTMENT = "ointment"
    GEL = "gel"
    DROPS = "drops"
    INHALER = "inhaler"
    POWDER = "powder"
    SACHET = "sachet"
    SUPPOSITORY = "suppository"
    SOLUTION = "solution"
    SPRAY = "spray"
    DEVICE = "device"
    OTHER = "other"


class CamelModel(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True, extra="forbid")


class PrescriptionLine(CamelModel):
    """One medicine as written. Nothing here is matched to the catalog yet."""

    raw_text: str = Field(min_length=1, max_length=300)
    name: str = Field(min_length=1, max_length=160)
    strength: str | None = Field(default=None, max_length=60)
    dosage_form: DosageForm | None = None
    directions: str | None = Field(default=None, max_length=200)
    confidence: float = Field(ge=0, le=1)


class Reading(CamelModel):
    reader: str
    lines: list[PrescriptionLine] = Field(min_length=1, max_length=40)
