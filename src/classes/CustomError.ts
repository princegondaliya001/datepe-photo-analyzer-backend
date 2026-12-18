export class CustomError extends Error {
  constructor(
    public statusCode: number,
    message: string
  ) {
    super(message);
    Object.setPrototypeOf(this, new.target.prototype);
    Error.captureStackTrace(this, this.constructor);
  }
}

export class BadRequestError extends CustomError {
  constructor(message = "Bad Request") {
    super(400, message);
  }
}

export class UnauthorizedError extends CustomError {
  constructor(message = "Unauthorized") {
    super(401, message);
  }
}

export class NotFoundError extends CustomError {
  constructor(message = "Resource Not Found") {
    super(404, message);
  }
}

export class UnprocessableEntityError extends CustomError {
  constructor(message = "Unprocessable Entity") {
    super(422, message);
  }
}

export class ServiceUnavailableError extends CustomError {
  constructor(message = "Service Unavailable") {
    super(503, message);
  }
}
