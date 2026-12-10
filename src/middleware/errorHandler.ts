import { Request, Response, NextFunction } from "express";
import mongoose from "mongoose";

const ValidationError = mongoose.Error.ValidationError;
const CastError = mongoose.Error.CastError;

export function errorHandler(
  error: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
) {
  // Ошибка JSON-парсера содержит фрагмент тела: он может включать пароль.
  if (error instanceof SyntaxError && "type" in error && error.type === "entity.parse.failed") {
    console.error({ name: error.name, type: error.type });
    res.status(400).json({ success: false, error: "Invalid JSON body" });
    return;
  }

  if (error instanceof ValidationError) {
    const details = Object.values(error.errors).map((item) => {
      const rawValue: unknown = item.value;

      return {
        field: item.path,
        // Mongoose вставляет введённый пароль и в message, и в value.
        message: item.path === "password" ? "Invalid password" : item.message,
        value: item.path === "password" ? null : rawValue ?? null,
      };
    });

    console.error({ name: error.name, details });

    res.status(400).json({
      success: false,
      error: "Validation failed",
      details,
    });

    return;
  }

  console.error(error);

  if (error instanceof CastError) {
    res.status(400).json({
      success: false,
      error: "Invalid field value",
      details: [
        {
          field: error.path,
          message: "Invalid value format",
        },
      ],
    });
    return;
  }

  let statusCode = 500;

  if (
    typeof error === "object" &&
    error !== null &&
    "statusCode" in error &&
    typeof error.statusCode === "number" &&
    error.statusCode >= 400 &&
    error.statusCode <= 599
  ) {
    statusCode = error.statusCode;
  }

  let message = "Internal Server Error";

  if (
    statusCode < 500 &&
    error !== null &&
    typeof error === "object" &&
    "message" in error &&
    typeof error.message === "string"
  ) {
    message = error.message;
  }
  res.status(statusCode).json({
    success: false,
    error: message,
    ...(process.env.NODE_ENV !== "production" &&
      error instanceof Error && {
        stack: error.stack,
      }),
  });
}

export function notFoundHandler(req: Request, res: Response) {
  res.status(404).json({
    success: false,
    error: "Not Found",
    message: `Route ${req.method} ${req.originalUrl} not found`,
  });
}
