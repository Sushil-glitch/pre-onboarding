const express = require('express');
const fs = require('fs');
const { z } = require('zod');
const prisma = require('../config/prisma');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { upload } = require('../middleware/upload');
const { AppError, asyncHandler } = require('../utils/errors');
const { createNotification } = require('../utils/notifications');

const router = express.Router();
const STAFF_ROLES = ['SUPER_ADMIN', 'HR', 'TRAINER_MANAGER'];

const DA_JOURNEY_PLAN = [
  { day: 1, phase: 'Workflow & Brand Data Immersion', moduleKey: 'data_domains', task: 'Study Company, Employee & Client data schemas and Workbook rules.' },
  { day: 2, phase: 'Workflow & Brand Data Immersion', moduleKey: 'data_domains', task: 'Review Talenty, Digital Footprint & Renewvate AI KPI definitions.' },
  { day: 3, phase: 'Workflow & Brand Data Immersion', moduleKey: 'data_domains', task: 'Verify sandbox vs. production data privacy boundaries.' },
  { day: 4, phase: 'Data Cleaning & Sandbox', moduleKey: 'sandbox_cleaning', task: 'Download messy Client & Lead CSV and identify duplicates.' },
  { day: 5, phase: 'Data Cleaning & Sandbox', moduleKey: 'sandbox_cleaning', task: 'Fix formatting & inconsistent sector labels while preserving blanks.' },
  { day: 6, phase: 'Data Cleaning & Sandbox', moduleKey: 'sandbox_cleaning', task: 'Upload cleaned CSV output and document anomalies found.' },
  { day: 7, phase: 'POS / COS / Follow-Up Analysis', moduleKey: 'pos_cos_analysis', task: 'Segregate POS, COS, Negative & Follow-Up outcomes.' },
  { day: 8, phase: 'POS / COS / Follow-Up Analysis', moduleKey: 'pos_cos_analysis', task: 'Flag remark-to-status mismatches (e.g., POS with zero remarks).' },
  { day: 9, phase: 'POS / COS / Follow-Up Analysis', moduleKey: 'pos_cos_analysis', task: 'Submit brand-wise conversion & follow-up KPI takeaway.' },
  { day: 10, phase: 'BET Call Auditing Lab', moduleKey: 'call_audit_lab', task: 'Audit Sample Call #1 with 1–5 QA rubric scores.' },
  { day: 11, phase: 'BET Call Auditing Lab', moduleKey: 'call_audit_lab', task: 'Audit Sample Call #2 & verify remark accuracy flag.' },
  { day: 12, phase: 'BET Call Auditing Lab', moduleKey: 'call_audit_lab', task: 'Write constructive coaching summary for BET performance.' },
  { day: 13, phase: 'Lead Scraping Validation', moduleKey: 'lead_validator', task: 'Run sample CSV through /da/validate-leads quality checker.' },
  { day: 14, phase: 'Lead Scraping Validation', moduleKey: 'lead_validator', task: 'Fix flagged rows until Data-Quality Score reaches >= 85%.' },
  { day: 15, phase: 'Capstone Executive Report', moduleKey: 'report_builder', task: 'Submit Operational + Review Report to unlock Gold Standard.' },
];

const GOLD_STANDARD_DA_REPORT = {
  title: 'Gold Standard Review Report — Weekly BET & Lead Quality Summary (Sample)',
  executiveSummary: 'Lead hygiene improved from 72% to 94% after deduplicating IndiaMART/Google Maps exports. Digital Footprint cafes delivered high POS volume but low COS conversion because pricing objections lacked WhatsApp follow-up decks.',
  keyFindings: [
    '6 duplicate phone records removed before BET dialer upload.',
    '2 POS calls had zero remarks — flagged for manager coaching.',
    'Renewvate AI Real Estate sector yielded the highest average ticket (₹95,000).',
  ],
  recommendations: [
    'Block CSV uploads missing company_name or valid 10-digit Indian phone numbers.',
    'Require mandatory remark entry before allowing POS or COS disposition.',
  ],
};

function scopeTraineeWhere(user, requestedTraineeId) {
  if (!STAFF_ROLES.includes(user.role)) return { traineeId: user.id };
  if (user.role === 'TRAINER_MANAGER') {
    return {
      trainee: {
        OR: [{ trainerId: user.id }, ...(user.departmentId ? [{ departmentId: user.departmentId }] : [])],
      },
      ...(requestedTraineeId ? { traineeId: String(requestedTraineeId) } : {}),
    };
  }
  return requestedTraineeId ? { traineeId: String(requestedTraineeId) } : {};
}

function parseCsvSimple(text) {
  const lines = String(text || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length === 0) return { headers: [], rows: [] };
  const headers = lines[0].split(',').map((h) => h.trim().toLowerCase());
  const rows = lines.slice(1).map((line) => {
    const vals = line.split(',').map((v) => v.trim());
    const obj = {};
    headers.forEach((h, i) => { obj[h] = vals[i] ?? ''; });
    return obj;
  });
  return { headers, rows };
}

function validateLeadsCsv(csvText) {
  const { headers, rows } = parseCsvSimple(csvText);
  const requiredCols = ['company_name', 'phone', 'location', 'sector'];
  const missingColumns = requiredCols.filter((c) => !headers.includes(c));
  const issues = [];
  const seenPhones = new Map();
  let cleanRows = 0;

  rows.forEach((row, idx) => {
    const rowNum = idx + 2;
    const rowErrors = [];
    const company = row.company_name || '';
    const phoneDigits = String(row.phone || '').replace(/\D/g, '');
    const sector = row.sector || '';

    if (!company) rowErrors.push('Missing company_name');
    if (phoneDigits && phoneDigits.length < 10) rowErrors.push(`Invalid phone (${row.phone})`);
    if (!phoneDigits) rowErrors.push('Blank phone (verify before dialing)');
    if (phoneDigits.length >= 10) {
      const key = phoneDigits.slice(-10);
      if (seenPhones.has(key)) {
        rowErrors.push(`Duplicate phone with row ${seenPhones.get(key)}`);
      } else {
        seenPhones.set(key, rowNum);
      }
    }
    if (!sector) rowErrors.push('Missing sector tag');

    if (rowErrors.length === 0) {
      cleanRows++;
    } else {
      issues.push({ row: rowNum, company: company || '(blank)', errors: rowErrors });
    }
  });

  const colPenalty = missingColumns.length * 15;
  const rowScore = rows.length > 0 ? Math.round((cleanRows / rows.length) * 100) : 0;
  const qualityScore = Math.max(0, Math.min(100, rowScore - colPenalty));

  return {
    passed: missingColumns.length === 0 && qualityScore >= 75,
    qualityScore,
    totalRows: rows.length,
    cleanRows,
    flaggedRows: rows.length - cleanRows,
    missingColumns,
    issues: issues.slice(0, 30),
  };
}

router.use(authenticate);

// Trainee-safe upload endpoint for cleaned CSVs and reports
router.post('/upload', upload.single('file'), (req, res) => {
  if (!req.file) throw new AppError('No file uploaded', 400);
  res.status(201).json({
    success: true,
    data: { filename: req.file.filename, originalName: req.file.originalname, url: `/uploads/${req.file.filename}` },
  });
});

// Overview: 15-day progression + datasets preview
router.get(
  '/overview',
  asyncHandler(async (req, res) => {
    const targetTraineeId = STAFF_ROLES.includes(req.user.role) && req.query.traineeId ? String(req.query.traineeId) : req.user.id;
    const progress = await prisma.daProgress.findMany({ where: { traineeId: targetTraineeId }, orderBy: { dayNumber: 'asc' } });
    const progressMap = new Map(progress.map((p) => [p.dayNumber, p]));
    const journey = DA_JOURNEY_PLAN.map((j) => ({
      ...j,
      status: progressMap.get(j.day)?.status || (j.day <= 3 ? 'in_progress' : 'locked'),
      notes: progressMap.get(j.day)?.notes || '',
      completedAt: progressMap.get(j.day)?.completedAt || null,
    }));

    const datasets = await prisma.daSandboxDataset.findMany({ where: { isPractice: true }, orderBy: { category: 'asc' } });
    res.json({ success: true, data: { journey, datasets } });
  })
);

router.patch(
  '/progress/:dayNumber',
  validate(z.object({ status: z.enum(['locked', 'in_progress', 'submitted', 'reviewed']), notes: z.string().max(1000).optional() })),
  asyncHandler(async (req, res) => {
    const dayNumber = Number(req.params.dayNumber);
    if (!Number.isInteger(dayNumber) || dayNumber < 1 || dayNumber > 15) throw new AppError('dayNumber must be 1–15', 400);
    const meta = DA_JOURNEY_PLAN.find((j) => j.day === dayNumber);
    const row = await prisma.daProgress.upsert({
      where: { traineeId_dayNumber: { traineeId: req.user.id, dayNumber } },
      create: {
        traineeId: req.user.id,
        dayNumber,
        moduleKey: meta.moduleKey,
        status: req.body.status,
        notes: req.body.notes || '',
        completedAt: req.body.status === 'submitted' || req.body.status === 'reviewed' ? new Date() : null,
      },
      update: {
        status: req.body.status,
        ...(req.body.notes !== undefined ? { notes: req.body.notes } : {}),
        completedAt: req.body.status === 'submitted' || req.body.status === 'reviewed' ? new Date() : null,
      },
    });
    res.json({ success: true, data: row });
  })
);

// One-click Download Practice CSV
router.get(
  '/datasets/:id/download',
  asyncHandler(async (req, res) => {
    const ds = await prisma.daSandboxDataset.findUnique({ where: { id: req.params.id } });
    if (!ds || !ds.isPractice) throw new AppError('Dataset not found', 404);
    const safeName = ds.datasetName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '.csv';
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
    res.send(ds.csvContent);
  })
);

// 100-row synthetic POS/COS practice CSV (no answer key column included)
router.get(
  '/practice-csv/pos-cos',
  asyncHandler(async (req, res) => {
    const businesses = [
      'Deccan Textiles', 'Skyline Softworks', 'GreenLeaf Foods', 'Apex Logistics', 'Crest Builders',
      'Nova Pharma', 'Prime Interiors', 'Metro Motors', 'Sunbeam Solar', 'Kaveri Plastics',
    ];
    const callers = ['Caller-A', 'Caller-B', 'Caller-C', 'Caller-D', 'Caller-E'];
    const remarks = [
      'Send your brochure. We may need help next quarter.',
      'We need three callers this month. Please send a quote by Friday.',
      'Busy in a meeting right now, please call back tomorrow afternoon.',
      'Not interested right now, already working with another vendor.',
      'Interested in pricing details; reviewing budget next month.',
      'Confirmed requirement for 2 accounts executives within 15 days.',
      'Asked for company profile on WhatsApp before deciding.',
      'Wants an online demo for 3D project walkthrough this week.',
      'Number switched off, follow up next week.',
      'Needs sales network support for wholesale distribution across Bengaluru.',
    ];
    const statuses = ['New', 'Contacted', 'Follow-up Pending', 'Reviewed', ''];
    const header = 'Lead ID,Business,Caller,Call Date,Remark,Status';
    const rows = [header];
    for (let i = 1; i <= 100; i++) {
      const leadId = `LD-${String(i).padStart(3, '0')}`;
      const biz = `${businesses[(i - 1) % businesses.length]} Unit ${Math.ceil(i / 10)}`;
      const caller = callers[(i - 1) % callers.length];
      const day = String(((i - 1) % 28) + 1).padStart(2, '0');
      const date = `2026-12-${day}`;
      const remark = remarks[(i * 3 + 1) % remarks.length].replace(/"/g, '""');
      const status = statuses[(i - 1) % statuses.length];
      rows.push(`${leadId},"${biz}",${caller},${date},"${remark}",${status}`);
    }
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="pos-cos-100-row-practice.csv"');
    res.send(rows.join('\n'));
  })
);

// Attachment B (Page 12): Talenty Leadwise Call Audit CSV Template (two header rows, A–X columns)
router.get(
  '/templates/talenty-audit-csv',
  asyncHandler(async (req, res) => {
    const row1 = [
      'Auditing Date', 'Called date', 'Auditor Name', 'Employee Name (BDE)', 'Lead Name',
      'Pitch Quality', 'Same Pitch Maintained?', 'Why Lead Not Converted', 'Ratings', 'Justification for Rating',
      'Details Sent?', 'Follow-up Required?',
      'Follow-up 1', 'Follow-up 1',
      'Follow-up 2', 'Follow-up 2',
      'Follow-up 3', 'Follow-up 3',
      'Follow-up Made?', 'DA Remarks', "BDE's Exact Remarks Mentioned?", 'Priority (1-3)',
      'Changes to be Informed to BDE', 'Action to be Taken',
    ].map((c) => `"${c.replace(/"/g, '""')}"`).join(',');

    const row2 = [
      '', '', '', '', '',
      '', '', '', '', '',
      '', '',
      'Date', 'Remark',
      'Date', 'Remark',
      'Date', 'Remark',
      '', '', '', '',
      '', '',
    ].map((c) => `"${c}"`).join(',');

    // One anonymised worked example row (proposal mismatch from PDF page 12)
    const example = [
      '2026-12-31', '2026-12-29', 'Sample Auditor', 'Sample BDE', 'Fictional Lead Ltd',
      'Average', 'No', 'Mismatch between call and logged remark', '2', 'Client asked for proposal on Friday but Workbook says Not interested',
      'No', 'Yes',
      '2027-01-02', 'Send proposal email and confirm scope',
      '', '',
      '', '',
      'Pending', 'Flagged mismatch — verify clip timestamp and update status', 'No', '1',
      'Log exact client request before selecting Not interested', 'Re-open lead and assign Friday follow-up',
    ].map((c) => `"${c.replace(/"/g, '""')}"`).join(',');

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="talenty-leadwise-audit-template.csv"');
    res.send([row1, row2, example].join('\n'));
  })
);

// Attachment A (Page 15): Lead Generation Starter Script (configurable 100-row run, 5 required columns)
router.get(
  '/templates/lead-gen-starter',
  asyncHandler(async (req, res) => {
    const script = `# OnboardPro — Lead Generation Practice Starter (Python / Google Colab)
# Required Output Columns (exact 5 fields):
#   Business Name, Phone number, Category, Address, Address URL
# Validation aliases accepted by OnboardPro CSV Validator:
#   "Phone" -> Phone number, "Map Link" -> Address URL
#
# Rules:
# - Configure City, Region, Area, Category, Search Term, and TARGET_ROWS below.
# - Treat phone numbers as text and preserve leading zeros / country codes.
# - Skip duplicates by normalized phone number.
# - Never fill gaps below 100 rows with copied rows.

import csv
import re
from pathlib import Path

CITY = "Bengaluru"
REGION = "South"
AREA = "Jayanagar"
CATEGORY = "Kirana Stores"
SEARCH_TERM = f"{CATEGORY}, {AREA}, {CITY}"
TARGET_ROWS = 100
OUTPUT_FILE = Path("generated_leads_practice.csv")

REQUIRED_COLUMNS = [
    "Business Name",
    "Phone number",
    "Category",
    "Address",
    "Address URL",
]

def normalize_phone(raw: str) -> str:
    digits = re.sub(r"\\D", "", str(raw or ""))
    return digits[-10:] if len(digits) >= 10 else digits

def save_rows(rows):
    seen = set()
    accepted = []
    skipped = 0
    for r in rows:
        key = normalize_phone(r.get("Phone number", ""))
        if not key or key in seen:
            skipped += 1
            continue
        if not r.get("Business Name") or not r.get("Address") or not r.get("Address URL"):
            skipped += 1
            continue
        seen.add(key)
        accepted.append(r)

    with OUTPUT_FILE.open("w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=REQUIRED_COLUMNS)
        w.writeheader()
        w.writerows(accepted[:TARGET_ROWS])

    print(f"Search query: {SEARCH_TERM}")
    print(f"Accepted: {len(accepted)} | Skipped duplicates/incomplete: {skipped}")
    if len(accepted) < TARGET_ROWS:
        print(f"WARNING: Only {len(accepted)} valid rows (< {TARGET_ROWS}). Do NOT copy rows to fill gaps.")

if __name__ == "__main__":
    # Replace with approved data collection output or synthetic practice rows
    sample_rows = [
        {
            "Business Name": f"Sample {CATEGORY} {i}",
            "Phone number": f"+91 98450{str(i).zfill(5)}",
            "Category": CATEGORY,
            "Address": f"{AREA}, {REGION} {CITY}",
            "Address URL": f"https://maps.google.com/?q={i}",
        }
        for i in range(1, 101)
    ]
    save_rows(sample_rows)
`;
    res.setHeader('Content-Type', 'text/x-python; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="onboardpro_lead_gen_starter.py"');
    res.send(script);
  })
);

// Module 6: Automated Lead Scraping CSV Validator (accepts raw CSV text OR uploaded CSV file)
router.post(
  '/validate-leads',
  upload.single('file'),
  asyncHandler(async (req, res) => {
    let csvText = req.body?.csvText || '';
    if (req.file) {
      csvText = fs.readFileSync(req.file.path, 'utf8');
    }
    if (!String(csvText).trim()) {
      throw new AppError('Provide a CSV file or paste CSV text to validate', 400);
    }
    const result = validateLeadsCsv(csvText);
    res.json({ success: true, data: result });
  })
);

// Submissions (Data Cleaning, POS/COS Analysis, Executive Review Report)
router.get(
  '/submissions',
  asyncHandler(async (req, res) => {
    const items = await prisma.daSubmission.findMany({
      where: { isPractice: true, ...scopeTraineeWhere(req.user, req.query.traineeId) },
      orderBy: { submittedAt: 'desc' },
      include: {
        dataset: { select: { id: true, datasetName: true, category: true } },
        trainee: { select: { id: true, fullName: true, employeeCode: true } },
        reviewedBy: { select: { id: true, fullName: true } },
      },
    });
    const hasReport = items.some((i) => i.submissionType === 'review_report');
    const goldStandardUnlocked = STAFF_ROLES.includes(req.user.role) || hasReport;
    res.json({
      success: true,
      data: {
        submissions: items,
        goldStandardUnlocked,
        goldStandardReport: goldStandardUnlocked ? GOLD_STANDARD_DA_REPORT : null,
      },
    });
  })
);

router.post(
  '/submissions',
  validate(
    z.object({
      datasetId: z.string().nullable().optional(),
      submissionType: z.enum(['data_cleaning', 'pos_cos_analysis', 'review_report', 'lead_validation']),
      title: z.string().min(3).max(200),
      cleanedFileUrl: z.string().max(1000).nullable().optional(),
      reportFileUrl: z.string().max(1000).nullable().optional(),
      executiveSummary: z.string().min(10).max(3000),
      anomaliesFound: z.array(z.string()).default([]),
    })
  ),
  asyncHandler(async (req, res) => {
    const score = Math.min(100, 58 + Math.min(20, req.body.anomaliesFound.length * 5) + (req.body.executiveSummary.length >= 60 ? 15 : 6));
    const aiFeedbackJson = {
      readinessScore: score,
      summary: `Automated DA Report Check: ${score}/100. Documented ${req.body.anomaliesFound.length} anomaly(ies) with a clear executive summary.`,
    };
    const sub = await prisma.daSubmission.create({
      data: { ...req.body, traineeId: req.user.id, aiFeedbackJson, status: 'submitted', isPractice: true },
    });
    if (req.user.trainerId) {
      await createNotification({
        userId: req.user.trainerId,
        type: 'TRAINING',
        title: 'DA Deliverable Submitted',
        message: `${req.user.fullName} submitted "${req.body.title}" (${req.body.submissionType.replace(/_/g, ' ')}).`,
        link: '/da-practice',
        sendEmail: true,
      });
    }
    res.status(201).json({
      success: true,
      data: sub,
      goldStandardReport: req.body.submissionType === 'review_report' ? GOLD_STANDARD_DA_REPORT : null,
    });
  })
);

router.patch(
  '/submissions/:id/review',
  authorize(...STAFF_ROLES),
  validate(z.object({ trainerScore: z.number().min(0).max(100), trainerFeedback: z.string().min(3).max(2000) })),
  asyncHandler(async (req, res) => {
    const existing = await prisma.daSubmission.findUnique({
      where: { id: req.params.id },
      include: { trainee: { select: { id: true, trainerId: true, departmentId: true } } },
    });
    if (!existing) throw new AppError('DA submission not found', 404);
    if (
      req.user.role === 'TRAINER_MANAGER' &&
      existing.trainee?.trainerId !== req.user.id &&
      (!req.user.departmentId || existing.trainee?.departmentId !== req.user.departmentId)
    ) {
      throw new AppError('Insufficient permissions to review this trainee submission', 403);
    }
    const updated = await prisma.daSubmission.update({
      where: { id: existing.id },
      data: {
        trainerScore: req.body.trainerScore,
        trainerFeedback: req.body.trainerFeedback,
        status: 'reviewed',
        reviewedById: req.user.id,
        reviewedAt: new Date(),
      },
    });
    await createNotification({
      userId: existing.traineeId,
      type: 'FEEDBACK',
      title: 'DA Submission Reviewed',
      message: `${req.user.fullName} reviewed "${existing.title}" (Score: ${req.body.trainerScore}/100).`,
      link: '/da-practice',
      sendEmail: true,
    });
    res.json({ success: true, data: updated });
  })
);

// Module 4: BET Call Auditing Logs
router.get(
  '/call-audit-logs',
  asyncHandler(async (req, res) => {
    const items = await prisma.daCallAuditLog.findMany({
      where: { isPractice: true, ...scopeTraineeWhere(req.user, req.query.traineeId) },
      orderBy: { createdAt: 'desc' },
      include: { trainee: { select: { id: true, fullName: true, employeeCode: true } } },
    });
    res.json({ success: true, data: items });
  })
);

router.post(
  '/call-audit-logs',
  validate(
    z.object({
      sampleCallId: z.string().min(1),
      sampleCallTitle: z.string().min(2).max(200),
      rubricScoresJson: z.object({
        greeting: z.number().min(1).max(5),
        clarity: z.number().min(1).max(5),
        brandAccuracy: z.number().min(1).max(5),
        objectionHandling: z.number().min(1).max(5),
        remarkLogging: z.number().min(1).max(5),
      }),
      remarkAccuracyFlag: z.boolean().default(true),
      auditNotes: z.string().min(5).max(2000),
    })
  ),
  asyncHandler(async (req, res) => {
    const log = await prisma.daCallAuditLog.create({
      data: { ...req.body, traineeId: req.user.id, isPractice: true },
    });
    if (req.user.trainerId) {
      await createNotification({
        userId: req.user.trainerId,
        type: 'TRAINING',
        title: 'DA Call Audit Logged',
        message: `${req.user.fullName} audited "${req.body.sampleCallTitle}".`,
        link: '/da-practice',
        sendEmail: true,
      });
    }
    res.status(201).json({ success: true, data: log });
  })
);

module.exports = router;
