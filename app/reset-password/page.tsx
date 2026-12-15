import ResetPasswordForm from './reset-password-form';

/**
 * Milestone 009: the link in the reset email lands here as /reset-password?token=…
 * (or ?error=INVALID_TOKEN when the link is expired or was already used).
 */
export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { token, error } = await searchParams;
  const usable = typeof token === 'string' && token.length > 0 && !error;
  return <ResetPasswordForm token={usable ? token : ''} />;
}
