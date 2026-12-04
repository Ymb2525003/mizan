import type { DefaultSession } from 'next-auth';

declare module 'next-auth' {
  interface Session {
    user?: Pick<NonNullable<DefaultSession['user']>, 'name'> & { id: string };
  }
}
