/** What an office asks a paper to prove. */
export type Purpose =
  | 'identity'
  | 'legal-presence'
  | 'residency-primary'
  | 'residency-secondary'
  | 'ssn'
  | 'birth-primary'
  | 'birth-secondary'
  | 'relative-request';

/** Papers a person can hold, or that a step gives them. The order breaks ties. */
export const PAPER_IDS = [
  'prison-form',
  'probation-form',
  'birth-certificate',
  'us-passport',
  'work-school-id',
  'state-id-1yr',
  'state-id-5yr',
  'medicaid-card',
  'utility-bill-2mo',
  'utility-bill-6mo',
  'school-records',
  'dd214',
  'selective-service',
  'relative-with-id',
  'lease',
  'shelter-agreement',
  'change-of-address',
  'bank-statement',
  'pay-stub',
  'medical-bill',
  'postmarked-mail',
  'government-letter',
  'business-bill',
  'ssn-known',
  'ssn-paper',
  'address-proofs',
  'state-id',
] as const;
export type PaperId = (typeof PAPER_IDS)[number];

export type StepKey =
  | 'birth-certificate-dmv'
  | 'birth-certificate-relative'
  | 'birth-certificate-other-state'
  | 'gather-address'
  | 'gather-ssn'
  | 'state-id';

/** Steps written by any guide are found and replaced by this name. */
export type GuideId = 'va-id' | 'va-food';

export interface Need {
  purpose: Purpose;
  count: number;
}

/** Met when every Need in any one of the inner lists is met. */
export type AnyOf = Need[][];

export interface RuleSource {
  label: string;
  url: string;
  edition: string;
  /** The day a person last read the source, as YYYY-MM-DD. */
  checkedOn: string;
}

export interface RuleMeta {
  id: string;
  jurisdiction: 'US-VA';
  owner: string;
  effectiveFrom: string;
  /** Last day the rule applies. A rule past this day is never used. */
  effectiveTo?: string;
  source: RuleSource;
  /** Other sources its words rest on. The rule comes due when any of them does. */
  also?: RuleSource[];
}

export interface PaperUse extends RuleMeta {
  paper: PaperId;
  purpose: Purpose;
  /** How many proofs this one paper counts as. */
  fills: number;
  /** Papers of one kind count once for a purpose, however many are held. */
  kind?: 'utility-bill';
  /** Limits this use only. The same paper may have no limit for another use. */
  validDays?: number;
}

export interface StepRule extends RuleMeta {
  key: StepKey;
  /** `office` issues a paper, `gather` is the person's own work, `outside` has rules we have not read. */
  kind: 'office' | 'gather' | 'outside';
  requires: AnyOf[];
  yields: PaperId[];
  costLabel?: string;
  costCents: number;
  /** Our own planning allowance, not an official time. Never shown to a reader. */
  planDays: number;
  mailOption?: string;
}

/** A question the rules left open. A guide stays hidden until all of its own are answered. */
export interface Confirmation {
  id: number;
  question: string;
  /** `source`: an official source answers it. `guide`: none does, so the guide does not rely on it. */
  settledBy: 'source' | 'guide';
  answer: string | null;
  sources: RuleSource[];
  answeredOn: string | null;
}

/** What every rulebook has, whatever its planner needs beyond this. */
export interface RuleSet {
  version: string;
  uses: RuleMeta[];
  steps: RuleMeta[];
  /** The ids of the questions that must be settled before launch. */
  mustSettle: readonly number[];
  confirmations: Confirmation[];
}

export interface Rulebook extends RuleSet {
  uses: PaperUse[];
  steps: StepRule[];
}
