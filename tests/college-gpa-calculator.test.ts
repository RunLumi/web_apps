import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildTranscriptCsv,
  buildTranscriptSummaryText,
  calculateTargetGpa,
  calculateTranscript,
  createSampleTranscript,
  DEFAULT_PRIOR_BASELINE,
  determineStanding,
  getEffectiveGradePoints,
  resolveGradeOption,
  SCALES,
  validateThresholds,
  type ExportLabels,
  type PriorBaseline,
  type Semester,
} from '../src/apps/college-gpa-calculator/gpa.ts';

const TEST_LABELS: ExportLabels = {
  semester: 'Semester',
  courseCode: 'Code',
  courseName: 'Course',
  credits: 'Credits',
  grade: 'Grade',
  status: 'Type',
  tier: 'Tier',
  gradePoints: 'Pts',
  qualityPoints: 'Quality Points',
  repeat: 'Repeat',
  semesterGpa: 'Term GPA',
  cumulativeGpa: 'Cumulative GPA',
  attemptedCredits: 'Attempted Credits',
  earnedCredits: 'Earned Credits',
  standing: 'Standing',
  title: 'Transcript Summary',
  scale: 'Scale',
  priorBaseline: 'Prior Baseline',
  statusNames: {
    graded: 'Graded',
    pass: 'Pass',
    'no-pass': 'No Pass',
    withdraw: 'Withdraw',
  },
  tierNames: {
    regular: 'Regular',
    honors: 'Honors',
    'ap-ib': 'AP/IB',
  },
  standingName: 'Cum Laude',
  scaleName: 'US 4.0 (+/-)',
  yes: 'Repeat',
  no: 'No',
  na: 'N/A',
};

describe('college-gpa-calculator logic', () => {
  it('verifies exact worked example on the pre-loaded sample transcript (US 4.0 +/-)', () => {
    const sample = createSampleTranscript();
    const res = calculateTranscript(
      sample,
      'us-4-pm',
      DEFAULT_PRIOR_BASELINE,
      SCALES['us-4-pm'].defaultThresholds,
    );

    assert.equal(res.issues.length, 0);
    assert.equal(res.semesters.length, 2);

    const fall = res.semesters[0];
    assert.equal(fall.gpaCredits, 14);
    assert.equal(fall.attemptedCredits, 15);
    assert.equal(fall.earnedCredits, 15);
    assert.ok(Math.abs(fall.qualityPoints - 48.7) < 1e-6);
    assert.ok(Math.abs((fall.semesterGpa ?? 0) - 3.4786) < 0.001);
    assert.equal(fall.isDeansList, false);

    const spring = res.semesters[1];
    assert.equal(spring.gpaCredits, 16);
    assert.equal(spring.earnedCredits, 16);
    assert.ok(Math.abs(spring.qualityPoints - 58.2) < 1e-6);
    assert.ok(Math.abs((spring.semesterGpa ?? 0) - 3.6375) < 0.001);
    assert.equal(spring.isDeansList, true);

    assert.equal(res.totalGpaCredits, 30);
    assert.equal(res.totalAttemptedCredits, 31);
    assert.equal(res.totalEarnedCredits, 31);
    assert.ok(Math.abs(res.totalQualityPoints - 106.9) < 1e-6);
    assert.ok(Math.abs((res.cumulativeGpa ?? 0) - 3.5633) < 0.001);
    assert.equal(res.standing, 'cum-laude');
  });

  it('calculates all 5 grading scales accurately including weighted 5.0 tiers and F cap', () => {
    assert.equal(getEffectiveGradePoints('us-4-pm', 'A-', 'regular').effectivePoints, 3.7);
    assert.equal(getEffectiveGradePoints('us-4-flat', 'A-', 'regular').effectivePoints, 4.0);
    assert.equal(getEffectiveGradePoints('scale-433', 'A+', 'regular').effectivePoints, 4.33);
    assert.equal(getEffectiveGradePoints('scale-433', 'A-', 'regular').effectivePoints, 3.67);

    // Weighted 5.0
    assert.equal(getEffectiveGradePoints('weighted-5', 'A', 'regular').effectivePoints, 4.0);
    assert.equal(getEffectiveGradePoints('weighted-5', 'A', 'honors').effectivePoints, 4.5);
    assert.equal(getEffectiveGradePoints('weighted-5', 'A', 'ap-ib').effectivePoints, 5.0);
    assert.equal(getEffectiveGradePoints('weighted-5', 'B+', 'honors').effectivePoints, 3.8);
    assert.equal(getEffectiveGradePoints('weighted-5', 'B', 'ap-ib').effectivePoints, 4.0);
    // F stays 0.0 regardless of Honors or AP/IB tier
    assert.equal(getEffectiveGradePoints('weighted-5', 'F', 'honors').effectivePoints, 0.0);
    assert.equal(getEffectiveGradePoints('weighted-5', 'F', 'ap-ib').effectivePoints, 0.0);

    // Vietnam 10 -> 4 scale
    assert.equal(resolveGradeOption('vn-10-to-4', 'A').points, 4.0);
    assert.equal(resolveGradeOption('vn-10-to-4', 'B+').points, 3.5);
    assert.equal(resolveGradeOption('vn-10-to-4', 'B').points, 3.0);
    assert.equal(resolveGradeOption('vn-10-to-4', 'C+').points, 2.5);
    assert.equal(resolveGradeOption('vn-10-to-4', 'C').points, 2.0);
    assert.equal(resolveGradeOption('vn-10-to-4', 'D+').points, 1.5);
    assert.equal(resolveGradeOption('vn-10-to-4', 'D').points, 1.0);
    assert.equal(resolveGradeOption('vn-10-to-4', 'F').points, 0.0);
  });

  it('handles Pass, No Pass, and Withdraw statuses properly', () => {
    const semesters: Semester[] = [
      {
        id: 's1',
        name: 'Term 1',
        courses: [
          {
            id: 'c1',
            code: 'CS1',
            name: 'Algorithms',
            credits: 4,
            grade: 'A',
            status: 'graded',
            tier: 'regular',
            isRepeat: false,
            replacedGrade: 'F',
            replacedCredits: 4,
            replacedTier: 'regular',
          },
          {
            id: 'c2',
            code: 'PE1',
            name: 'Sports',
            credits: 2,
            grade: 'F',
            status: 'pass',
            tier: 'regular',
            isRepeat: false,
            replacedGrade: 'F',
            replacedCredits: 2,
            replacedTier: 'regular',
          },
          {
            id: 'c3',
            code: 'LAB1',
            name: 'Seminar',
            credits: 1,
            grade: 'A',
            status: 'no-pass',
            tier: 'regular',
            isRepeat: false,
            replacedGrade: 'F',
            replacedCredits: 1,
            replacedTier: 'regular',
          },
          {
            id: 'c4',
            code: 'HIST1',
            name: 'History',
            credits: 3,
            grade: 'C',
            status: 'withdraw',
            tier: 'regular',
            isRepeat: false,
            replacedGrade: 'F',
            replacedCredits: 3,
            replacedTier: 'regular',
          },
        ],
      },
    ];

    const res = calculateTranscript(
      semesters,
      'us-4-pm',
      DEFAULT_PRIOR_BASELINE,
      SCALES['us-4-pm'].defaultThresholds,
    );

    assert.equal(res.totalGpaCredits, 4);
    assert.equal(res.totalAttemptedCredits, 7); // 4 + 2 + 1 (withdraw excluded)
    assert.equal(res.totalEarnedCredits, 6); // 4 (A) + 2 (Pass)
    assert.equal(res.cumulativeGpa, 4.0);
  });

  it('applies course repeat / grade replacement to cumulative GPA while keeping term GPA exact', () => {
    const prior: PriorBaseline = {
      enabled: true,
      credits: 30,
      gpa: 3.0,
      earnedCredits: 27, // e.g., had a 3-cr F previously
      useCustomEarned: true,
    };

    const semesters: Semester[] = [
      {
        id: 's1',
        name: 'Retake Term',
        courses: [
          {
            id: 'c1',
            code: 'CHEM 101',
            name: 'Chemistry',
            credits: 3,
            grade: 'A',
            status: 'graded',
            tier: 'regular',
            isRepeat: true,
            replacedGrade: 'F',
            replacedCredits: 3,
            replacedTier: 'regular',
          },
          {
            id: 'c2',
            code: 'ENG 200',
            name: 'Literature',
            credits: 3,
            grade: 'B',
            status: 'graded',
            tier: 'regular',
            isRepeat: false,
            replacedGrade: 'D',
            replacedCredits: 3,
            replacedTier: 'regular',
          },
        ],
      },
    ];

    const res = calculateTranscript(
      semesters,
      'us-4-pm',
      prior,
      SCALES['us-4-pm'].defaultThresholds,
    );

    // Term GPA = (12 + 9) / 6 = 3.50
    assert.equal(res.semesters[0].semesterGpa, 3.5);
    // Cum GPA cr = 30 + 6 - 3 = 33; QP = 90 + 21 - 0 = 111; GPA = 111/33 = 3.3636
    assert.equal(res.totalGpaCredits, 33);
    assert.equal(res.totalEarnedCredits, 33); // 27 + 6 - 0
    assert.ok(Math.abs((res.cumulativeGpa ?? 0) - 3.3636) < 0.001);
    assert.equal(res.issues.length, 0);

    // Replacing a passing D should not double-count earned credits
    semesters[0].courses[0].replacedGrade = 'D';
    const resD = calculateTranscript(
      semesters,
      'us-4-pm',
      { ...prior, earnedCredits: 30 },
      SCALES['us-4-pm'].defaultThresholds,
    );
    // QP = 90 + 21 - 3 = 108; GPA = 108/33 = 3.2727
    assert.ok(Math.abs((resD.cumulativeGpa ?? 0) - 3.2727) < 0.001);
    assert.equal(resD.totalEarnedCredits, 33); // 30 + 6 - 3
  });

  it('flags validation errors when repeat credits exceed prior credits or bounds fail', () => {
    const semesters: Semester[] = [
      {
        id: 's1',
        name: 'Term 1',
        courses: [
          {
            id: 'c1',
            code: 'X',
            name: 'Invalid',
            credits: 15, // exceeds max 12
            grade: 'A',
            status: 'graded',
            tier: 'regular',
            isRepeat: false,
            replacedGrade: 'F',
            replacedCredits: 3,
            replacedTier: 'regular',
          },
          {
            id: 'c2',
            code: 'Y',
            name: 'Over-repeat',
            credits: 3,
            grade: 'A',
            status: 'graded',
            tier: 'regular',
            isRepeat: true,
            replacedGrade: 'D',
            replacedCredits: 3,
            replacedTier: 'regular',
          },
        ],
      },
    ];

    const res = calculateTranscript(
      semesters,
      'us-4-pm',
      DEFAULT_PRIOR_BASELINE,
      SCALES['us-4-pm'].defaultThresholds,
    );
    const codes = res.issues.map((i) => i.code);
    assert.ok(codes.includes('credits-range'));
    assert.ok(codes.includes('repeat-exceeds-prior'));

    // Invalid threshold order
    assert.equal(
      validateThresholds(
        { summa: 3.4, magna: 3.7, cumLaude: 3.5, deansList: 3.5, goodStanding: 2.0 },
        4.0,
      ),
      false,
    );
  });

  it('solves target GPA what-if scenarios including the worked example and unreachable goals', () => {
    // Worked example: 30 cr, 106.90 QP, target 3.70, remaining 30 cr
    const sample = calculateTargetGpa({
      currentGpaCredits: 30,
      currentQualityPoints: 106.9,
      targetGpa: 3.7,
      remainingCredits: 30,
      scaleId: 'us-4-pm',
    });
    assert.equal(sample.feasibility, 'stretch');
    assert.ok(Math.abs((sample.requiredGpa ?? 0) - 3.8367) < 0.001);
    assert.ok(Math.abs(sample.neededQualityPoints - 115.1) < 0.01);
    assert.ok(Math.abs(sample.maxPossibleGpa - 3.7817) < 0.001);
    assert.equal(sample.closestGradeCode, 'A');

    // Unreachable goal
    const impossible = calculateTargetGpa({
      currentGpaCredits: 60,
      currentQualityPoints: 180,
      targetGpa: 3.6,
      remainingCredits: 30,
      scaleId: 'us-4-pm',
    });
    assert.equal(impossible.feasibility, 'unreachable');
    assert.ok(Math.abs(impossible.maxPossibleGpa - 3.3333) < 0.001);

    // Already met goal
    const met = calculateTargetGpa({
      currentGpaCredits: 60,
      currentQualityPoints: 234, // 3.90
      targetGpa: 2.5,
      remainingCredits: 30,
      scaleId: 'us-4-pm',
    });
    assert.equal(met.feasibility, 'already-met');

    // Achievable goal
    const ok = calculateTargetGpa({
      currentGpaCredits: 30,
      currentQualityPoints: 96, // 3.20
      targetGpa: 3.35,
      remainingCredits: 30,
      scaleId: 'us-4-pm',
    });
    assert.equal(ok.feasibility, 'achievable');
    assert.equal(ok.requiredGpa, 3.5);

    // Invalid inputs
    const invalid = calculateTargetGpa({
      currentGpaCredits: 30,
      currentQualityPoints: 96,
      targetGpa: 4.5, // > 4.0 scale max
      remainingCredits: 30,
      scaleId: 'us-4-pm',
    });
    assert.equal(invalid.feasibility, 'invalid');
  });

  it('classifies academic standing thresholds accurately', () => {
    const t = SCALES['us-4-pm'].defaultThresholds;
    assert.equal(determineStanding(3.95, 15, t), 'summa');
    assert.equal(determineStanding(3.75, 15, t), 'magna');
    assert.equal(determineStanding(3.55, 15, t), 'cum-laude');
    assert.equal(determineStanding(2.5, 15, t), 'good');
    assert.equal(determineStanding(1.8, 15, t), 'probation');
    assert.equal(determineStanding(null, 0, t), 'na');
  });

  it('builds valid escaped CSV and plain-text transcript summary', () => {
    const semesters = createSampleTranscript();
    semesters[0].courses[0].name = 'Calculus I, "Honors"';
    const res = calculateTranscript(
      semesters,
      'us-4-pm',
      DEFAULT_PRIOR_BASELINE,
      SCALES['us-4-pm'].defaultThresholds,
    );

    const csv = buildTranscriptCsv(semesters, res, TEST_LABELS);
    assert.ok(csv.includes('"Calculus I, ""Honors"""'));
    assert.ok(csv.startsWith('Semester,Code,Course,Credits'));

    const text = buildTranscriptSummaryText(semesters, res, DEFAULT_PRIOR_BASELINE, TEST_LABELS);
    assert.ok(text.includes('Transcript Summary'));
    assert.ok(text.includes('Fall 2025'));
    assert.ok(text.includes('Cumulative GPA: 3.56 / 4.00'));
  });
});
