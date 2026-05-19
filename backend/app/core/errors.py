from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.encoders import jsonable_encoder
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException


def error_response(message: str, code: str = "ERROR", details: dict | None = None, status_code: int = 400):
    content = {"error": message, "code": code, "details": details or {}}
    return JSONResponse(
        status_code=status_code,
        content=jsonable_encoder(content),
    )


def install_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(StarletteHTTPException)
    async def http_exception_handler(request: Request, exc: StarletteHTTPException):
        detail = exc.detail if isinstance(exc.detail, str) else "Request failed"
        return error_response(detail, "HTTP_ERROR", {}, exc.status_code)

    @app.exception_handler(RequestValidationError)
    async def validation_exception_handler(request: Request, exc: RequestValidationError):
        return error_response("Validation failed", "VALIDATION_ERROR", {"errors": exc.errors()}, 422)
