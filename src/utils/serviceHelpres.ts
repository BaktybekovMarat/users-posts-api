import { isObjectIdOrHexString } from "mongoose";

export class HttpError extends Error {
  constructor(
    public statusCode: number,
    message: string,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

export interface PaginationQuery {
  page?: string | number;
  limit?: string | number;
}

export function getPagination(query: PaginationQuery = {}) {
  const page = Number(query.page ?? 1);
  const limit = Number(query.limit ?? 10);

  if (!Number.isSafeInteger(page) || page < 1) {
    throw new HttpError(400, "Invalid page");
  }

  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new HttpError(400, "Invalid limit");
  }
  const skip = (page - 1) * limit;
  if (!Number.isSafeInteger(skip)) {
    throw new HttpError(400, "Invalid page");
  }

  return {
    page,
    limit,
    skip,
  };
}

export function checkId(id: string) {
  if (!isObjectIdOrHexString(id)) {
    throw new HttpError(400, "Invalid ObjectId");
  }
}

export function escapeRegex(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
