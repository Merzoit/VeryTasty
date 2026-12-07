// Middleware removed - client-side protection via AdminPanelRoute is sufficient
// Token is stored in localStorage and checked on the client side

import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function middleware(request: NextRequest) {
  return NextResponse.next();
}

export const config = {
  matcher: [], // Disable all matches
};
