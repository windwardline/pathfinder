import type { RuleMeta, RuleSet, RuleSource } from './types';

/**
 * Virginia's SNAP rules that the food guide relies on, and one Medicaid step.
 * Every rule is transcribed from the source it names. Change one only after
 * reading that source again, and move its `checkedOn` date in the same edit.
 */

const OWNER = 'Windward Line';
const CHECKED = '2026-12-31';

const source = (label: string, url: string, edition = 'Web page'): RuleSource => ({
  label,
  url,
  edition,
  checkedOn: CHECKED,
});
const MANUAL = source(
  'Virginia SNAP Manual',
  'https://www.dss.virginia.gov/media/vdss/benefit-programs/documents/snap/snap-manual/Entire-Manual-eff-10012025.pdf',
  'Transmittal 36, 10/01/2025'
);
const FORM = source(
  'Virginia Application for Benefits',
  'https://dss.virginia.gov/media/vdss/benefit-programs/documents/snap/Application-for-Benefits-eng.pdf',
  '12/22'
);
const SNAP_PAGE = source(
  'Virginia Department of Social Services, SNAP',
  'https://dss.virginia.gov/relief/food-assistance/snap/'
);
const WORK_RULES = source(
  'Virginia Department of Social Services, SNAP work rules',
  'https://dss.virginia.gov/relief/food-assistance/snap/snap-requirements-faqs/'
);
const COVER_VIRGINIA = source(
  'Cover Virginia, how to apply',
  'https://coverva.dmas.virginia.gov/apply/how-to-apply/'
);
const INSIDE_GUIDE = source(
  'Cover Virginia, applying from prison or jail',
  'https://coverva.dmas.virginia.gov/media/ndhdy1fk/cviu_application-reference-guide-v4.pdf',
  'Version 4'
);
const MEDICAID_WORK = source(
  'Virginia Medicaid, federal work requirements',
  'https://dmas.virginia.gov/news-updates/new-federal-requirements/federal-work-requirements/',
  '12/21/2026'
);
const STATUTE = source(
  'Code of Virginia 63.2-505.2',
  'https://law.lis.virginia.gov/vacode/title63.2/chapter5/section63.2-505.2/'
);
const FEDERAL = source(
  '7 CFR 273.11(n)',
  'https://www.law.cornell.edu/cfr/text/7/273.11'
);
const CALL_211 = source('211 Virginia', 'https://211virginia.org/');
const FOOD_BANKS = source(
  'Federation of Virginia Food Banks',
  'https://vafoodbanks.org/find-food/'
);
const LEGAL_AID = source('Virginia Law Help', 'https://www.virginialawhelp.org/');

export type FoodStepKey =
  | 'apply-snap'
  | 'apply-with-staff'
  | 'ask-program'
  | 'medicaid-inside'
  | 'ask-medicaid'
  | 'find-person'
  | 'ask-ssn'
  | 'interview'
  | 'send-papers'
  | 'three-months';

/** What a rule says, in our own words, for the person who reviews it. */
export interface FoodFinding extends RuleMeta {
  says: string;
}

export interface FoodStepRule extends RuleMeta {
  key: FoodStepKey;
  /** Ids of the findings this step's words depend on. */
  restsOn: string[];
}

export interface FoodRulebook extends RuleSet {
  uses: FoodFinding[];
  steps: FoodStepRule[];
}

const meta = (id: string, from: RuleSource) => ({
  id: `va-food.${id}`,
  jurisdiction: 'US-VA' as const,
  owner: OWNER,
  effectiveFrom: from === MANUAL ? '2025-10-01' : CHECKED,
  source: from,
});
const finding = (id: string, from: RuleSource, says: string): FoodFinding => ({
  ...meta(`rule.${id}`, from),
  says,
});
const step = (key: FoodStepKey, from: RuleSource, restsOn: string[]): FoodStepRule => ({
  ...meta(`step.${key}`, from),
  key,
  restsOn: restsOn.map(id => `va-food.rule.${id}`),
});

/** What the notice says. It is in every route, so every first step rests on these. */
const NOTICE = ['fleeing', 'violation', 'sentence', 'police', 'drug-felony', 'legal-aid'];

export const VIRGINIA_FOOD: FoodRulebook = {
  version: 'va-food/2027.1',
  uses: [
    finding('filing', MANUAL, 'A name, address, and signature file an application. The office accepts it the same day. Part II.B.'),
    finding('first-month', MANUAL, 'First-month benefits count from the filing date. Part XIII.D.'),
    finding('seven-days', MANUAL, 'Seven-day service: under $150 a month and $100 or less on hand, or less than rent and utilities. The office screens everyone. Part V.A and B.'),
    finding('identity-first', MANUAL, 'Seven-day service needs only identity proved first. Any paper that reasonably shows it counts, or a person who knows the applicant. Parts V.D and III.A.'),
    finding('fast-page', MANUAL, 'The office screens for seven-day service from the form. If it cannot, and cannot reach the person within seven days, normal processing applies. Part II.B.2.'),
    finding('voting', FORM, 'The form asks about registering to vote. Not answering counts as no, and either answer leaves benefits unchanged.'),
    finding('thirty-days', MANUAL, 'Otherwise the office has 30 days. Part II.E.'),
    finding('later-proofs', MANUAL, 'Later proofs are due by the 30th day if filed on the 1st to 15th, or by the end of the next month. Part V.E.'),
    finding('interview', MANUAL, 'An interview is required and can be by phone. Missing it and not asking again means denial on the 30th day. Part II.D.'),
    finding('no-address', MANUAL, 'No fixed address is needed. The person applies where they are staying. Part VII.B and C.'),
    finding('meals', MANUAL, 'Someone who gets most meals from an institution does not qualify, except in shelters and approved treatment programs, which apply through staff. Staff must be at the interview. Parts VI.E and VII.C.'),
    finding('household', MANUAL, 'People who buy and cook food separately apply separately, as does someone with too little money to buy food who plans to. A spouse, and a parent with a child of 21 or younger, count together. Part VI.A.'),
    finding('ssn', MANUAL, 'Each person gives a Social Security number, or proof of applying for one, before the office decides. Seven-day service postpones that to the later proofs. Parts VII.G and V.D.'),
    finding('card', MANUAL, 'The first card comes by mail and is not forwarded. An office can issue a vault card to pick up. Parts II.E and XVIII.'),
    finding('ssi', MANUAL, 'A person applying for SSI before release can apply for SNAP at the same time. Part VII.C.'),
    finding('full-months', MANUAL, 'Only full benefit months count toward the three. Part XV.A.'),
    finding('long-homeless', MANUAL, 'Homelessness of six months or more can count as a barrier to work. Part XV.B.2.'),
    finding('native-american', MANUAL, 'Native American people are exempt from the three-month limit. Part XV.B.6.'),
    finding('work-exemptions', WORK_RULES, 'Adults 18 to 64 get three months in three years unless they work 20 hours a week or are exempt.'),
    finding('sentence', FORM, 'The form asks about certain violent and sexual convictions since February 2014, and whether the person complies with the sentence.'),
    finding('police', FORM, 'Information on the form can go to police looking for someone fleeing the law.'),
    finding('fleeing', FEDERAL, 'Fleeing a felony takes a warrant, knowledge of it, an act to avoid arrest, and police actively seeking the person.'),
    finding('violation', FEDERAL, 'A probation or parole violation must be found by an impartial party, with police actively seeking the person.'),
    finding('drug-felony', STATUTE, 'A drug felony alone is not a reason to refuse SNAP.'),
    finding('medicaid-work', MEDICAID_WORK, 'Some adults must show work from March 1, 2027. People released in the last three months are exempt.'),
    finding('legal-aid', LEGAL_AID, 'Free legal help at 866-534-5243.'),
    finding('call-211', CALL_211, 'A free, confidential service, reached by dialing 2-1-1, that connects people with food and other help. Live help is listed Monday to Friday, 9 a.m. to 5 p.m.'),
    finding('food-banks', FOOD_BANKS, 'Finds food near a zip code. The state’s own food page links to it. It does not say what a pantry asks for.'),
  ],
  steps: [
    step('apply-snap', SNAP_PAGE, ['fast-page', 'voting', 'filing', 'first-month', 'seven-days', 'thirty-days', 'household', 'no-address', ...NOTICE]),
    step('apply-with-staff', MANUAL, ['fast-page', 'voting', 'meals', 'filing', 'first-month', 'seven-days', 'thirty-days', ...NOTICE]),
    step('ask-program', MANUAL, ['meals', 'filing', ...NOTICE]),
    step('medicaid-inside', INSIDE_GUIDE, ['ssi', 'filing', ...NOTICE]),
    step('ask-medicaid', COVER_VIRGINIA, ['medicaid-work']),
    step('find-person', MANUAL, ['identity-first']),
    step('ask-ssn', MANUAL, ['ssn']),
    step('interview', MANUAL, ['interview', 'meals', 'identity-first', 'card', 'work-exemptions', 'long-homeless', 'native-american']),
    step('send-papers', MANUAL, ['later-proofs']),
    step('three-months', WORK_RULES, ['work-exemptions', 'full-months']),
  ],
  mustSettle: [1, 2],
  confirmations: [
    {
      id: 1,
      question: 'Does the prison release form prove identity for SNAP?',
      settledBy: 'guide',
      answer:
        'The manual says any paper that reasonably shows identity must be accepted, and does not name this one. The guide says to bring it and to have the name of a person who knows them ready.',
      sources: [MANUAL],
      answeredOn: CHECKED,
    },
    {
      id: 2,
      question: 'Which phone line takes SNAP applications?',
      settledBy: 'guide',
      answer:
        'State pages give different numbers, and a notice says some services are down. The guide sends people to the local office first, then to the number on the SNAP page.',
      sources: [SNAP_PAGE, COVER_VIRGINIA],
      answeredOn: CHECKED,
    },
  ],
};
