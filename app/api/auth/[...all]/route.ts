import { getAuth } from '../../../_lib/auth';

// Every Better Auth endpoint (sign-up, sign-in, sign-out, session) is served here.
const handle = (request: Request) => getAuth().handler(request);
export { handle as GET, handle as POST };
