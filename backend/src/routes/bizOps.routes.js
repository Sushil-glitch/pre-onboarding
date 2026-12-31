const express = require('express');
const { z } = require('zod');
const prisma = require('../config/prisma');
const { authenticate } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { AppError, asyncHandler } = require('../utils/errors');

const router = express.Router();
const STAFF_ROLES = ['SUPER_ADMIN', 'HR', 'TRAINER_MANAGER'];

const TASK_DEPARTMENTS = [
  'Operations',
  'HR',
  'Admin',
  'BD',
  'Client Handling',
  'Procurement',
  'Quotation',
  'IT',
  'Creative',
];

const TASK_STATUSES = ['Not Started', 'In Progress', 'Pending', 'Completed', 'On Hold'];

const BIZ_OPS_HANDBOOK = {
  meta: {
    title: 'Akshara Enterprises Business Operations SOP Handbook',
    organization: 'Akshara Enterprises',
    documentType: 'Official Internal Training & Process Manual',
    version: 'Version 1.0',
    preparedBy: 'Operations Documentation Team',
    reviewedBy: 'Akshara Enterprises Management',
    effectiveDate: '4th Jan 2027',
    targetAudience: 'All Newly Joining & Existing Employees, Managers, and Coordinators',
    reviewCycle: 'Annual / Upon Process Update (To be confirmed with Akshara Enterprises Management)',
    governanceNote:
      'Wherever Akshara Enterprises exact thresholds, reporting timings, software tools, or approval authorities require official confirmation, they are marked as "To be confirmed with Akshara Enterprises Management".',
  },
  sections: [
    {
      num: 1,
      title: 'Business Operations Overview',
      summary: 'Coordinated execution across HR, Admin, Marketing, BD, Procurement, IT, Creative, and Operations.',
      bullets: [
        'Start of Day: Review daily priorities, check official emails/messages, and confirm pending items from the previous day.',
        'Task Allocation: Tasks are allocated by Reporting Managers based on departmental goals and deadlines.',
        'Cross-Department Coordination: Sales shares client requirements with Ops/Procurement; HR coordinates onboarding with Admin & IT.',
        'End of Day: Update task trackers/workbooks and submit EOD reports to the designated Reporting Manager.',
        'Escalation Sequence: (1) Direct clarification with colleague/team → (2) Reporting Manager → (3) Akshara Enterprises Management.',
        'Workplace Accountability: Punctual attendance, respectful communication, full ownership of tasks, and strict confidentiality.',
      ],
      confirmationNote: 'Exact office timings, dress code & escalation matrix: To be confirmed with Akshara Enterprises Management.',
    },
    {
      num: 2,
      title: 'Human Resources (HR) Operations',
      summary: 'End-to-end employee lifecycle from sourcing and hiring to onboarding, records, and exit formalities.',
      bullets: [
        'Candidate Sourcing & Recruitment Coordination: Colleges, portals, referrals, verified contact details, central resume storage.',
        'Candidate Communication & Scheduling: Screen Fresher/Intern vs. Experienced candidates; match panel availability.',
        'Interview Coordination & Follow-ups: Invitations, reminders, reception, Round 1, Sitting/Admin, Round 2, and final feedback.',
        'Employee Joining Formalities: Collect verified documents and coordinate with Payroll/Admin for offer letter rollout.',
        'Employee Onboarding & Induction: Brief new joiners on rules, timings, system access, biometrics, and training modules.',
        'Attendance, Leave, Records & Exit: Track daily attendance/leave, maintain personnel files, and manage smooth exit handovers.',
      ],
      confirmationNote: 'Leave policy & attendance portal: To be confirmed with Akshara Enterprises Management.',
    },
    {
      num: 3,
      title: 'Administration and Office Management',
      summary: 'Maintain a clean, safe, well-equipped, and organized workspace for staff and visitors.',
      bullets: [
        'Daily Office Administration: Open/close premises on schedule, verify cleanliness, utilities, and meeting room readiness.',
        'Maintenance & Facility Coordination: Repairs, housekeeping, electrical/AC servicing, and upkeep with approved vendors.',
        'Office Supplies & Resources: Track stationery, pantry, printer consumables, and replenish before stock runs out.',
        'Employee Support & General Admin: Seating, visitor logs, courier dispatch/receipt, and general admin requests.',
        'Documentation: File bills, vendor receipts, office registers, and compliance documents systematically.',
      ],
      confirmationNote: null,
    },
    {
      num: 4,
      title: 'Marketing and Business Development Operations',
      summary: 'Identify opportunities, generate qualified leads, build relationships, and convert enquiries.',
      bullets: [
        'Market & Competitor Research: Target industries, potential customers, and opportunities via approved directories/platforms.',
        'Lead Generation & Database: Compile Company Name, Contact, Phone, Email, Industry, Location — zero duplicates.',
        'Initial Client Outreach & Calling: Introduce Akshara Enterprises professionally and gauge interest.',
        'Follow-up Calls & Emails: Send company profiles/details and schedule discovery calls or meetings.',
        'Lead Status Tracking & CRM: Update New, Contacted, Interested, Proposal Sent, Follow-up, Converted, Closed/Lost.',
        'Proposals, Quotations & Records: Coordinate internally with Ops/Tech teams and maintain complete client history.',
      ],
      confirmationNote: null,
    },
    {
      num: 5,
      title: 'Client Handling and Communication',
      summary: 'Professional, timely, and courteous communication protecting Akshara Enterprises reputation.',
      bullets: [
        'Receiving Enquiries: Acknowledge promptly (Response SLA: To be confirmed with Akshara Enterprises Management).',
        'Understanding Requirements: Listen actively, ask clarifying questions, and document exact scope before committing.',
        'Product & Service Info: Share only accurate, approved product, service, and pricing information.',
        'Telephone & Email Standards: Polite greeting, clear subject lines, concise bullets, official signatures.',
        'Complaints & Escalations: Stay calm, record the issue, investigate internally, propose a solution, escalate if unresolved.',
        'Confidentiality: Never share confidential client info externally or with unauthorized internal staff.',
      ],
      confirmationNote: 'Client response SLA: To be confirmed with Akshara Enterprises Management.',
    },
    {
      num: 6,
      title: 'Procurement and Purchase Operations',
      summary: 'Source required materials, goods, and services cost-effectively, transparently, and on time.',
      bullets: [
        '1. Requirement & Purchase Request (PR): Specify item, quantity, quality, and required date.',
        '2. Vendor Sourcing: Contact vendors for pricing, availability, delivery timelines, and payment terms.',
        '3. Vendor Comparison: Collect multiple quotes and compare price, quality, and terms.',
        '4. Internal Approval: Submit comparison sheet & PR to authorized personnel for approval.',
        '5. Purchase Order (PO): Issue approved PO to selected vendor and confirm receipt.',
        '6. Delivery Follow-up & Verification: Track dispatch; inspect delivered items against PO; flag discrepancies.',
        '7. Invoice & Record Update: Match tax invoices with PO/delivery note, submit to Accounts, update records.',
      ],
      confirmationNote: 'Minimum quote count & approval limits: To be confirmed with Akshara Enterprises Management.',
    },
    {
      num: 7,
      title: 'Quotation and Business Document Preparation',
      summary: 'Ensure all external quotations, proposals, invoices, and letters are accurate and approved before dispatch.',
      bullets: [
        'Understand Requirements: Review specifications, quantities, delivery location, and timelines.',
        'Gather Product/Service Details: Exact descriptions, unit rates, and applicable vendor costs.',
        'Costing & Taxes: Calculate subtotals, GST/taxes, freight, and additional charges accurately.',
        'Use Approved Format: Official Akshara Enterprises template.',
        'Verify Accuracy & Obtain Approval: Double-check dates, validity, math, payment terms, and get sign-off.',
        'Dispatch, Follow-up & Archive: Send officially, track Draft / Sent / Under Review / Approved / Rejected / Revised, archive PDF.',
      ],
      confirmationNote: 'Official template location: To be confirmed with Akshara Enterprises Management.',
    },
    {
      num: 8,
      title: 'Business Facilitation and Coordination',
      summary: 'Smooth movement of information and deliverables across clients, vendors, and internal teams.',
      bullets: [
        'Clarify objectives, deliverables, owners, and deadlines for every multi-party activity.',
        'Coordinate meetings: confirm availability, send invites, prepare agendas, share brief Minutes of Meeting (MoM).',
        'Conduct proactive follow-ups on pending approvals, deliveries, and inter-departmental dependencies.',
        'Track completed vs. pending items clearly and escalate delays or gaps immediately to Reporting Manager.',
      ],
      confirmationNote: null,
    },
    {
      num: 9,
      title: 'IT and Technical Operations',
      summary: 'Workplace technology hygiene, file structure, security, backups, and support procedures.',
      bullets: [
        'System & Account Usage: Use company-assigned computers, emails, and software strictly for authorized business use.',
        'File & Folder Organization: Store files inside structured department folders rather than local desktops.',
        'Hardware & Network Support: Coordinate printer, scanner, Wi-Fi, and hardware issues with IT Support.',
        'Data Security: Never share passwords, lock your screen when stepping away, avoid suspicious links, keep software updated.',
        'Backup & Issue Reporting: Perform regular backups to approved storage; report faults with screenshots/error details.',
      ],
      confirmationNote: 'Approved tools, cloud drives & IT contact details: To be confirmed with Akshara Enterprises Management.',
    },
    {
      num: 10,
      title: 'Content Creation and Creative Operations',
      summary: 'Standardized preparation, design, video editing, approval, and archiving of creative assets.',
      bullets: [
        'Content Preparation: Define objective/audience, gather verified facts, proofread, obtain Manager approval before publishing.',
        'Posters & Flyers: Use official logo, colors, verified spelling/contact/URLs, print/digital resolution; archive final files.',
        'Video Creation: Define objective, script/storyboard, edit cleanly with readable captions/branding, review A/V quality.',
        'Content Management: Organize dated folders; maintain tracker with Draft / Review / Approved / Published status.',
      ],
      confirmationNote: null,
    },
    {
      num: 11,
      title: 'Workbook and Excel Data Management',
      summary: 'Operational workbooks are the single source of truth — zero duplicates, standardized columns, daily submission.',
      bullets: [
        'Use all 11 standard columns: Date, Task/Activity, Department, Description, Assigned By, Responsible Person, Status, Follow-up Required, Pending Items, Remarks, Submission Date.',
        'Keep headings/formats unchanged; update statuses accurately (Not Started, In Progress, Pending, Completed, On Hold).',
        'Naming convention: Dept_ActivityTracker_YYYY-MM-DD (also used when exporting CSV from this dashboard).',
        'Verify accuracy, dates, spelling, and links before submitting to your Reporting Authority.',
      ],
      confirmationNote: 'Exact submission time & reporting authority: To be confirmed with Akshara Enterprises Management.',
    },
    {
      num: 12,
      title: 'Daily Reporting and Task Management',
      summary: 'Every employee must submit an End-of-Day (EOD) Daily Work Report to their Reporting Manager.',
      bullets: [
        'Required fields: Employee Name, Date, Tasks Assigned, Tasks Completed, Follow-up Activities, Pending Tasks, Challenges / Blockers, Next-Day Action Plan, Reporting Manager.',
        'Use the "Daily EOD Reports" tab inside this dashboard to submit and archive reports directly.',
      ],
      confirmationNote: 'Exact EOD submission deadline & mode: To be confirmed with Akshara Enterprises Management.',
    },
    {
      num: 13,
      title: 'General Company Rules and Employee Procedures',
      summary: 'Core standards expected from every Akshara Enterprises employee.',
      bullets: [
        'Punctuality & Attendance (Guideline): Arrive on time, mark attendance accurately, inform Manager prior to delay.',
        'Leave Requests (Guideline): Submit in advance via approved email/system and hand over urgent tasks.',
        'Professional Communication (Mandatory): Polite, factual, respectful language with colleagues, clients, and vendors.',
        'Meeting Etiquette (Mandatory): Join on time, come prepared, keep devices silent, take notes, follow up action items.',
        'Data Confidentiality (Mandatory): Do not disclose client lists, pricing, employee records, or internal SOPs externally.',
        'Company Resources & Deadlines (Mandatory): Use resources responsibly; flag risks early before deadlines slip.',
      ],
      confirmationNote: 'Exact timings, leave quotas & notice period: To be confirmed with Akshara Enterprises Management.',
    },
  ],
  templates: [
    {
      id: 'tpl-client-call',
      type: 'Call Script',
      section: '5.1',
      title: 'Sample Client Outreach Call Script',
      subject: null,
      body: `"Hello, am I speaking with [Client Name]? This is [Your Name] calling from Akshara Enterprises. We specialize in [Product/Service], and I am reaching out to understand if you currently have any requirements in this area. Is this a convenient time for a brief 2-minute conversation?
[Listen & note requirements]
Thank you for sharing those details. I will send you an official email with our information and follow up as discussed. Have a great day ahead!"`,
    },
    {
      id: 'tpl-client-email',
      type: 'Email',
      section: '5.2',
      title: 'Client Enquiry Response Email',
      subject: 'Response to Your Enquiry – Akshara Enterprises',
      body: `Dear [Client Name],

Thank you for reaching out to Akshara Enterprises regarding [Product/Service].
We have reviewed your enquiry and would be happy to assist you. To share the most accurate proposal/quotation, could you please confirm [any missing details/quantities/timelines]?

We look forward to hearing from you.

Best regards,
[Your Name] | Akshara Enterprises`,
    },
    {
      id: 'tpl-vendor-enquiry',
      type: 'Email',
      section: '14.1',
      title: 'Vendor Enquiry Email',
      subject: 'Enquiry for [Product/Service] – Akshara Enterprises',
      body: `Dear [Client Name],

We at Akshara Enterprises are looking to procure [Product/Service] with the following specifications: [Quantity/Specs].
Kindly share your best quotation including unit pricing, applicable taxes, delivery timeline, and payment terms by [Date].

Regards,
[Your Name] | Akshara Enterprises`,
    },
    {
      id: 'tpl-quotation',
      type: 'Email',
      section: '14.2',
      title: 'Quotation Submission Email',
      subject: 'Quotation for [Product/Service] – Akshara Enterprises [Ref No.]',
      body: `Dear [Client Name],

Please find attached our quotation for [Product/Service] as per your requirements. This quotation is valid until [Date].
Kindly review and let us know if you need any clarifications.

Regards,
[Your Name] | Akshara Enterprises`,
    },
    {
      id: 'tpl-meeting',
      type: 'Email',
      section: '14.3',
      title: 'Meeting Scheduling Email',
      subject: 'Meeting Request: [Topic] – [Date] at [Time]',
      body: `Dear [Client Name],

I would like to schedule a meeting regarding [Topic] on [Date] at [Time] via [Location / Online Link].
Agenda: [1. Point A  2. Point B]. Please confirm your availability.

Regards,
[Your Name] | Akshara Enterprises`,
    },
    {
      id: 'tpl-leave',
      type: 'Email',
      section: '14.4',
      title: 'Leave Request Email',
      subject: 'Leave Request – [Your Name] – [Date]',
      body: `Dear [Manager Name],

I would like to request leave on/from [Date] due to [brief reason]. Urgent tasks have been handed over to [Colleague Name].
Kindly approve my request.

Regards,
[Your Name]`,
    },
    {
      id: 'tpl-escalation',
      type: 'Email',
      section: '14.5',
      title: 'Internal Escalation Email',
      subject: 'Escalation Required: [Topic] – Action Needed',
      body: `Dear [Manager Name],

I am escalating [brief description of issue/blocker] impacting [Client/Project/Deadline].
Actions taken so far: [Steps]. Current status: [Status].
Requested support/decision: [Specific ask].

Regards,
[Your Name]`,
    },
  ],
  rolesAndResponsibilities: [
    { role: 'Management', responsibility: 'Sets strategic goals, approves major purchases/policies, reviews performance, and resolves critical escalations.' },
    { role: 'HR Personnel', responsibility: 'Manages recruitment, interviews, onboarding, attendance, personnel records, and employee coordination.' },
    { role: 'Administration', responsibility: 'Oversees facilities, office supplies, maintenance, visitor management, and general administrative support.' },
    { role: 'Marketing', responsibility: 'Handles market research, campaigns, promotional content, brand consistency, and lead generation.' },
    { role: 'Business Development', responsibility: 'Conducts prospect outreach, client meetings, requirement gathering, quotation follow-ups, and conversions.' },
    { role: 'Operations', responsibility: 'Executes core business deliverables, coordinates cross-functional tasks, and tracks operational progress.' },
    { role: 'Procurement', responsibility: 'Manages vendor sourcing, quote comparisons, PO coordination, delivery verification, and invoice handovers.' },
    { role: 'IT Support', responsibility: 'Maintains hardware, networks, official accounts, data backups, access permissions, and troubleshooting.' },
    { role: 'Creative / Content', responsibility: 'Produces approved posters, flyers, videos, captions, and maintains organized creative asset folders.' },
    { role: 'Employees & Reporting Managers', responsibility: 'Execute daily tasks accurately, maintain workbooks, submit daily reports, and ensure accountability.' },
  ],
  workflows: [
    {
      id: '16.1',
      title: 'Daily Business Operations Workflow',
      steps: ['Start of Day', 'Check Emails/Tasks', 'Prioritize Activities', 'Execute & Coordinate', 'Update Workbooks', 'Submit EOD Report', 'Next-Day Plan'],
    },
    {
      id: '16.2',
      title: 'Client Enquiry to Quotation Workflow',
      steps: ['Receive Enquiry', 'Log Lead', 'Understand Requirements', 'Internal Costing/Approval', 'Prepare Official Quotation', 'Send to Client', 'Follow Up', 'Accepted → Ops | Revised → Update | Declined → Close'],
    },
    {
      id: '16.3',
      title: 'Procurement & Vendor Coordination Workflow',
      steps: ['Identify Need', 'Purchase Request', 'Source Vendors', 'Compare Quotes', 'Management Approval', 'Issue PO', 'Follow Up Delivery', 'Verify Goods/Services', 'Match Invoice & Submit'],
    },
    {
      id: '16.4',
      title: 'Recruitment & Employee Onboarding Workflow',
      steps: ['Sourcing', 'Initial Screening Call', 'Schedule Interview', 'Reminder', 'Conduct Rounds', 'Collect Feedback', 'Selected → Offer & Day-1 | Rejected → Notify'],
    },
    {
      id: '16.5',
      title: 'Content Creation & Approval Workflow',
      steps: ['Define Objective/Brief', 'Gather Brand Assets', 'Draft Content/Design/Video', 'Internal Proofread/QC', 'Manager Approval', 'Approved → Publish & Archive | Revisions → Resubmit'],
    },
    {
      id: '16.6',
      title: 'Daily Workbook Updating & Reporting Workflow',
      steps: ['Review Assigned Tasks', 'Record Completed/Ongoing Work', 'Update Statuses & Pending Items', 'Verify Accuracy', 'Save Standard Naming', 'Submit Workbook & EOD Report'],
    },
    {
      id: '16.7',
      title: 'Task Assignment to Completion Workflow',
      steps: ['Manager Assigns Task', 'Employee Confirms Scope & Deadline', 'Execute Task', 'Blocker? → Escalate Immediately', 'Review Quality', 'Mark Completed in Tracker', 'Notify Manager'],
    },
  ],
  checklistGroups: [
    {
      key: 'daily',
      title: 'Daily Checklist',
      items: [
        { id: 'D1', label: 'Review assigned tasks & priorities at start of day' },
        { id: 'D2', label: 'Respond to official emails, client/vendor calls, and follow-ups' },
        { id: 'D3', label: 'Complete assigned deliverables & flag blockers early' },
        { id: 'D4', label: 'Update operational workbooks accurately (no duplicates)' },
        { id: 'D5', label: 'Save files in designated folders & submit EOD Daily Work Report' },
      ],
    },
    {
      key: 'weekly',
      title: 'Weekly Checklist',
      items: [
        { id: 'W1', label: 'Review pending/overdue tasks and follow up with stakeholders' },
        { id: 'W2', label: 'Audit weekly lead, quotation, HR, or procurement trackers for accuracy' },
        { id: 'W3', label: 'Back up important working files & clean up desktop/inbox' },
        { id: 'W4', label: "Align next week's priorities with Reporting Manager" },
      ],
    },
    {
      key: 'monthly',
      title: 'Monthly Checklist',
      items: [
        { id: 'M1', label: 'Verify completeness of monthly operational records, invoices, and logs' },
        { id: 'M2', label: 'Reconcile pending approvals, client accounts, or vendor follow-ups' },
        { id: 'M3', label: 'Review SOP compliance and note any process improvement suggestions for Management' },
      ],
    },
  ],
  pendingClarifications: [
    'Official office working hours, lunch breaks, dress code, and weekly off schedule.',
    'Leave policy quotas, attendance tracking tool, and notice period requirements.',
    'Approved software platforms (email, cloud storage, CRM, accounting/ERP, chat tools).',
    'Financial approval limits, minimum vendor quote count, and authorized signatories for Procurement and Quotations.',
    'Exact daily workbook and EOD report submission deadlines and designated Reporting Authority names.',
    'Official Akshara Enterprises logo, letterhead, quotation template, and brand color guidelines.',
  ],
};

function scopeOwnerWhere(user) {
  if (user.role === 'SUPER_ADMIN' || user.role === 'HR') return {};
  if (user.role === 'TRAINER_MANAGER') {
    return {
      owner: {
        OR: [{ trainerId: user.id }, ...(user.departmentId ? [{ departmentId: user.departmentId }] : []), { id: user.id }],
      },
    };
  }
  return { ownerId: user.id };
}

function canModifyRecord(user, record) {
  if (user.role === 'SUPER_ADMIN' || user.role === 'HR') return true;
  if (record.ownerId === user.id) return true;
  if (user.role === 'TRAINER_MANAGER') {
    if (record.owner?.trainerId === user.id) return true;
    if (user.departmentId && record.owner?.departmentId === user.departmentId) return true;
  }
  return false;
}

function sanitizeCsvCell(val) {
  const str = String(val ?? '').replace(/\r?\n/g, ' ');
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

router.use(authenticate);

// GET /api/v1/biz-ops/handbook
router.get(
  '/handbook',
  asyncHandler(async (req, res) => {
    res.json({
      success: true,
      data: {
        ...BIZ_OPS_HANDBOOK,
        options: {
          departments: TASK_DEPARTMENTS,
          statuses: TASK_STATUSES,
        },
      },
    });
  })
);

// GET /api/v1/biz-ops/tasks
router.get(
  '/tasks',
  asyncHandler(async (req, res) => {
    const search = String(req.query.search || '').trim();
    const department = String(req.query.department || '').trim();
    const status = String(req.query.status || '').trim();
    const followUp = String(req.query.followUp || '').trim();
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 25));
    const skip = (page - 1) * limit;

    const baseScope = scopeOwnerWhere(req.user);
    const where = { ...baseScope };
    if (search) {
      where.AND = [
        ...(where.AND || []),
        {
          OR: [
            { taskActivity: { contains: search, mode: 'insensitive' } },
            { description: { contains: search, mode: 'insensitive' } },
            { responsiblePerson: { contains: search, mode: 'insensitive' } },
            { assignedBy: { contains: search, mode: 'insensitive' } },
            { remarks: { contains: search, mode: 'insensitive' } },
          ],
        },
      ];
    }
    if (department) where.department = department;
    if (status) where.status = status;
    if (followUp === 'true') where.followUpRequired = true;

    const [items, total, sumTotal, sumCompleted, sumInProgress, sumPending, sumOnHold, sumFollowUp] =
      await Promise.all([
        prisma.bizOpsTask.findMany({
          where,
          orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
          skip,
          take: limit,
        }),
        prisma.bizOpsTask.count({ where }),
        prisma.bizOpsTask.count({ where: baseScope }),
        prisma.bizOpsTask.count({ where: { ...baseScope, status: 'Completed' } }),
        prisma.bizOpsTask.count({ where: { ...baseScope, status: 'In Progress' } }),
        prisma.bizOpsTask.count({ where: { ...baseScope, status: 'Pending' } }),
        prisma.bizOpsTask.count({ where: { ...baseScope, status: 'On Hold' } }),
        prisma.bizOpsTask.count({ where: { ...baseScope, followUpRequired: true } }),
      ]);

    res.json({
      success: true,
      data: {
        items,
        pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) },
        summary: {
          total: sumTotal,
          completed: sumCompleted,
          inProgress: sumInProgress,
          pending: sumPending,
          onHold: sumOnHold,
          followUpDue: sumFollowUp,
        },
      },
    });
  })
);

const taskSchema = z.object({
  date: z.string().optional().nullable().or(z.literal('')),
  taskActivity: z.string().trim().min(2).max(200),
  department: z.string().trim().min(2).max(80).default('Operations'),
  description: z.string().trim().min(2).max(2000),
  assignedBy: z.string().trim().max(120).optional().or(z.literal('')),
  responsiblePerson: z.string().trim().min(2).max(120),
  status: z.enum(['Not Started', 'In Progress', 'Pending', 'Completed', 'On Hold']).default('Not Started'),
  followUpRequired: z.boolean().default(false),
  followUpNote: z.string().trim().max(500).optional().or(z.literal('')),
  pendingItems: z.string().trim().max(1000).optional().or(z.literal('')),
  remarks: z.string().trim().max(1500).optional().or(z.literal('')),
  submissionDate: z.string().optional().nullable().or(z.literal('')),
});

router.post(
  '/tasks',
  validate(taskSchema),
  asyncHandler(async (req, res) => {
    const b = req.body;
    const taskDate = b.date && String(b.date).trim() ? new Date(b.date) : new Date();
    const subDate = b.submissionDate && String(b.submissionDate).trim() ? new Date(b.submissionDate) : null;
    if (Number.isNaN(taskDate.getTime()) || (subDate && Number.isNaN(subDate.getTime()))) {
      throw new AppError('Invalid date format', 400);
    }

    const created = await prisma.bizOpsTask.create({
      data: {
        date: taskDate,
        taskActivity: b.taskActivity,
        department: b.department,
        description: b.description,
        assignedBy: b.assignedBy || null,
        responsiblePerson: b.responsiblePerson,
        status: b.status,
        followUpRequired: Boolean(b.followUpRequired),
        followUpNote: b.followUpNote || null,
        pendingItems: b.pendingItems || null,
        remarks: b.remarks || null,
        submissionDate: subDate,
        ownerId: req.user.id,
      },
    });
    res.status(201).json({ success: true, data: created });
  })
);

router.patch(
  '/tasks/:id',
  validate(taskSchema.partial()),
  asyncHandler(async (req, res) => {
    const existing = await prisma.bizOpsTask.findUnique({
      where: { id: req.params.id },
      include: { owner: { select: { id: true, trainerId: true, departmentId: true } } },
    });
    if (!existing) throw new AppError('Task not found', 404);
    if (!canModifyRecord(req.user, existing)) {
      throw new AppError('Insufficient permissions to modify this task', 403);
    }

    const b = req.body;
    const data = {};
    if (b.taskActivity !== undefined) data.taskActivity = b.taskActivity;
    if (b.department !== undefined) data.department = b.department;
    if (b.description !== undefined) data.description = b.description;
    if (b.assignedBy !== undefined) data.assignedBy = b.assignedBy || null;
    if (b.responsiblePerson !== undefined) data.responsiblePerson = b.responsiblePerson;
    if (b.status !== undefined) data.status = b.status;
    if (b.followUpRequired !== undefined) data.followUpRequired = Boolean(b.followUpRequired);
    if (b.followUpNote !== undefined) data.followUpNote = b.followUpNote || null;
    if (b.pendingItems !== undefined) data.pendingItems = b.pendingItems || null;
    if (b.remarks !== undefined) data.remarks = b.remarks || null;
    if (b.date !== undefined && String(b.date || '').trim()) {
      const d = new Date(b.date);
      if (Number.isNaN(d.getTime())) throw new AppError('Invalid date', 400);
      data.date = d;
    }
    if (b.submissionDate !== undefined) {
      if (!String(b.submissionDate || '').trim()) {
        data.submissionDate = null;
      } else {
        const d = new Date(b.submissionDate);
        if (Number.isNaN(d.getTime())) throw new AppError('Invalid submission date', 400);
        data.submissionDate = d;
      }
    }

    const updated = await prisma.bizOpsTask.update({ where: { id: existing.id }, data });
    res.json({ success: true, data: updated });
  })
);

router.delete(
  '/tasks/:id',
  asyncHandler(async (req, res) => {
    const existing = await prisma.bizOpsTask.findUnique({
      where: { id: req.params.id },
      include: { owner: { select: { id: true, trainerId: true, departmentId: true } } },
    });
    if (!existing) throw new AppError('Task not found', 404);
    if (!canModifyRecord(req.user, existing)) {
      throw new AppError('Insufficient permissions to delete this task', 403);
    }
    await prisma.bizOpsTask.delete({ where: { id: existing.id } });
    res.json({ success: true, message: 'Task removed' });
  })
);

// GET /api/v1/biz-ops/tasks/export/csv
router.get(
  '/tasks/export/csv',
  asyncHandler(async (req, res) => {
    const tasks = await prisma.bizOpsTask.findMany({
      where: scopeOwnerWhere(req.user),
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
    });
    const headers = [
      'Date',
      'Task/Activity',
      'Department',
      'Description',
      'Assigned By',
      'Responsible Person',
      'Status',
      'Follow-up Required',
      'Pending Items',
      'Remarks',
      'Submission Date',
    ];
    const rows = tasks.map((t) => [
      t.date ? new Date(t.date).toISOString().slice(0, 10) : '',
      t.taskActivity,
      t.department,
      t.description,
      t.assignedBy || '',
      t.responsiblePerson,
      t.status,
      t.followUpRequired ? `Yes${t.followUpNote ? ` - ${t.followUpNote}` : ''}` : 'No',
      t.pendingItems || '',
      t.remarks || '',
      t.submissionDate ? new Date(t.submissionDate).toISOString().slice(0, 10) : '',
    ]);
    const today = new Date().toISOString().slice(0, 10);
    const csv = [
      headers.map(sanitizeCsvCell).join(','),
      ...rows.map((r) => r.map(sanitizeCsvCell).join(',')),
    ].join('\n');

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="Dept_ActivityTracker_${today}.csv"`);
    res.send(csv);
  })
);

// GET /api/v1/biz-ops/reports
router.get(
  '/reports',
  asyncHandler(async (req, res) => {
    const items = await prisma.bizOpsDailyReport.findMany({
      where: scopeOwnerWhere(req.user),
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
      take: 60,
    });
    res.json({ success: true, data: items });
  })
);

const reportSchema = z.object({
  employeeName: z.string().trim().min(2).max(120),
  date: z.string().optional().nullable().or(z.literal('')),
  tasksAssigned: z.string().trim().min(2).max(3000),
  tasksCompleted: z.string().trim().min(2).max(3000),
  followUpActivities: z.string().trim().max(2000).optional().or(z.literal('')),
  pendingTasks: z.string().trim().max(2000).optional().or(z.literal('')),
  challengesBlockers: z.string().trim().max(2000).optional().or(z.literal('')),
  nextDayActionPlan: z.string().trim().max(2000).optional().or(z.literal('')),
  reportingManager: z.string().trim().max(120).optional().or(z.literal('')),
  checklistJson: z.record(z.boolean()).optional(),
});

router.post(
  '/reports',
  validate(reportSchema),
  asyncHandler(async (req, res) => {
    const b = req.body;
    const reportDate = b.date && String(b.date).trim() ? new Date(b.date) : new Date();
    if (Number.isNaN(reportDate.getTime())) throw new AppError('Invalid report date', 400);

    const created = await prisma.bizOpsDailyReport.create({
      data: {
        employeeName: b.employeeName,
        date: reportDate,
        tasksAssigned: b.tasksAssigned,
        tasksCompleted: b.tasksCompleted,
        followUpActivities: b.followUpActivities || null,
        pendingTasks: b.pendingTasks || null,
        challengesBlockers: b.challengesBlockers || null,
        nextDayActionPlan: b.nextDayActionPlan || null,
        reportingManager: b.reportingManager || null,
        checklistJson: b.checklistJson || {},
        ownerId: req.user.id,
      },
    });
    res.status(201).json({ success: true, data: created });
  })
);

router.delete(
  '/reports/:id',
  asyncHandler(async (req, res) => {
    const existing = await prisma.bizOpsDailyReport.findUnique({
      where: { id: req.params.id },
      include: { owner: { select: { id: true, trainerId: true, departmentId: true } } },
    });
    if (!existing) throw new AppError('Report not found', 404);
    if (!canModifyRecord(req.user, existing)) {
      throw new AppError('Insufficient permissions to delete this report', 403);
    }
    await prisma.bizOpsDailyReport.delete({ where: { id: existing.id } });
    res.json({ success: true, message: 'Report deleted' });
  })
);

module.exports = router;
