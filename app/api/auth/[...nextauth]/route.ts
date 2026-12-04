import NextAuth from 'next-auth';
import type { NextRequest } from 'next/server';
import { authMode, authOptions } from '../../../_lib/auth';

function handleAuth(request: NextRequest, context: { params: Promise<{ nextauth: string[] }> }) {
  if (authMode() !== 'google') return new Response(null, { status: 404 });
  return NextAuth(authOptions())(request, context);
}

export { handleAuth as GET, handleAuth as POST };
