import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export default function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const adminToken = request.cookies.get('admin_token');
  const alumniSession = request.cookies.get('alumni_session');

  // Strict role isolation: alumni sessions must never access /admin routes
  if (pathname.startsWith('/admin') && pathname !== '/admin/login') {
    if (alumniSession) {
      const url = request.nextUrl.clone();
      url.pathname = '/alumni';
      return NextResponse.redirect(url);
    }
    if (!adminToken) {
      const url = request.nextUrl.clone();
      url.pathname = '/login';
      url.searchParams.set('portal', 'admin');
      return NextResponse.redirect(url);
    }
  }

  // Redirect authenticated admins away from admin login route
  if (pathname === '/admin/login') {
    const url = request.nextUrl.clone();
    if (adminToken && !alumniSession) {
      url.pathname = '/admin';
    } else {
      url.pathname = '/login';
      url.searchParams.set('portal', 'admin');
    }
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: '/admin/:path*',
};
