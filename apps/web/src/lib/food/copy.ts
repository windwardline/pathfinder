import type {
  FoodAnswers,
  FoodApplicant,
  FoodPaper,
  FoodPlannedStep,
  FoodStepKey,
  StepText,
} from '@pathfinder/core';
import { longDate } from '@/lib/guide/copy';

/**
 * Every word of the Virginia food guide, in one file so that a translation, or a
 * change to a rule, happens in one place. Import types only from core: this file
 * is also used in the browser.
 */

export const LEGAL_AID = {
  label: 'Virginia legal aid',
  number: '866-534-5243',
  href: 'tel:+18665345243',
} as const;
export const SNAP_URL = 'https://dss.virginia.gov/relief/food-assistance/snap/';
const OFFICES = {
  label: 'Find your local office',
  url: 'https://www.dss.virginia.gov/localagency/',
};
const FORM = {
  label: 'See or print the form (PDF)',
  url: 'https://dss.virginia.gov/media/vdss/benefit-programs/documents/snap/Application-for-Benefits-eng.pdf',
};

export const foodText = {
  title: 'Get food with SNAP',
  intro:
    'For adults in Virginia who are home from prison or jail and need food. SNAP is what used to be called food stamps. Answer up to six questions. You get the steps in order.',
  privacy:
    'We do not ask for your name, your Social Security number, exact amounts of money, or your record. Your answers are used to work out your route and are not kept.',
  callFirst:
    'These steps come from published state rules. No office has confirmed them to us, and a worker may ask for something else.',
};

const UNLOCKS: Partial<Record<string, string>> = {
  'ask-medicaid': 'Health coverage',
  'medicaid-inside': 'Health coverage',
  'ask-program': 'An answer about SNAP while you live there',
  'three-months': 'A plan to keep food after three months',
};

/** What a step leads to when no other step waits on it. */
export const foodUnlocks = (stepKey: string) => UNLOCKS[stepKey] ?? 'Food each month';

export const foodPaperNames: Record<FoodPaper, string> = {
  'prison-form': 'Prison release form',
  'photo-id': 'Driver’s license or state ID',
  'work-school-id': 'Work or school ID',
  'health-card': 'Medicaid or health insurance card',
  'ssn-card': 'Social Security card',
  'birth-certificate': 'Birth certificate',
  'pay-stub': 'Pay stub',
};

const NOTICE =
  'The form asks if you are violating probation or parole, or running from a felony charge or sentence. It also asks about some violent and sexual convictions since February 2014. Answer truthfully. The office can share answers with police who are looking for someone. If any of this may apply to you, call legal aid first: 866-534-5243. It is free. Virginia law says a drug felony alone is not a reason to refuse SNAP.';

const TURN_IT_IN =
  'You can turn in the form the day you ask, even if they tell you not to bother. Ask for a copy with the date on it.';

const FAST_PAGE =
  'Fill in the page headed “Expedited Service for SNAP Benefits” too: money, rent, utilities, and a phone number if you have one. The office uses it to check for 7-day service.';
const VOTING =
  'The form also asks if you want to register to vote. You do not have to answer, and it does not affect SNAP.';

const isApplicant = (answers: FoodAnswers): answers is FoodApplicant => 'money' in answers;

function speed(answers: FoodApplicant): { todo: string[]; notes: string[] } {
  if (answers.money === 'neither') {
    return {
      todo: [],
      notes: ['The office has 30 days to decide. It must also check every new application for faster service.'],
    };
  }
  return {
    todo: ['Say: “Please check me for expedited service.”'],
    notes: [
      answers.money === 'unsure'
        ? 'Expedited service means benefits within 7 days, for people with very little money. The office must check every new application for it, so you do not have to know.'
        : 'Expedited service means benefits within 7 days of applying, for people with very little money.',
    ],
  };
}

function wordsFor(key: FoodStepKey, answers: FoodAnswers): StepText {
  const applicant = isApplicant(answers) ? answers : null;
  const fast = applicant ? speed(applicant) : { todo: [], notes: [] };
  const noAddress = applicant?.staying === 'no-address';

  switch (key) {
    case 'apply-snap':
      return {
        title: 'Apply for SNAP today',
        why: 'Your first month counts from the day you apply. You do not need ID or any papers to turn in the form.',
        goTo: 'The local Department of Social Services where you are staying. Or call 833-522-5582.',
        link: OFFICES,
        todo: [
          'Fill in your name, address, and signature. That is enough to turn it in.',
          FAST_PAGE,
          ...(noAddress ? ['No address? Describe where you stay.'] : []),
          ...fast.todo,
          'Ask for Medicaid too. The same office takes it, so one trip can do both.',
        ],
        form: FORM,
        bring: [],
        notes: [
          ...fast.notes,
          TURN_IT_IN,
          'If you live with others but buy and cook your own food, or plan to once you have SNAP, apply as one person.',
          'You apply together if you live with your husband or wife, with your child who is 21 or younger, or with your parent and you are 21 or younger.',
          VOTING,
        ],
        notice: NOTICE,
      };
    case 'apply-with-staff':
      return {
        title: 'Ask staff to apply for SNAP with you',
        why: 'In a treatment program, staff turn in the application for you. Your first month counts from the day they do.',
        goTo: 'The staff at your program',
        todo: ['Ask who handles SNAP, and ask them to send yours today.', FAST_PAGE, ...fast.todo],
        form: FORM,
        bring: [],
        notes: [
          ...fast.notes,
          'This works in approved drug and alcohol programs. Ask staff if yours is one.',
          VOTING,
        ],
        notice: NOTICE,
      };
    case 'ask-program':
      return {
        title: 'Ask the program if residents can get SNAP',
        why: 'SNAP has different rules for a program that gives more than half of your meals. Staff should know how it works there.',
        goTo: 'The staff at your program',
        bring: [],
        notes: [
          'The day you move out, apply for SNAP at the local Department of Social Services. You do not need ID to turn in the form.',
        ],
        link: OFFICES,
        notice: NOTICE,
      };
    case 'medicaid-inside':
      return {
        title: 'Ask staff to help you apply for Medicaid',
        why: 'Medicaid is health coverage. You can apply once you are within 45 days of your release date.',
        goTo: 'Staff at your prison or jail. The number they call is 833-818-8752, Monday to Friday, 8 to 5.',
        todo: ['Be on the call with them. You have to be there.'],
        bring: [],
        notes: [
          'Need a hospital sooner, or already have Medicaid? Ask staff now. There is a different form.',
          'Applying for SSI before you get out? You can apply for SNAP at the same time.',
          'Come back to this page the day you get out, and apply for SNAP that day.',
        ],
        notice: NOTICE,
      };
    case 'ask-medicaid':
      return {
        title: 'Ask for Medicaid',
        why:
          applicant && applicant.staying !== 'program'
            ? 'Medicaid is health coverage. The same office takes the application, so one trip can do both.'
            : 'Medicaid is health coverage. It is a separate application, so you do not have to wait for an answer about SNAP.',
        goTo: 'The local Department of Social Services. Or call Cover Virginia at 1-855-242-8282.',
        link: OFFICES,
        bring: [],
        notes: [
          'Some adults must show work from March 1, 2027. People released in the last three months are exempt.',
        ],
        alsoUnlocks: 'A Medicaid card can be one of the two papers that get you a Virginia birth certificate.',
      };
    case 'find-person':
      return {
        title: 'Find someone who can confirm who you are',
        why: 'The office has to check who you are. When you have no papers, it can ask a person who knows you.',
        todo: ['Get their name and phone number. Tell them the office may call.'],
        bring: [],
        notes: [
          'Pick someone you do not live with, such as a shelter worker, a counselor, an employer, or a neighbor.',
        ],
      };
    case 'ask-ssn':
      return {
        title: 'Ask Social Security for your number',
        why: 'SNAP needs your number, or proof that you asked for one.',
        goTo: 'A Social Security office',
        todo: ['Ask for form SS-5, the application for a Social Security number.', 'Ask for a paper that shows you applied.'],
        bring: [],
        notes: [
          applicant?.money === 'neither'
            ? 'Turn in your SNAP form first. The office needs this proof before it decides.'
            : 'Turn in your SNAP form first. The office needs this proof before it decides. With 7-day service, it is due with your other papers.',
          'Social Security will want proof of your birth and of who you are. Ask what they accept.',
        ],
        alsoUnlocks: 'DMV asks for the same number for a Virginia ID. A Social Security card is one paper that shows it.',
      };
    case 'interview':
      return {
        title: 'Do your interview',
        why: 'The office cannot decide without it. If you miss it, call and ask for another. If you do not, they turn you down on the 30th day.',
        goTo: 'By phone, or at the office',
        todo: [
          ...(applicant?.staying === 'program'
            ? ['Do it with the staff member who applied for you. The office cannot do it without them.']
            : []),
          'Tell them if anything on this list is true. Many adults get only three months of SNAP, and these can lift that limit.',
          ...(noAddress
            ? ['Ask for a “vault card” you can pick up. Cards come by mail, and the post office will not forward them.']
            : []),
        ],
        tell: [
          'A health problem keeps you from working',
          'You are pregnant',
          'A child under 14 lives with you',
          'You care for someone who is sick or disabled',
          'You work 20 hours a week or more',
          'You are in school at least half-time',
          'You are in drug or alcohol treatment',
          'You get unemployment, or asked for it',
          'You are Native American',
          'Six months or more without a home, shelters and halfway houses included',
          'You are in a work program, volunteer, or work in exchange for rent',
        ],
        bring: [
          ...(applicant?.identity ?? []).map(paper => foodPaperNames[paper]),
          'The name and phone number of someone who knows you',
        ],
        notes: [],
        alsoUnlocks: 'A letter from this office counts toward proof of address for a Virginia ID.',
      };
    case 'send-papers':
      return {
        title: 'Send the papers they ask for',
        why:
          applicant?.money === 'neither'
            ? 'The office cannot decide until it has them. Your letter has the date.'
            : 'If you got benefits in the first week, they stop if these are late. Your letter has the date.',
        todo: ['Keep a copy of what you send, and write down the day.'],
        bring: [],
        notes:
          applicant?.money === 'neither'
            ? []
            : [
                'After fast service: if you applied on the 1st to the 15th, papers are due by the 30th day. If you applied later in the month, they are due by the end of the next month.',
              ],
      };
    case 'three-months':
      return {
        title: 'Plan for the three-month limit',
        why:
          applicant?.staying === 'program'
            ? 'Many adults under 65 get SNAP for only three full months in three years. Being in treatment can lift this limit. Plan for when you finish.'
            : 'Many adults under 65 get SNAP for only three full months in three years, unless they work 20 hours a week or are exempt.',
        bring: [],
        todo: ['Ask the office which work programs and volunteering count toward the 20 hours.'],
        notes: [
          'A first month with only part of the benefits does not count.',
          'If something changes, such as your health or a new job, tell the office. It can change the limit.',
        ],
      };
  }
}

export function foodStepText(step: FoodPlannedStep, answers: FoodAnswers): StepText {
  const text = wordsFor(step.key, answers);
  return step.overdue
    ? {
        ...text,
        notes: [`Last checked on ${longDate(step.overdue)}. Call before you go.`, ...text.notes],
      }
    : text;
}
