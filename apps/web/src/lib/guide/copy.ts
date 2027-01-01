import type {
  GuideRoutePlan,
  PaperId,
  PlannedStep,
  StepCopy,
  StepKey,
  StepText,
} from '@pathfinder/core';

/**
 * Every word of the Virginia ID guide. It is one file so that a translation, or
 * a change to a rule, happens in one place. Import types only: this
 * file is also used in the browser.
 */

export const PHONE = {
  dmv: { label: 'Virginia DMV', number: '(804) 497-7100', href: 'tel:+18044977100' },
  vdh: {
    label: 'Virginia Vital Records',
    number: '(804) 662-6200',
    href: 'tel:+18046626200',
  },
} as const;

export const DMV_LIST_URL =
  'https://www.dmv.virginia.gov/sites/default/files/forms/dmv141.pdf';

/** `name` is the paper on a list. `hint` helps a person recognize it. */
/** Papers that count once, whichever of them someone holds. */
export const kindNames = { 'utility-bill': 'Utility bill, six months old or less' };

export const paperNames: Record<PaperId, { name: string; hint?: string }> = {
  'prison-form': {
    name: 'Prison release form',
    hint: 'Virginia calls it the Offender Information Form. Papers from a local jail are not this form.',
  },
  'probation-form': {
    name: 'U.S. Probation form',
    hint: 'The federal Offender Information Form.',
  },
  'birth-certificate': {
    name: 'Birth certificate',
    hint: 'Issued by a state, not a hospital.',
  },
  'us-passport': { name: 'U.S. passport or passport card', hint: 'Not expired.' },
  'work-school-id': {
    name: 'Current work or school photo ID',
    hint: 'It must have an ID number.',
  },
  'state-id-1yr': {
    name: 'State ID or driver’s license, expired one year or less',
    hint: 'From any state.',
  },
  'state-id-5yr': {
    name: 'State ID or driver’s license, expired one to five years',
    hint: 'From any state.',
  },
  'medicaid-card': { name: 'Medicaid, Medicare, or other health insurance card' },
  'utility-bill-2mo': {
    name: 'Utility bill, two months old or less',
    hint: 'Gas, water, or electric, in your name. Not a cell phone bill.',
  },
  'utility-bill-6mo': {
    name: 'Utility bill, two to six months old',
    hint: 'Gas, water, or electric, in your name.',
  },
  'school-records': { name: 'Certified school records or transcript' },
  dd214: { name: 'Military discharge papers (DD-214)' },
  'selective-service': { name: 'Selective Service card' },
  'relative-with-id': { name: 'Your relative’s own ID' },
  lease: { name: 'Lease, deed, or mortgage statement' },
  'shelter-agreement': { name: 'Approved homeless shelter agreement' },
  'change-of-address': { name: 'Post office change-of-address confirmation' },
  'bank-statement': { name: 'Bank or credit card statement, two months old or less' },
  'pay-stub': { name: 'Pay stub, two months old or less' },
  'medical-bill': { name: 'Medical or dental bill, two months old or less' },
  'postmarked-mail': { name: 'Postmarked mail sent to you' },
  'government-letter': { name: 'Letter from a government agency' },
  'business-bill': { name: 'Bill or letter from a business' },
  'ssn-known': { name: 'Your Social Security number, from memory' },
  'ssn-paper': { name: 'The paper that shows your Social Security number' },
  'address-proofs': { name: 'Your two proofs of address' },
  'state-id': { name: 'State ID' },
};

/** What a person says when an office turns a paper away. */
export function refusalLabel(paper: PaperId): string {
  if (paper === 'ssn-known') return 'DMV could not confirm my Social Security number';
  if (paper === 'relative-with-id') return 'My relative could not order it';
  return paperNames[paper].name;
}

export const SSN_PAPERS = [
  'Social Security card',
  'W-2 form',
  'Pay stub that shows your full number',
  'SSA-1099 or other 1099 form that shows your full number',
];

export const guideText = {
  title: 'Get your Virginia ID',
  intro:
    'For adults who were born in the United States and are home from prison or jail without an ID. Answer up to six questions. You get the steps in order, what to bring, and what each one costs.',
  privacy:
    'We do not ask for your name, your number, or your record. Your answers are used to work out your route and are not kept.',
  disclaimer: 'This is not legal advice. Pathfinder is not run by the state.',
  callFirst:
    'These steps come from published state rules. No office has confirmed them to us, and a clerk may ask for something else. Call before you go.',
  probationOfficer:
    'If you are on state probation or parole, ask your officer for an Offender Information Form. It has the same name as the prison’s form, but this is a new one from your officer, not the one the prison gave you. It is on the list of papers for a birth certificate.',
  refusedAndSaved:
    'A route you saved before this still names the paper they refused. Do not go by it until you have one of the papers here.',
  stateIdUnlocks: 'Jobs, bank accounts, and housing that ask for ID',
};

export function longDate(day: string): string {
  return new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' }).format(
    new Date(`${day}T00:00:00Z`)
  );
}

const PROVES = 'DMV needs it to prove who you are and that you are in the U.S. legally.';

const steps: Record<StepKey, (step: PlannedStep, plan: GuideRoutePlan) => StepText> = {
  'birth-certificate-dmv': step => ({
    title: 'Get your birth certificate',
    why: step.flags.includes('form-over-120-days')
      ? `${PROVES} Call before you go, because your prison form is over 120 days old.`
      : `${PROVES} What you have now is enough to order it.`,
    goTo: 'Any DMV customer service center',
    bring: step.bring.map(paper => paperNames[paper].name),
    notes: [
      'Bring originals, not copies.',
      'If DMV finds your record, you can leave with it that day. Ask if you can apply for your ID on the same visit.',
    ],
  }),
  'birth-certificate-relative': () => ({
    title: 'Have a relative order your birth certificate',
    why: `${PROVES} You do not have the papers to order it yourself, but a close relative with ID can.`,
    goTo: 'Virginia Vital Records, by mail',
    bring: ['A copy of your relative’s ID', 'The fee'],
    notes: [
      'Your mother, father, grandparent, husband, wife, or an adult brother or sister can do this.',
      'It can take up to 4 weeks.',
    ],
  }),
  'birth-certificate-other-state': () => ({
    title: 'Order your birth certificate from the state where you were born',
    why: `${PROVES} Only the state where you were born can issue it.`,
    goTo: 'That state’s vital records office',
    link: { label: 'Find the office for that state', url: 'https://www.cdc.gov/nchs/w2w/index.htm' },
    bring: [],
    notes: [
      'We have not checked this state’s rules. Ask the office what it accepts and what it costs.',
    ],
  }),
  'gather-address': (step, plan) => ({
    title: 'Gather proof of your Virginia address',
    why: [
      addressNeed(step.have, plan.formProofDay),
      !step.have.includes('prison-form') &&
      plan.steps.some(other => other.bring.includes('prison-form'))
        ? 'Do not count on your prison form here. It proves your address for only 120 days.'
        : '',
    ]
      .filter(Boolean)
      .join(' '),
    bring: [],
    notes: ['Each paper must show your name and the address where you live now.'],
  }),
  'gather-ssn': () => ({
    title: 'Find a paper that shows your Social Security number',
    why: 'DMV asks for your number. If you do not know it, you need a paper that shows all nine digits.',
    bring: SSN_PAPERS,
    notes: ['You need one of these.', 'None of these? Ask a Social Security office for form SS-5, the application for a Social Security number.'],
  }),
  'state-id': (step, plan) => ({
    title: 'Apply for your state ID',
    why: plan.formLastDay
      ? `Go by ${longDate(plan.formLastDay)}. After that day DMV may not take your prison form as proof of where you live.`
      : 'With these papers you have everything on DMV’s list.',
    goTo: 'Any DMV customer service center',
    bring: step.bring.map(paper =>
      paper === 'address-proofs' ? addressProofs(plan) : paperNames[paper].name
    ),
    notes: [
      'Bring originals, not copies.',
      'DMV mails the card, and the post office will not forward it. Give an address where you get mail.',
    ],
  }),
};

const PRIMARY_ADDRESS: PaperId[] = [
  'lease',
  'shelter-agreement',
  'utility-bill-2mo',
  'bank-statement',
  'pay-stub',
  'medical-bill',
  'change-of-address',
];
const SECONDARY_ADDRESS: PaperId[] = ['postmarked-mail', 'government-letter', 'business-bill'];

/** Names a proof the person already holds, so nobody leaves it at home. */
function addressProofs(plan: GuideRoutePlan): string {
  const all = paperNames['address-proofs'].name;
  const held = plan.steps.find(step => step.key === 'gather-address')?.have[0];
  if (!held) return all;
  const name = paperNames[held].name;
  return `${all}. Your ${name.charAt(0).toLowerCase()}${name.slice(1)} can be one.`;
}

function addressNeed(have: PaperId[], formProofDay?: string): string {
  if (have.includes('prison-form') && formProofDay) {
    return `DMV asks for two proofs. Your prison form counts as one through ${longDate(formProofDay)}, so you need one more. After that day you need two.`;
  }
  if (have.some(paper => PRIMARY_ADDRESS.includes(paper))) {
    return 'DMV asks for two proofs. You have one, so you need one more.';
  }
  if (have.length > 0) {
    return 'DMV asks for two proofs. What you have can be only one of them, so you need one more.';
  }
  return 'DMV asks for two proofs.';
}

function addressPapers(have: PaperId[]): string[] {
  const names = (papers: PaperId[]) =>
    papers.filter(paper => !have.includes(paper)).map(paper => paperNames[paper].name);
  const main = names(PRIMARY_ADDRESS);
  const needsMain = have.some(paper => SECONDARY_ADDRESS.includes(paper)) &&
    !have.some(paper => PRIMARY_ADDRESS.includes(paper));
  return needsMain
    ? main
    : [...main, ...names(SECONDARY_ADDRESS).map(name => `${name} (can be only one of the two)`)];
}

export const stepCopy: StepCopy = (step, plan) => {
  const text = steps[step.key](step, plan);
  const notes = [...text.notes];
  if (step.rule.mailOption) notes.push(step.rule.mailOption);
  if (step.flags.includes('form-over-120-days')) {
    notes.unshift('Call first. Your form is over 120 days old.');
  }
  if (step.flags.includes('form-date-unknown')) {
    notes.unshift('If your form is over 120 days old, call first.');
  }
  if (step.flags.includes('release-date-unknown')) {
    notes.unshift(
      'If you were released before the date on your form, go sooner. The law counts 120 days from your release.'
    );
  }
  if (step.flags.includes('rule-overdue')) {
    notes.unshift(`Last checked on ${longDate(step.rule.source.checkedOn)}. Call before you go.`);
  }
  return {
    ...text,
    bring: step.key === 'gather-address' ? addressPapers(step.have) : text.bring,
    ...(step.rule.costLabel ? { cost: step.rule.costLabel } : {}),
    notes,
  };
};
