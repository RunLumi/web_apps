export type ScaleId =
  | 'us-4-pm'
  | 'us-4-flat'
  | 'scale-433'
  | 'weighted-5'
  | 'vn-10-to-4';

export type CourseTier = 'regular' | 'honors' | 'ap-ib';

export type CourseStatus = 'graded' | 'pass' | 'no-pass' | 'withdraw';

export type StandingId =
  | 'summa'
  | 'magna'
  | 'cum-laude'
  | 'good'
  | 'probation'
  | 'na';

export type TargetFeasibility =
  | 'already-met'
  | 'achievable'
  | 'stretch'
  | 'unreachable'
  | 'invalid';

export type GradeOption = {
  code: string;
  points: number;
  range10?: string;
};

export type ScaleDefinition = {
  id: ScaleId;
  maxPoints: number;
  supportsTiers: boolean;
  grades: readonly GradeOption[];
  defaultThresholds: StandingThresholds;
};

export type StandingThresholds = {
  summa: number;
  magna: number;
  cumLaude: number;
  deansList: number;
  goodStanding: number;
};

export type Course = {
  id: string;
  code: string;
  name: string;
  credits: number;
  grade: string;
  status: CourseStatus;
  tier: CourseTier;
  isRepeat: boolean;
  replacedGrade: string;
  replacedCredits: number;
  replacedTier: CourseTier;
};

export type Semester = {
  id: string;
  name: string;
  courses: Course[];
};

export type PriorBaseline = {
  enabled: boolean;
  credits: number;
  gpa: number;
  earnedCredits: number;
  useCustomEarned: boolean;
};

export type ValidationIssue = {
  code:
    | 'credits-range'
    | 'replaced-credits-range'
    | 'prior-credits-range'
    | 'prior-gpa-range'
    | 'remaining-credits-range'
    | 'target-gpa-range'
    | 'threshold-order'
    | 'repeat-exceeds-prior';
  semesterId?: string;
  courseId?: string;
};

export type CourseEvaluation = {
  courseId: string;
  countedInGpa: boolean;
  gpaCredits: number;
  earnedCredits: number;
  attemptedCredits: number;
  basePoints: number;
  effectivePoints: number;
  qualityPoints: number;
  replacedGpaCredits: number;
  replacedEarnedCredits: number;
  replacedQualityPoints: number;
};

export type SemesterSummary = {
  semesterId: string;
  name: string;
  attemptedCredits: number;
  gpaCredits: number;
  earnedCredits: number;
  qualityPoints: number;
  semesterGpa: number | null;
  cumulativeGpaCredits: number;
  cumulativeEarnedCredits: number;
  cumulativeAttemptedCredits: number;
  cumulativeQualityPoints: number;
  cumulativeGpa: number | null;
  replacedCreditsTotal: number;
  replacedQualityPointsTotal: number;
  isDeansList: boolean;
  courseEvaluations: CourseEvaluation[];
};

export type TranscriptResult = {
  scaleId: ScaleId;
  maxPoints: number;
  semesters: SemesterSummary[];
  totalAttemptedCredits: number;
  totalGpaCredits: number;
  totalEarnedCredits: number;
  totalQualityPoints: number;
  totalReplacedCredits: number;
  cumulativeGpa: number | null;
  standing: StandingId;
  issues: ValidationIssue[];
};

export type TargetGpaInput = {
  currentGpaCredits: number;
  currentQualityPoints: number;
  targetGpa: number;
  remainingCredits: number;
  scaleId: ScaleId;
};

export type TargetGpaResult = {
  feasibility: TargetFeasibility;
  requiredGpa: number | null;
  maxPossibleGpa: number;
  minPossibleGpa: number;
  neededQualityPoints: number;
  closestGradeCode: string | null;
  scaleMax: number;
};

export const BOUNDS = {
  minCredits: 0.5,
  maxCredits: 12,
  maxSemesters: 20,
  maxCoursesPerSemester: 25,
  minPriorCredits: 0,
  maxPriorCredits: 300,
  minRemainingCredits: 0.5,
  maxRemainingCredits: 200,
} as const;

export const SCALE_ORDER: readonly ScaleId[] = [
  'us-4-pm',
  'us-4-flat',
  'scale-433',
  'weighted-5',
  'vn-10-to-4',
];

export const COURSE_TIERS: readonly CourseTier[] = ['regular', 'honors', 'ap-ib'];

export const COURSE_STATUSES: readonly CourseStatus[] = [
  'graded',
  'pass',
  'no-pass',
  'withdraw',
];

const US_4_PM_GRADES: readonly GradeOption[] = [
  { code: 'A+', points: 4.0 },
  { code: 'A', points: 4.0 },
  { code: 'A-', points: 3.7 },
  { code: 'B+', points: 3.3 },
  { code: 'B', points: 3.0 },
  { code: 'B-', points: 2.7 },
  { code: 'C+', points: 2.3 },
  { code: 'C', points: 2.0 },
  { code: 'C-', points: 1.7 },
  { code: 'D+', points: 1.3 },
  { code: 'D', points: 1.0 },
  { code: 'D-', points: 0.7 },
  { code: 'F', points: 0.0 },
];

const US_4_FLAT_GRADES: readonly GradeOption[] = [
  { code: 'A', points: 4.0 },
  { code: 'B', points: 3.0 },
  { code: 'C', points: 2.0 },
  { code: 'D', points: 1.0 },
  { code: 'F', points: 0.0 },
];

const SCALE_433_GRADES: readonly GradeOption[] = [
  { code: 'A+', points: 4.33 },
  { code: 'A', points: 4.0 },
  { code: 'A-', points: 3.67 },
  { code: 'B+', points: 3.33 },
  { code: 'B', points: 3.0 },
  { code: 'B-', points: 2.67 },
  { code: 'C+', points: 2.33 },
  { code: 'C', points: 2.0 },
  { code: 'C-', points: 1.67 },
  { code: 'D+', points: 1.33 },
  { code: 'D', points: 1.0 },
  { code: 'D-', points: 0.67 },
  { code: 'F', points: 0.0 },
];

const VN_10_TO_4_GRADES: readonly GradeOption[] = [
  { code: 'A+', points: 4.0, range10: '9.0–10.0' },
  { code: 'A', points: 4.0, range10: '8.5–8.9' },
  { code: 'B+', points: 3.5, range10: '8.0–8.4' },
  { code: 'B', points: 3.0, range10: '7.0–7.9' },
  { code: 'C+', points: 2.5, range10: '6.5–6.9' },
  { code: 'C', points: 2.0, range10: '5.5–6.4' },
  { code: 'D+', points: 1.5, range10: '5.0–5.4' },
  { code: 'D', points: 1.0, range10: '4.0–4.9' },
  { code: 'F', points: 0.0, range10: '< 4.0' },
];

export const SCALES: Record<ScaleId, ScaleDefinition> = {
  'us-4-pm': {
    id: 'us-4-pm',
    maxPoints: 4.0,
    supportsTiers: false,
    grades: US_4_PM_GRADES,
    defaultThresholds: {
      summa: 3.9,
      magna: 3.7,
      cumLaude: 3.5,
      deansList: 3.5,
      goodStanding: 2.0,
    },
  },
  'us-4-flat': {
    id: 'us-4-flat',
    maxPoints: 4.0,
    supportsTiers: false,
    grades: US_4_FLAT_GRADES,
    defaultThresholds: {
      summa: 3.9,
      magna: 3.7,
      cumLaude: 3.5,
      deansList: 3.5,
      goodStanding: 2.0,
    },
  },
  'scale-433': {
    id: 'scale-433',
    maxPoints: 4.33,
    supportsTiers: false,
    grades: SCALE_433_GRADES,
    defaultThresholds: {
      summa: 4.1,
      magna: 3.9,
      cumLaude: 3.67,
      deansList: 3.67,
      goodStanding: 2.0,
    },
  },
  'weighted-5': {
    id: 'weighted-5',
    maxPoints: 5.0,
    supportsTiers: true,
    grades: US_4_PM_GRADES,
    defaultThresholds: {
      summa: 4.5,
      magna: 4.2,
      cumLaude: 3.9,
      deansList: 3.9,
      goodStanding: 2.5,
    },
  },
  'vn-10-to-4': {
    id: 'vn-10-to-4',
    maxPoints: 4.0,
    supportsTiers: false,
    grades: VN_10_TO_4_GRADES,
    defaultThresholds: {
      summa: 3.6,
      magna: 3.2,
      cumLaude: 3.0,
      deansList: 3.2,
      goodStanding: 2.0,
    },
  },
};

export const DEFAULT_PRIOR_BASELINE: PriorBaseline = {
  enabled: false,
  credits: 30,
  gpa: 3.2,
  earnedCredits: 30,
  useCustomEarned: false,
};

export const DEFAULT_TARGET_GPA = 3.7;
export const DEFAULT_REMAINING_CREDITS = 30;

export function getScale(scaleId: ScaleId): ScaleDefinition {
  return SCALES[scaleId];
}

export function getTierBonus(scaleId: ScaleId, tier: CourseTier, basePoints: number): number {
  if (!SCALES[scaleId].supportsTiers || basePoints <= 0) return 0;
  if (tier === 'honors') return 0.5;
  if (tier === 'ap-ib') return 1.0;
  return 0;
}

/**
 * Resolve a grade code on any scale, gracefully mapping +/- or intermediate grades
 * when a user switches scales (e.g. A- -> A on flat, or B+ -> B+ on VN scale).
 */
export function resolveGradeOption(scaleId: ScaleId, code: string): GradeOption {
  const scale = SCALES[scaleId];
  const exact = scale.grades.find((g) => g.code === code);
  if (exact) return exact;

  // Fallback by base letter
  const letter = code.charAt(0).toUpperCase();
  const byLetter =
    scale.grades.find((g) => g.code === letter) ??
    scale.grades.find((g) => g.code.startsWith(letter));
  if (byLetter) return byLetter;

  return scale.grades[scale.grades.length - 1];
}

export function getEffectiveGradePoints(
  scaleId: ScaleId,
  gradeCode: string,
  tier: CourseTier,
): { basePoints: number; effectivePoints: number } {
  const opt = resolveGradeOption(scaleId, gradeCode);
  const bonus = getTierBonus(scaleId, tier, opt.points);
  const maxPts = SCALES[scaleId].maxPoints;
  return {
    basePoints: opt.points,
    effectivePoints: Math.min(maxPts, round4(opt.points + bonus)),
  };
}

function round4(value: number): number {
  return Math.round(value * 10000) / 10000;
}

export function isValidCredits(value: number): boolean {
  return Number.isFinite(value) && value >= BOUNDS.minCredits && value <= BOUNDS.maxCredits;
}

export function determineStanding(
  gpa: number | null,
  gpaCredits: number,
  thresholds: StandingThresholds,
): StandingId {
  if (gpa === null || gpaCredits <= 0) return 'na';
  const eps = 1e-9;
  if (gpa + eps >= thresholds.summa) return 'summa';
  if (gpa + eps >= thresholds.magna) return 'magna';
  if (gpa + eps >= thresholds.cumLaude) return 'cum-laude';
  if (gpa + eps >= thresholds.goodStanding) return 'good';
  return 'probation';
}

export function validateThresholds(thresholds: StandingThresholds, maxPoints: number): boolean {
  const values = [
    thresholds.summa,
    thresholds.magna,
    thresholds.cumLaude,
    thresholds.deansList,
    thresholds.goodStanding,
  ];
  if (values.some((v) => !Number.isFinite(v) || v < 0 || v > maxPoints)) return false;
  return (
    thresholds.summa >= thresholds.magna &&
    thresholds.magna >= thresholds.cumLaude &&
    thresholds.cumLaude >= thresholds.goodStanding
  );
}

export function createSampleTranscript(): Semester[] {
  return [
    {
      id: 'sem-1',
      name: 'Fall 2025',
      courses: [
        {
          id: 'c-1',
          code: 'MATH 101',
          name: 'Calculus I',
          credits: 4,
          grade: 'A-',
          status: 'graded',
          tier: 'regular',
          isRepeat: false,
          replacedGrade: 'D',
          replacedCredits: 4,
          replacedTier: 'regular',
        },
        {
          id: 'c-2',
          code: 'CS 101',
          name: 'Intro to Computer Science',
          credits: 3,
          grade: 'A',
          status: 'graded',
          tier: 'regular',
          isRepeat: false,
          replacedGrade: 'D',
          replacedCredits: 3,
          replacedTier: 'regular',
        },
        {
          id: 'c-3',
          code: 'ENG 102',
          name: 'Academic Writing',
          credits: 3,
          grade: 'B+',
          status: 'graded',
          tier: 'regular',
          isRepeat: false,
          replacedGrade: 'D',
          replacedCredits: 3,
          replacedTier: 'regular',
        },
        {
          id: 'c-4',
          code: 'PHYS 110',
          name: 'General Physics I',
          credits: 4,
          grade: 'B',
          status: 'graded',
          tier: 'regular',
          isRepeat: false,
          replacedGrade: 'D',
          replacedCredits: 4,
          replacedTier: 'regular',
        },
        {
          id: 'c-5',
          code: 'PE 100',
          name: 'Wellness & Fitness',
          credits: 1,
          grade: 'A',
          status: 'pass',
          tier: 'regular',
          isRepeat: false,
          replacedGrade: 'D',
          replacedCredits: 1,
          replacedTier: 'regular',
        },
      ],
    },
    {
      id: 'sem-2',
      name: 'Spring 2026',
      courses: [
        {
          id: 'c-6',
          code: 'CS 102',
          name: 'Data Structures',
          credits: 4,
          grade: 'A',
          status: 'graded',
          tier: 'regular',
          isRepeat: false,
          replacedGrade: 'D',
          replacedCredits: 4,
          replacedTier: 'regular',
        },
        {
          id: 'c-7',
          code: 'MATH 102',
          name: 'Calculus II',
          credits: 4,
          grade: 'B+',
          status: 'graded',
          tier: 'regular',
          isRepeat: false,
          replacedGrade: 'D',
          replacedCredits: 4,
          replacedTier: 'regular',
        },
        {
          id: 'c-8',
          code: 'STAT 201',
          name: 'Applied Statistics',
          credits: 3,
          grade: 'A-',
          status: 'graded',
          tier: 'regular',
          isRepeat: false,
          replacedGrade: 'D',
          replacedCredits: 3,
          replacedTier: 'regular',
        },
        {
          id: 'c-9',
          code: 'HIST 115',
          name: 'Modern World History',
          credits: 3,
          grade: 'B+',
          status: 'graded',
          tier: 'regular',
          isRepeat: false,
          replacedGrade: 'D',
          replacedCredits: 3,
          replacedTier: 'regular',
        },
        {
          id: 'c-10',
          code: 'ART 105',
          name: 'Design Foundations',
          credits: 2,
          grade: 'A',
          status: 'graded',
          tier: 'regular',
          isRepeat: false,
          replacedGrade: 'D',
          replacedCredits: 2,
          replacedTier: 'regular',
        },
      ],
    },
  ];
}

export function createEmptyCourse(id: string, defaultGrade = 'A'): Course {
  return {
    id,
    code: '',
    name: '',
    credits: 3,
    grade: defaultGrade,
    status: 'graded',
    tier: 'regular',
    isRepeat: false,
    replacedGrade: 'D',
    replacedCredits: 3,
    replacedTier: 'regular',
  };
}

export function calculateTranscript(
  semesters: readonly Semester[],
  scaleId: ScaleId,
  prior: PriorBaseline,
  thresholds: StandingThresholds,
): TranscriptResult {
  const scale = SCALES[scaleId];
  const issues: ValidationIssue[] = [];

  if (!validateThresholds(thresholds, scale.maxPoints)) {
    issues.push({ code: 'threshold-order' });
  }

  let runningGpaCredits = 0;
  let runningEarnedCredits = 0;
  let runningAttemptedCredits = 0;
  let runningQualityPoints = 0;
  let totalReplacedCredits = 0;

  if (prior.enabled) {
    if (
      !Number.isFinite(prior.credits) ||
      prior.credits < BOUNDS.minPriorCredits ||
      prior.credits > BOUNDS.maxPriorCredits
    ) {
      issues.push({ code: 'prior-credits-range' });
    } else if (
      !Number.isFinite(prior.gpa) ||
      prior.gpa < 0 ||
      prior.gpa > scale.maxPoints
    ) {
      issues.push({ code: 'prior-gpa-range' });
    } else {
      runningGpaCredits = prior.credits;
      runningAttemptedCredits = prior.credits;
      runningQualityPoints = prior.credits * prior.gpa;
      runningEarnedCredits = prior.useCustomEarned
        ? Math.max(0, Math.min(BOUNDS.maxPriorCredits, Number.isFinite(prior.earnedCredits) ? prior.earnedCredits : prior.credits))
        : prior.credits;
    }
  }

  const summaries: SemesterSummary[] = [];

  for (const sem of semesters) {
    let semAttempted = 0;
    let semGpaCredits = 0;
    let semEarned = 0;
    let semQP = 0;
    let semReplacedCredits = 0;
    let semReplacedQP = 0;
    let semReplacedEarned = 0;

    const evals: CourseEvaluation[] = [];

    for (const course of sem.courses) {
      const validCr = isValidCredits(course.credits);
      if (!validCr) {
        issues.push({ code: 'credits-range', semesterId: sem.id, courseId: course.id });
      }
      const cr = validCr ? course.credits : 0;

      let countedInGpa = false;
      let gpaCredits = 0;
      let earnedCredits = 0;
      let attemptedCredits = cr;
      let basePoints = 0;
      let effectivePoints = 0;
      let qualityPoints = 0;
      let replacedGpaCredits = 0;
      let replacedEarnedCredits = 0;
      let replacedQualityPoints = 0;

      if (course.status === 'graded') {
        const pts = getEffectiveGradePoints(scaleId, course.grade, course.tier);
        basePoints = pts.basePoints;
        effectivePoints = pts.effectivePoints;
        countedInGpa = validCr;
        gpaCredits = cr;
        qualityPoints = cr * effectivePoints;
        earnedCredits = basePoints > 0 ? cr : 0;

        if (course.isRepeat && validCr) {
          const rCreditsRaw = course.replacedCredits > 0 ? course.replacedCredits : cr;
          if (!isValidCredits(rCreditsRaw)) {
            issues.push({
              code: 'replaced-credits-range',
              semesterId: sem.id,
              courseId: course.id,
            });
          } else {
            const rPts = getEffectiveGradePoints(
              scaleId,
              course.replacedGrade,
              course.replacedTier,
            );
            replacedGpaCredits = rCreditsRaw;
            replacedQualityPoints = rCreditsRaw * rPts.effectivePoints;
            replacedEarnedCredits = rPts.basePoints > 0 ? rCreditsRaw : 0;
          }
        }
      } else if (course.status === 'pass') {
        earnedCredits = cr;
      } else if (course.status === 'no-pass') {
        earnedCredits = 0;
      } else {
        // withdraw
        attemptedCredits = 0;
        earnedCredits = 0;
      }

      semAttempted += attemptedCredits;
      semGpaCredits += gpaCredits;
      semEarned += earnedCredits;
      semQP += qualityPoints;
      semReplacedCredits += replacedGpaCredits;
      semReplacedQP += replacedQualityPoints;
      semReplacedEarned += replacedEarnedCredits;

      evals.push({
        courseId: course.id,
        countedInGpa,
        gpaCredits: round4(gpaCredits),
        earnedCredits: round4(earnedCredits),
        attemptedCredits: round4(attemptedCredits),
        basePoints,
        effectivePoints,
        qualityPoints: round4(qualityPoints),
        replacedGpaCredits: round4(replacedGpaCredits),
        replacedEarnedCredits: round4(replacedEarnedCredits),
        replacedQualityPoints: round4(replacedQualityPoints),
      });
    }

    const priorAvailableGpaCredits = runningGpaCredits;
    if (semReplacedCredits > priorAvailableGpaCredits + 1e-9) {
      issues.push({ code: 'repeat-exceeds-prior', semesterId: sem.id });
    }

    runningAttemptedCredits += semAttempted;
    runningGpaCredits = Math.max(0, runningGpaCredits + semGpaCredits - semReplacedCredits);
    runningEarnedCredits = Math.max(0, runningEarnedCredits + semEarned - semReplacedEarned);
    runningQualityPoints = Math.max(0, runningQualityPoints + semQP - semReplacedQP);
    totalReplacedCredits += semReplacedCredits;

    const semesterGpa = semGpaCredits > 0 ? round4(semQP / semGpaCredits) : null;
    const cumulativeGpa =
      runningGpaCredits > 0 ? round4(runningQualityPoints / runningGpaCredits) : null;

    summaries.push({
      semesterId: sem.id,
      name: sem.name,
      attemptedCredits: round4(semAttempted),
      gpaCredits: round4(semGpaCredits),
      earnedCredits: round4(semEarned),
      qualityPoints: round4(semQP),
      semesterGpa,
      cumulativeGpaCredits: round4(runningGpaCredits),
      cumulativeEarnedCredits: round4(runningEarnedCredits),
      cumulativeAttemptedCredits: round4(runningAttemptedCredits),
      cumulativeQualityPoints: round4(runningQualityPoints),
      cumulativeGpa,
      replacedCreditsTotal: round4(semReplacedCredits),
      replacedQualityPointsTotal: round4(semReplacedQP),
      isDeansList:
        semesterGpa !== null &&
        semGpaCredits > 0 &&
        semesterGpa + 1e-9 >= thresholds.deansList,
      courseEvaluations: evals,
    });
  }

  const finalCumGpa =
    runningGpaCredits > 0 ? round4(runningQualityPoints / runningGpaCredits) : null;

  return {
    scaleId,
    maxPoints: scale.maxPoints,
    semesters: summaries,
    totalAttemptedCredits: round4(runningAttemptedCredits),
    totalGpaCredits: round4(runningGpaCredits),
    totalEarnedCredits: round4(runningEarnedCredits),
    totalQualityPoints: round4(runningQualityPoints),
    totalReplacedCredits: round4(totalReplacedCredits),
    cumulativeGpa: finalCumGpa,
    standing: determineStanding(finalCumGpa, runningGpaCredits, thresholds),
    issues,
  };
}

export function calculateTargetGpa(input: TargetGpaInput): TargetGpaResult {
  const scale = SCALES[input.scaleId];
  const scaleMax = scale.maxPoints;

  if (
    !Number.isFinite(input.remainingCredits) ||
    input.remainingCredits < BOUNDS.minRemainingCredits ||
    input.remainingCredits > BOUNDS.maxRemainingCredits ||
    !Number.isFinite(input.targetGpa) ||
    input.targetGpa < 0 ||
    input.targetGpa > scaleMax ||
    !Number.isFinite(input.currentGpaCredits) ||
    input.currentGpaCredits < 0 ||
    !Number.isFinite(input.currentQualityPoints) ||
    input.currentQualityPoints < 0
  ) {
    return {
      feasibility: 'invalid',
      requiredGpa: null,
      maxPossibleGpa: 0,
      minPossibleGpa: 0,
      neededQualityPoints: 0,
      closestGradeCode: null,
      scaleMax,
    };
  }

  const totalCredits = input.currentGpaCredits + input.remainingCredits;
  const maxPossibleGpa = round4(
    (input.currentQualityPoints + input.remainingCredits * scaleMax) / totalCredits,
  );
  const minPossibleGpa = round4(input.currentQualityPoints / totalCredits);
  const neededQualityPoints = round4(
    input.targetGpa * totalCredits - input.currentQualityPoints,
  );
  const rawRequired = neededQualityPoints / input.remainingCredits;
  const requiredGpa = round4(rawRequired);

  let feasibility: TargetFeasibility;
  if (rawRequired <= 1e-9) {
    feasibility = 'already-met';
  } else if (rawRequired > scaleMax + 1e-9) {
    feasibility = 'unreachable';
  } else if (rawRequired > scaleMax * 0.9) {
    feasibility = 'stretch';
  } else {
    feasibility = 'achievable';
  }

  let closestGradeCode: string | null = null;
  if (feasibility !== 'unreachable' && feasibility !== 'already-met') {
    // Lowest grade on scale whose points >= requiredGpa
    const sortedAsc = [...scale.grades].sort(
      (a, b) => a.points - b.points || a.code.length - b.code.length,
    );
    const match = sortedAsc.find((g) => g.points + 1e-9 >= rawRequired);
    closestGradeCode = match ? match.code : null;
  } else if (feasibility === 'already-met') {
    closestGradeCode = scale.grades[scale.grades.length - 1].code;
  }

  return {
    feasibility,
    requiredGpa: Math.max(0, requiredGpa),
    maxPossibleGpa,
    minPossibleGpa,
    neededQualityPoints: Math.max(0, neededQualityPoints),
    closestGradeCode,
    scaleMax,
  };
}

function escapeCsvCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return '"' + value.replaceAll('"', '""') + '"';
  }
  return value;
}

export type ExportLabels = {
  semester: string;
  courseCode: string;
  courseName: string;
  credits: string;
  grade: string;
  status: string;
  tier: string;
  gradePoints: string;
  qualityPoints: string;
  repeat: string;
  semesterGpa: string;
  cumulativeGpa: string;
  attemptedCredits: string;
  earnedCredits: string;
  standing: string;
  title: string;
  scale: string;
  priorBaseline: string;
  statusNames: Record<CourseStatus, string>;
  tierNames: Record<CourseTier, string>;
  standingName: string;
  scaleName: string;
  yes: string;
  no: string;
  na: string;
};

export function buildTranscriptCsv(
  semesters: readonly Semester[],
  result: TranscriptResult,
  labels: ExportLabels,
): string {
  const header = [
    labels.semester,
    labels.courseCode,
    labels.courseName,
    labels.credits,
    labels.grade,
    labels.status,
    labels.tier,
    labels.gradePoints,
    labels.qualityPoints,
    labels.repeat,
  ];
  const rows: string[][] = [header];

  for (let sIdx = 0; sIdx < semesters.length; sIdx++) {
    const sem = semesters[sIdx];
    const summary = result.semesters[sIdx];
    if (!summary) continue;

    for (let cIdx = 0; cIdx < sem.courses.length; cIdx++) {
      const c = sem.courses[cIdx];
      const ev = summary.courseEvaluations[cIdx];
      rows.push([
        sem.name,
        c.code,
        c.name,
        String(c.credits),
        c.status === 'graded' ? c.grade : labels.statusNames[c.status],
        labels.statusNames[c.status],
        labels.tierNames[c.tier],
        ev && ev.countedInGpa ? ev.effectivePoints.toFixed(2) : labels.na,
        ev && ev.countedInGpa ? ev.qualityPoints.toFixed(2) : '0.00',
        c.isRepeat ? `${labels.yes} (${c.replacedGrade})` : labels.no,
      ]);
    }
  }

  return rows.map((r) => r.map(escapeCsvCell).join(',')).join('\r\n');
}

export function buildTranscriptSummaryText(
  semesters: readonly Semester[],
  result: TranscriptResult,
  prior: PriorBaseline,
  labels: ExportLabels,
): string {
  const lines: string[] = [
    labels.title,
    `${labels.scale}: ${labels.scaleName}`,
    '---',
  ];

  if (prior.enabled) {
    lines.push(
      `${labels.priorBaseline}: ${prior.credits.toFixed(1)} cr | ${prior.gpa.toFixed(2)} GPA`,
    );
  }

  for (let i = 0; i < semesters.length; i++) {
    const sem = semesters[i];
    const summary = result.semesters[i];
    if (!summary) continue;
    const semGpaStr = summary.semesterGpa !== null ? summary.semesterGpa.toFixed(2) : labels.na;
    const cumGpaStr = summary.cumulativeGpa !== null ? summary.cumulativeGpa.toFixed(2) : labels.na;
    lines.push(
      `${sem.name} — ${labels.semesterGpa}: ${semGpaStr} | ${labels.cumulativeGpa}: ${cumGpaStr} | ${labels.earnedCredits}: ${summary.earnedCredits.toFixed(1)}`,
    );
    for (let cIdx = 0; cIdx < sem.courses.length; cIdx++) {
      const c = sem.courses[cIdx];
      const ev = summary.courseEvaluations[cIdx];
      const label = [c.code, c.name].filter(Boolean).join(' - ') || `${labels.courseName} ${cIdx + 1}`;
      const gradeStr = c.status === 'graded' ? c.grade : labels.statusNames[c.status];
      const ptsStr = ev && ev.countedInGpa ? ev.qualityPoints.toFixed(2) : '0.00';
      const repeatTag = c.isRepeat ? ` [${labels.repeat}: ${c.replacedGrade}]` : '';
      lines.push(`  • ${label} (${c.credits} cr) — ${gradeStr} | ${ptsStr} QP${repeatTag}`);
    }
  }

  lines.push('---');
  lines.push(
    `${labels.cumulativeGpa}: ${result.cumulativeGpa !== null ? result.cumulativeGpa.toFixed(2) : labels.na} / ${result.maxPoints.toFixed(2)}`,
  );
  lines.push(`${labels.attemptedCredits}: ${result.totalAttemptedCredits.toFixed(1)}`);
  lines.push(`${labels.earnedCredits}: ${result.totalEarnedCredits.toFixed(1)}`);
  lines.push(`${labels.qualityPoints}: ${result.totalQualityPoints.toFixed(2)}`);
  lines.push(`${labels.standing}: ${labels.standingName}`);

  return lines.join('\n');
}
