class ApiException(Exception):
    """Base exception class for all custom API errors."""
    status_code = 500

    def __init__(self, message: str, status_code: int = None, payload: dict = None):
        super().__init__(message)
        self.message = message
        if status_code is not None:
            self.status_code = status_code
        self.payload = payload

    def to_dict(self) -> dict:
        rv = dict(self.payload or ())
        rv["message"] = self.message
        return rv


class ValidationError(ApiException):
    """Exception raised when request payload validation fails."""
    status_code = 400


class AuthenticationError(ApiException):
    """Exception raised when authentication fails."""
    status_code = 401


class ForbiddenError(ApiException):
    """Exception raised when permission is denied."""
    status_code = 403


class NotFoundError(ApiException):
    """Exception raised when a requested resource is not found."""
    status_code = 404
