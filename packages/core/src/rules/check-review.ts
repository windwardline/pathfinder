import { reviewReport } from './review';
import { VIRGINIA_ID } from './virginia-id';

/** Fails when an official rule has gone past its review date. Run weekly. */
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
const { checked, overdue, exitCode } = reviewReport(VIRGINIA_ID, today);

console.log(`Read ${checked} rules in ${VIRGINIA_ID.version} on ${today}.`);
if (checked === 0) console.log('No rules were read, so nothing was checked.');
for (const rule of overdue) console.log(`Due for review: ${rule}`);
process.exitCode = exitCode;
