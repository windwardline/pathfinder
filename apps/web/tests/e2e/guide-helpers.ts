import { expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { db, users, verificationTokens } from '@pathfinder/core';
import { eq } from 'drizzle-orm';
import { toScannerSafeVerificationUrl } from '../../src/lib/magic-link';

export const ORIGIN = 'http://localhost:3000';
const SECRET = process.env.AUTH_SECRET ?? 'pathfinder-local-e2e-auth-secret-32-characters';
const emails = new Set<string>();

export const stepNames = (page: Page) => page.locator('.guide-step h3');

export async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(
    violations.filter(violation => ['serious', 'critical'].includes(violation.impact ?? '')),
    violations.map(violation => `${violation.id}: ${violation.help}`).join('\n')
  ).toEqual([]);
}

/** The link that Auth.js would mail, rewritten as production rewrites it. */
export async function emailedLink(email: string, destination: string) {
  emails.add(email);
  const token = crypto.randomUUID().replaceAll('-', '');
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token + SECRET));
  await db.insert(verificationTokens).values({
    identifier: email,
    token: Buffer.from(digest).toString('hex'),
    expires: new Date(Date.now() + 15 * 60_000),
  });
  return toScannerSafeVerificationUrl(
    `${ORIGIN}/api/auth/callback/resend?${new URLSearchParams({
      callbackUrl: ORIGIN + destination,
      token,
      email,
    })}`
  );
}

/** Deletes every account and link a test made. */
export async function removeEmailed() {
  for (const email of emails) {
    await db.delete(verificationTokens).where(eq(verificationTokens.identifier, email));
    await db.delete(users).where(eq(users.email, email));
  }
}
