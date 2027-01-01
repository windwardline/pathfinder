import type {
  PaperId,
  PaperUse,
  Purpose,
  RuleSource,
  Rulebook,
  StepKey,
  StepRule,
} from './types';

/**
 * Virginia's rules for a standard ID card, as data. Every value is transcribed
 * from the source it names. Change a value only after reading that source again,
 * and move its `checkedOn` date in the same edit.
 */

const OWNER = 'Michael Peacock';
const CHECKED = '2026-12-31';

const DMV_141: RuleSource = {
  // The edition DMV's ID card page links to. A 07/01/2026 draft is also on the
  // site; no rule here rests on it alone.
  label: 'Virginia DMV, form DMV 141',
  url: 'https://www.dmv.virginia.gov/sites/default/files/forms/dmv141.pdf',
  edition: '06/28/2024',
  checkedOn: CHECKED,
};
const DMV_ID: RuleSource = {
  label: 'Virginia DMV, ID cards',
  url: 'https://www.dmv.virginia.gov/licenses-ids/id-cards/get-id',
  edition: 'Web page',
  checkedOn: CHECKED,
};
const STATUTE: RuleSource = {
  label: 'Code of Virginia 53.1-31.4',
  url: 'https://law.lis.virginia.gov/vacode/title53.1/section53.1-31.4/',
  edition: 'Web page',
  checkedOn: CHECKED,
};
const DMV_RECORDS_LIST: RuleSource = {
  label: 'Virginia DMV, documents for vital records',
  url: 'https://www.dmv.virginia.gov/records/vital/acceptable-records',
  edition: 'Web page',
  checkedOn: CHECKED,
};
const DMV_RECORDS: RuleSource = {
  label: 'Virginia DMV, vital records',
  url: 'https://www.dmv.virginia.gov/records/vital',
  edition: 'Web page',
  checkedOn: CHECKED,
};
const VDH_FAQ: RuleSource = {
  label: 'Virginia Department of Health, vital records',
  url: 'https://www.vdh.virginia.gov/vital-records/frequently-asked-questions/',
  edition: '12/16/2026',
  checkedOn: CHECKED,
};
const SNAP_MANUAL: RuleSource = {
  label: 'Virginia SNAP Manual, Part VII.G',
  url: 'https://www.dss.virginia.gov/media/vdss/benefit-programs/documents/snap/snap-manual/Entire-Manual-eff-10012025.pdf',
  edition: 'Transmittal 36, 10/01/2025',
  checkedOn: CHECKED,
};
const VDH_ID_LIST: RuleSource = {
  label: 'Virginia Department of Health, ID requirements',
  url: 'https://www.vdh.virginia.gov/vital-records/id-requirements/',
  edition: '01/28/2026',
  checkedOn: CHECKED,
};
const CORRECTIONS_REPORT: RuleSource = {
  label: 'Virginia Department of Corrections, House Document 10',
  url: 'https://rga.lis.virginia.gov/Published/2025/HD10/PDF',
  edition: '11/01/2025',
  checkedOn: CHECKED,
};
const CDC: RuleSource = {
  label: 'CDC list of state vital records offices',
  url: 'https://www.cdc.gov/nchs/w2w/index.htm',
  edition: '08/15/2022',
  checkedOn: CHECKED,
};

/** The edition date where the source states one that governs, otherwise the day it was first read. */
const EFFECTIVE = new Map<RuleSource, string>([[DMV_141, '2024-06-28']]);
const effectiveFrom = (source: RuleSource) => EFFECTIVE.get(source) ?? CHECKED;

function use(
  paper: PaperId,
  purpose: Purpose,
  source: RuleSource,
  limits: Partial<Pick<PaperUse, 'fills' | 'validDays' | 'kind'>> = {}
): PaperUse {
  return {
    id: `va-id.use.${paper}.${purpose}`,
    jurisdiction: 'US-VA',
    owner: OWNER,
    effectiveFrom: effectiveFrom(source),
    source,
    paper,
    purpose,
    fills: limits.fills ?? 1,
    ...(limits.validDays === undefined ? {} : { validDays: limits.validDays }),
    ...(limits.kind ? { kind: limits.kind } : {}),
  };
}

function step(
  key: StepKey,
  source: RuleSource,
  rule: Pick<StepRule, 'kind' | 'requires' | 'yields' | 'costCents' | 'planDays'> &
    Partial<Pick<StepRule, 'costLabel' | 'mailOption' | 'also'>>
): StepRule {
  return {
    id: `va-id.step.${key}`,
    jurisdiction: 'US-VA',
    owner: OWNER,
    effectiveFrom: effectiveFrom(source),
    source,
    key,
    ...rule,
  };
}

const primaryAddress: PaperId[] = [
  'utility-bill-2mo',
  'lease',
  'shelter-agreement',
  'change-of-address',
  'bank-statement',
  'pay-stub',
  'medical-bill',
];
const secondaryAddress: PaperId[] = ['postmarked-mail', 'government-letter', 'business-bill'];
const secondaryBirth: PaperId[] = [
  'state-id-5yr',
  'medicaid-card',
  'utility-bill-2mo',
  'utility-bill-6mo',
  'school-records',
  'dd214',
  'selective-service',
];

export const VIRGINIA_ID: Rulebook = {
  version: 'va-id/2027.2',
  uses: [
    // The statute counts 120 days from release and DMV's draft from issue. The
    // planner uses whichever ends first. The form is on no legal presence list,
    // and DMV 141 counts it as one proof of address, not two.
    use('prison-form', 'identity', STATUTE, { validDays: 120 }),
    use('prison-form', 'residency-primary', STATUTE, { validDays: 120 }),
    use('birth-certificate', 'identity', DMV_141),
    use('birth-certificate', 'legal-presence', DMV_141),
    use('us-passport', 'identity', DMV_141),
    use('us-passport', 'legal-presence', DMV_141),
    ...primaryAddress.map(paper => use(paper, 'residency-primary', DMV_141)),
    ...secondaryAddress.map(paper => use(paper, 'residency-secondary', DMV_141)),
    use('address-proofs', 'residency-primary', DMV_141, { fills: 2 }),
    use('ssn-known', 'ssn', DMV_141),
    use('ssn-paper', 'ssn', DMV_141),
    use('prison-form', 'birth-primary', DMV_RECORDS_LIST),
    use('probation-form', 'birth-primary', DMV_RECORDS_LIST),
    use('us-passport', 'birth-primary', DMV_RECORDS_LIST),
    use('work-school-id', 'birth-primary', DMV_RECORDS_LIST),
    use('state-id-1yr', 'birth-primary', DMV_RECORDS_LIST),
    // The records list names a utility bill once, so two bills are not two papers.
    ...secondaryBirth.map(paper =>
      use(paper, 'birth-secondary', DMV_RECORDS_LIST, {
        kind: paper.startsWith('utility-bill') ? 'utility-bill' : undefined,
      })
    ),
    use('relative-with-id', 'relative-request', VDH_FAQ),
  ],
  steps: [
    step('birth-certificate-dmv', DMV_RECORDS, {
      kind: 'office',
      requires: [
        [[{ purpose: 'birth-primary', count: 1 }], [{ purpose: 'birth-secondary', count: 2 }]],
      ],
      yields: ['birth-certificate'],
      costLabel: '$17, charged even if they find no record',
      costCents: 1700,
      planDays: 7,
      mailOption: 'By mail it costs $15 and can take up to 4 weeks.',
    }),
    step('birth-certificate-relative', VDH_FAQ, {
      kind: 'office',
      requires: [[[{ purpose: 'relative-request', count: 1 }]]],
      yields: ['birth-certificate'],
      costLabel: '$15 by mail',
      costCents: 1500,
      planDays: 28,
    }),
    step('birth-certificate-other-state', CDC, {
      kind: 'outside',
      requires: [],
      yields: ['birth-certificate'],
      costCents: 0,
      planDays: 28,
    }),
    step('gather-address', DMV_141, {
      kind: 'gather',
      requires: [],
      yields: ['address-proofs'],
      costCents: 0,
      planDays: 0,
    }),
    step('gather-ssn', DMV_141, {
      also: [SNAP_MANUAL],
      kind: 'gather',
      requires: [],
      yields: ['ssn-paper'],
      costCents: 0,
      planDays: 0,
    }),
    step('state-id', DMV_ID, {
      kind: 'office',
      requires: [
        [[{ purpose: 'identity', count: 1 }]],
        [[{ purpose: 'legal-presence', count: 1 }]],
        [
          [{ purpose: 'residency-primary', count: 2 }],
          [
            { purpose: 'residency-primary', count: 1 },
            { purpose: 'residency-secondary', count: 1 },
          ],
        ],
        [[{ purpose: 'ssn', count: 1 }]],
      ],
      yields: ['state-id'],
      costLabel: '$10 to $16',
      costCents: 1000,
      planDays: 0,
    }),
  ],
  mustSettle: [1, 2, 3, 4, 5, 6],
  confirmations: [
    {
      id: 1,
      question: 'Which DMV 141 edition is in force?',
      settledBy: 'source',
      answer:
        'DMV’s ID card page links the 06/28/2024 edition. A 07/01/2026 file on the site is named a draft and is not linked there. The rules use the linked edition.',
      sources: [DMV_ID, DMV_141],
      answeredOn: CHECKED,
    },
    {
      id: 2,
      question:
        "Is the prison's Offender Identification form the same as the Offender Information Form on the DMV and VDH lists, and do local jails issue it?",
      settledBy: 'source',
      answer:
        'The Department of Corrections describes its watermarked Offender Information Form as the form the statute prescribes. Probation officers issue one too. The same report says jails have no standard form.',
      sources: [CORRECTIONS_REPORT, STATUTE],
      answeredOn: CHECKED,
    },
    {
      id: 3,
      question: 'Does DMV accept the form as proof of legal presence?',
      settledBy: 'guide',
      answer:
        'The statute says it may serve. DMV 141 does not list it. The guide never counts it, and always asks for a birth certificate or passport.',
      sources: [STATUTE, DMV_141],
      answeredOn: CHECKED,
    },
    {
      id: 4,
      question: 'Can a person buy a Virginia birth certificate and apply for an ID card in the same visit?',
      settledBy: 'guide',
      answer:
        'DMV says eligible customers leave with the record in hand. It does not say whether they can apply for an ID on that visit. The guide tells the reader to ask.',
      sources: [DMV_RECORDS],
      answeredOn: CHECKED,
    },
    {
      id: 5,
      question: 'Does one birth certificate prove both identity and legal presence?',
      settledBy: 'source',
      answer:
        'DMV 141 lists a birth document for U.S. citizens under one heading, “Proof of Identification and Legal Presence”, and again on each separate list.',
      sources: [DMV_141],
      answeredOn: CHECKED,
    },
    {
      id: 6,
      question: 'Can the form still be used to order a birth certificate after 120 days?',
      settledBy: 'guide',
      answer:
        'Neither list of papers for a birth certificate states a time limit for it. The guide tells a person whose form is older to call first.',
      sources: [DMV_RECORDS_LIST, VDH_ID_LIST],
      answeredOn: CHECKED,
    },
  ],
};
