import { getServerSession, type NextAuthOptions } from 'next-auth';
import GoogleProvider from 'next-auth/providers/google';

function isAuthOrigin(value: string) {
  if (!URL.canParse(value)) return false;
  const url = new URL(value);
  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  return (url.protocol === 'https:' || (url.protocol === 'http:' && loopback)) &&
    url.pathname === '/' && !url.username && !url.password && !url.search && !url.hash;
}

export function authMode() {
  const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, NEXTAUTH_SECRET, NEXTAUTH_URL, MIZAN_PREVIEW_MODE } = process.env;
  if (GOOGLE_CLIENT_ID?.trim() && GOOGLE_CLIENT_SECRET?.trim() &&
    NEXTAUTH_SECRET && NEXTAUTH_SECRET.length >= 32 && NEXTAUTH_URL && isAuthOrigin(NEXTAUTH_URL)) return 'google';
  if (MIZAN_PREVIEW_MODE === '1' && !GOOGLE_CLIENT_ID && !GOOGLE_CLIENT_SECRET && !NEXTAUTH_SECRET && !NEXTAUTH_URL) return 'preview';
  return 'unavailable';
}

export function authOptions(): NextAuthOptions {
  return {
    secret: process.env.NEXTAUTH_SECRET,
    providers: [
      GoogleProvider({
        clientId: process.env.GOOGLE_CLIENT_ID ?? '',
        clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? '',
        checks: ['pkce', 'state', 'nonce'],
      }),
    ],
    pages: { signIn: '/', error: '/' },
    session: { strategy: 'jwt', maxAge: 8 * 60 * 60 },
    callbacks: {
      signIn({ profile, account }) {
        return account?.provider === 'google' && Boolean(account.providerAccountId) &&
          Boolean(profile && 'email_verified' in profile && profile.email_verified === true);
      },
      session({ session, token }) {
        return {
          expires: session.expires,
          user: token.sub && session.user ? { id: token.sub, name: session.user.name } : undefined,
        };
      },
    },
  };
}

export async function getAccount() {
  if (authMode() !== 'google') return null;
  const session = await getServerSession(authOptions());
  const id = session?.user?.id;
  return id ? { id, name: session.user?.name } : null;
}
