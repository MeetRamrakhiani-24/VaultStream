export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface SuccessApiResponse<T> {
  success: true;
  message: string;
  data: T;
  meta?: PaginationMeta;
}

export function successResponse<T>(
  message: string,
  data: T,
): SuccessApiResponse<T> {
  return {
    success: true,
    message,
    data,
  };
}

export function paginatedResponse<T>(
  message: string,
  data: T,
  meta: PaginationMeta,
): SuccessApiResponse<T> {
  return {
    success: true,
    message,
    data,
    meta,
  };
}
