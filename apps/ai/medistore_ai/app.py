"""HTTP layer: checks the caller and the file, then hands the bytes to a reader.

The service keeps nothing: no database, no files on disk, no prescription text in logs.
"""

import secrets
from typing import Annotated

from fastapi import Depends, FastAPI, Header, HTTPException, Request, status
from fastapi.concurrency import run_in_threadpool

from .readers import DemoReader, Reader, UnreadableError
from .schemas import Reading
from .settings import Settings

CONTENT_TYPES = {"image/jpeg", "image/png", "image/webp", "application/pdf"}


async def read_body(request: Request, limit: int) -> bytes:
    """Reads the body but stops at the limit, so a huge upload never fills memory."""
    body = bytearray()
    async for chunk in request.stream():
        body.extend(chunk)
        if len(body) > limit:
            raise HTTPException(status.HTTP_413_CONTENT_TOO_LARGE, "The file is too large")
    return bytes(body)


def create_app(settings: Settings | None = None, reader: Reader | None = None) -> FastAPI:
    config = settings or Settings()  # type: ignore[call-arg]  # token comes from the environment
    active_reader = reader or DemoReader()
    app = FastAPI(title="MediStore AI")

    def require_token(authorization: Annotated[str, Header()] = "") -> None:
        expected = f"Bearer {config.token}"
        if not secrets.compare_digest(authorization.encode(), expected.encode()):
            raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid service token")

    @app.get("/health")
    def health() -> dict[str, str]:
        return {"status": "ok", "reader": active_reader.name}

    @app.post("/v1/readings", dependencies=[Depends(require_token)])
    async def create_reading(request: Request) -> Reading:
        """Reads the prescription sent as the raw request body."""
        content_type = request.headers.get("content-type", "").split(";")[0].strip().lower()
        if content_type not in CONTENT_TYPES:
            raise HTTPException(
                status.HTTP_415_UNSUPPORTED_MEDIA_TYPE, "Send a JPEG, PNG, WebP or PDF"
            )
        content = await read_body(request, config.max_bytes)
        if not content:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "The file is empty")
        try:
            # Readers block (and a model call will take seconds), so keep them off the event loop.
            return await run_in_threadpool(active_reader.read, content, content_type)
        except UnreadableError as error:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(error)) from error

    return app
