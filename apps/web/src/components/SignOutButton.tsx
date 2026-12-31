import { signOut } from '@/auth';
import { SignOutSubmit } from './SignOutSubmit';

export function SignOutButton() {
  return (
    <form
      action={async () => {
        'use server';
        await signOut({ redirectTo: '/signin' });
      }}
    >
      <SignOutSubmit className="mt-1 text-[13px] text-ink-soft underline-offset-2 hover:text-ink hover:underline" />
    </form>
  );
}
