import { NextResponse } from "next/server";

export interface ApiErrorResponse {
  error: string;
  code?: string;
  details?: unknown;
}

export function apiError(
  message: string,
  status = 500,
  code?: string,
  details?: unknown,
): NextResponse<ApiErrorResponse> {
  return NextResponse.json({ error: message, code, details }, { status });
}
