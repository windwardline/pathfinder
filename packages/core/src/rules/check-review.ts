import { reviewAll } from './review';
import { RULEBOOKS } from './rulebooks';

/** Fails when an official rule has gone past its review date. Run weekly. */
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
const { reports, exitCode } = reviewAll(RULEBOOKS, today);

if (reports.length === 0) console.log('No rulebooks were read, so nothing was checked.');
for (const { version, checked, overdue } of reports) {
  console.log(`Read ${checked} rules in ${version} on ${today}.`);
  if (checked === 0) console.log('No rules were read, so nothing was checked.');
  for (const rule of overdue) console.log(`Due for review: ${rule}`);
}
process.exitCode = exitCode;
