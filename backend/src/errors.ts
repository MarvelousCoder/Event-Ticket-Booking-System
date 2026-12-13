// Errors we expect and know how to describe to the client.
export class AppError extends Error {
    constructor(
        public readonly statusCode: number,
        public readonly code: string,      // stable, machine-readable
        message: string,                   // human-readable
    ) {
        super(message);
    }
}

export class ValidationError extends AppError {
    constructor(message: string) { super(400, 'VALIDATION_ERROR', message); }
}

export class ConflictError extends AppError {
    constructor(code: string, message: string) { super(409, code, message); }
}

export class UnauthorizedError extends AppError {
    constructor(code: string, message: string) { super(401, code, message); }
  }

// 403: we know who you are, but you are not allowed to do this.
export class ForbiddenError extends AppError {
    constructor(message: string) { super(403, 'FORBIDDEN', message); }
  }

// 404: the thing you asked for does not exist.
export class NotFoundError extends AppError {
    constructor(code: string, message: string) { super(404, code, message); }
  }