const express = require('express');
const { z } = require('zod');
const prisma = require('../config/prisma');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { AppError, asyncHandler } = require('../utils/errors');

const router = express.Router();
const HR_ALLOWED_ROLES = ['SUPER_ADMIN', 'HR'];

const INTERVIEW_STATUSES = [
  'Sourced',
  'Contacted',
  'Scheduled',
  'Confirmed',
  'Delayed',
  'Rescheduled',
  'Cancelled',
  'In Progress – Round 1',
  'Sitting / Admin Round',
  'In Progress – Round 2',
  'Interview Completed – Feedback Pending',
  'Completed',
];

const SELECTION_STATUSES = ['Pending', 'Selected', 'Rejected', 'Hold'];

const HANDOVER_STATUSES = [
  'N/A',
  'Docs Pending',
  'Sent to Pavan (Offer)',
  'Handed to Onboarding',
  'Completed',
];

const CATEGORIES = ['Fresher / Intern', 'Experienced'];
const INTERVIEW_MODES = ['In-Person', 'Online (Zoho Meeting)'];

const HR_SOP_DATA = {
  meta: {
    title: 'HR Recruitment, Interview Coordination, Selection and Onboarding – SOP',
    organization: 'Akshara (Akshara Autotech)',
    documentType: 'Internal Training & Daily Reference Guide',
    targetAudience: 'Newly Joining HR Executives, HR Interns, Recruitment Coordinators',
    documentOwner: 'Human Resources Department / Head of HR',
    officialCareersEmail: 'careers@aksharaenterprises.info (Zoho Mail)',
    onlineMeetingPlatform: 'Zoho Mail & Zoho Meeting (15-min automated reminders with Meeting ID & password)',
    standardOfficeTimings: '9:30 AM – 7:00 PM (Applicable for new joiners)',
    versionStatus: 'Version 1.0 – Effective upon HR Manager Sign-off',
    policyNote:
      'Any company-specific policies, approval thresholds, salary structures, turnaround time (TAT) deadlines, or exact tool credentials not explicitly specified in this guide are marked as “To be confirmed with the HR Manager.”',
  },
  rolesAndResponsibilities: [
    {
      role: 'HR Executive / HR Intern',
      responsibilities:
        'Sources candidates and coordinates with colleges; rolls out Google Forms; maintains the candidate database, resumes, JDs, and ATS; conducts initial screening calls (differentiating experienced vs interns/freshers); schedules interviews; sends official invitation emails; conducts reminder calls; welcomes and escorts candidates upstairs; coordinates all interview rounds; collects feedback; updates tracking sheets; communicates outcomes; and completes handovers to Payroll and Onboarding.',
    },
    {
      role: 'Head of HR / HR Manager',
      responsibilities:
        'Provides access to Job Descriptions (JDs), basic interview questions, and the official careers email account; approves exceptions, final hiring decisions, and specific communication guidelines (To be confirmed with the HR Manager).',
    },
    {
      role: 'Interview Panel Members',
      responsibilities:
        "Conducts First-Round, Administrative/Sitting, and Second-Round interviews using the company's standard interview questions; evaluates candidate suitability; and provides timely feedback (Selected, Rejected, or Pending) to HR.",
    },
    {
      role: 'Payroll & Offer Letter Team (POC: Pavan)',
      responsibilities:
        'Receives verified details of selected candidates from HR; rolls out the official offer letter; handles payroll record creation; and assists new joiners with Day-1 biometric registration.',
    },
    {
      role: 'Admin & Onboarding Coordinator',
      responsibilities:
        'Receives the post-offer handover package from HR; manages Day-1 joining formalities, onboarding module mapping, and workspace/system setup (Specific checklist: To be confirmed with the HR Manager).',
    },
    {
      role: 'Internal Support Contacts',
      responsibilities:
        'Jeevan / Suhas: Provide past HR call recordings for reference on college and candidate communication. Vishnu: Guides new HR executives on updating the ATS with the latest tracking files.',
    },
  ],
  stages: [
    {
      step: 1,
      title: 'Candidate Sourcing and College Coordination',
      shortFlow: 'Call colleges/sources → Roll out Google Form → Collect & verify data → Update Database / ATS',
      objective: 'Identify, collect, and organize accurate candidate profiles from colleges, institutions, and other sourcing channels.',
      responsible: 'HR Executive / HR Intern',
      communication: 'Phone calls & emails to college placement cells; sharing Google Form links.',
      records: 'Google Form responses sheet, centralized Resume/JD repository, Candidate Database, and ATS.',
      outcome: 'A verified, organized pool of potential candidates ready for initial screening.',
      actions: [
        'Ensure all active Job Descriptions (JDs) and existing resume folders are stored in one designated central location (Exact folder path: To be confirmed with the HR Manager).',
        'Contact placement officers, colleges, institutions, or approved sourcing channels to identify potential candidates.',
        'Create and roll out a Google Form to collect standardized candidate information: Full Name, Contact Number, Email ID, College/Institution, Qualification, Experience Level, and Resume upload.',
        'Review incoming responses and verify that all contact details and resumes are complete and accurate.',
        'Enter verified candidate data into the centralized database and Applicant Tracking System (ATS). (Coordinate with Vishnu for the latest ATS file format and update procedure.)',
      ],
      confirmationNote: 'Exact central folder path for JDs and resumes: To be confirmed with the HR Manager.',
    },
    {
      step: 2,
      title: 'Initial Candidate Communication',
      shortFlow: 'Phone call → Differentiate Fresher/Intern vs. Experienced → Check interest & availability',
      objective: 'Call sourced candidates to introduce Akshara, gauge interest, classify profile category, and confirm availability.',
      responsible: 'HR Executive / HR Intern',
      communication: 'Initial phone screening call (Script 1).',
      records: 'Candidate Tracking Sheet / ATS call log and availability notes.',
      outcome: 'Confirmed list of interested candidates along with their preferred interview availability.',
      actions: [
        "Review the candidate's profile to identify whether they are an Experienced / Full-Time Candidate or an Intern / Fresher, and adjust your questions accordingly.",
        'Call the candidate using a polite, professional tone. (Tip: Review past HR call recordings available via Jeevan or Suhas for practical guidance.)',
        'Introduce yourself and clearly explain that you are calling from Akshara regarding the open position.',
        'Verify key background details, role interest, and willingness to attend an in-person interview at the office.',
        "Record the candidate's response, interest level, and preferred date/time availability in the tracking sheet.",
      ],
      confirmationNote: null,
    },
    {
      step: 3,
      title: 'Interview Scheduling and Confirmation',
      shortFlow: 'Match panel & candidate availability → Send official invite email → Log in tracker',
      objective: 'Align candidate and interviewer schedules and formally confirm the interview via official email.',
      responsible: 'HR Executive / HR Intern (coordinating with Interview Panel Members)',
      communication: 'Availability confirmation call (Script 2) and Official Interview Invitation Email (Format 1).',
      records: 'Sent invitation emails, Interview Schedule, and Candidate Tracking Sheet / ATS.',
      outcome: 'Both the candidate and the interview panel have a confirmed, documented interview slot.',
      actions: [
        'Check the availability of the concerned interview panel members for the requested date and time.',
        "Match panel availability with the candidate's confirmed availability to finalize the slot.",
        'Log in to the official careers email account in Zoho Mail (careers@aksharaenterprises.info — Credentials: To be confirmed with the HR Manager). For online interviews, schedule the session using Zoho Meeting so both the candidate and panel receive automated reminders with the meeting ID and password.',
        'Send an official Interview Invitation Email containing date, time, office address/floor (or Zoho Meeting link), reporting instructions, point of contact, and required documents (Document list: To be confirmed with the HR Manager).',
        'Record the finalized date, time, and assigned round in the Interview Schedule and Candidate Tracking Sheet.',
      ],
      onlineSchedulingNote:
        'Online Interview Scheduling (Zoho Mail & Zoho Meeting): Official online interviews are scheduled through careers@aksharaenterprises.info in Zoho Mail. Automated Zoho Meeting reminders are sent 15 minutes prior to the session with the meeting link, Meeting ID, and password.',
      confirmationNote: 'Zoho Mail credentials for careers@aksharaenterprises.info & required document list: To be confirmed with the HR Manager.',
    },
    {
      step: 4,
      title: 'Interview Reminder and Follow-up',
      shortFlow: 'Reminder call before interview → Confirm attendance & punctuality → Alert team if rescheduled',
      objective: 'Minimize no-shows and delays by reminding candidates before their scheduled interview.',
      responsible: 'HR Executive / HR Intern',
      communication: 'Reminder phone call (Script 3) and optional Reminder Email (Format 2).',
      records: 'Updated Interview Schedule and Candidate Tracking Sheet.',
      outcome: 'Accurate headcount of confirmed candidates arriving on time; panelists protected from wasted slots.',
      actions: [
        'Make a follow-up/reminder call before the scheduled interview (Exact lead time: To be confirmed with the HR Manager).',
        'Verify whether the candidate is attending as scheduled and will arrive on time.',
        "Update the candidate's status in the tracking sheet (e.g., Confirmed, Delayed, Rescheduled, or Cancelled).",
        'If a candidate cancels or requests a reschedule, immediately notify the concerned interview panel members.',
      ],
      confirmationNote: 'Exact reminder call lead time: To be confirmed with the HR Manager.',
    },
    {
      step: 5,
      title: 'Candidate Reception and Interview Coordination',
      shortFlow: 'Welcome candidate → Verify name/appointment → Escort upstairs → Inform panelists',
      objective: 'Provide a warm, professional welcome to arriving candidates and ensure smooth office logistics.',
      responsible: 'HR Executive / HR Intern',
      communication: 'In-person greeting and verification (Script 4) and internal arrival alert to panelists.',
      records: 'Candidate arrival time / attendance log (Format: To be confirmed with the HR Manager).',
      outcome: 'Candidate is escorted upstairs and comfortably seated; panel is notified without delay.',
      actions: [
        'Greet the candidate politely when they arrive at the office reception/entrance.',
        'Verify their full name, the position they applied for, and their scheduled appointment.',
        'Escort or guide the candidate upstairs to the appropriate floor, waiting area, or interview room.',
        'Immediately inform the concerned interviewer/panel member that the candidate has arrived.',
        'Coordinate any waiting time professionally—if there is a delay, politely keep the candidate informed.',
      ],
      confirmationNote: 'Attendance log format: To be confirmed with the HR Manager.',
    },
    {
      step: 6,
      title: 'First-Round Interview Coordination',
      shortFlow: 'Direct to Round 1 → Coordinate with interviewer → Collect Round 1 status',
      objective: 'Ensure the first-round interview begins smoothly and its outcome is promptly recorded.',
      responsible: 'HR Executive / HR Intern & First-Round Interviewer',
      communication: 'Handover introduction to the interviewer; internal status check-in.',
      records: 'First-round interview status and interviewer feedback notes in tracker/ATS.',
      outcome: 'First-round interview is completed and the next step (exit or next round) is clearly decided.',
      actions: [
        'Once the interviewer is ready, direct or escort the candidate to the first-round interview location.',
        "Ensure the interviewer has the candidate's resume and standard interview questions (provided by Head of HR).",
        'Update the tracking sheet status to In Progress – Round 1.',
        'After the round concludes, collect the outcome update (Cleared, Rejected, or Hold) from the interviewer.',
      ],
      confirmationNote: null,
    },
    {
      step: 7,
      title: 'Administrative / Sitting Interview Coordination',
      shortFlow: 'Coordinate sitting/admin round (if applicable) → Bridge candidate & panel',
      objective: 'Coordinate the administrative or sitting interview round (where applicable) between candidate and panel.',
      responsible: 'HR Executive / HR Intern & Administrative/Sitting Interviewer',
      communication: 'Clear guidance to the candidate and coordination update to the interviewer.',
      records: 'Updated round status in the Candidate Tracking Sheet.',
      outcome: 'Administrative/sitting interview is smoothly executed and documented.',
      actions: [
        'Check whether an administrative or sitting interview applies to the role (Applicable roles: To be confirmed with the HR Manager).',
        'Briefly inform the candidate about the sitting/administrative round and guide them to the appropriate person.',
        'Maintain clear communication between the candidate and the interview panel until the round concludes.',
      ],
      confirmationNote: 'Applicable roles for sitting/admin round: To be confirmed with the HR Manager.',
    },
    {
      step: 8,
      title: 'Second-Round Interview Coordination',
      shortFlow: 'If cleared → Inform candidate → Coordinate Round 2 panel → Complete round',
      objective: 'Transition qualified candidates seamlessly into the second-round interview.',
      responsible: 'HR Executive / HR Intern & Second-Round Interview Panel',
      communication: 'Candidate update for Round 2; handover notification to the Round 2 panel.',
      records: 'Round 2 interview status and panelist details in the Candidate Tracking Sheet.',
      outcome: 'Qualified candidate completes the second-round interview smoothly.',
      actions: [
        'If the candidate clears the previous round, politely inform them they are proceeding to the second round.',
        'Notify the second-round interviewer or panel that the candidate is ready.',
        'Guide the candidate to the second-round location, update status to In Progress – Round 2, and ensure smooth completion.',
      ],
      confirmationNote: null,
    },
    {
      step: 9,
      title: 'Candidate Exit and Post-Interview Communication',
      shortFlow: 'Inform process is complete → Thank candidate → Explain HR follow-up → Guide exit',
      objective: "Conclude the candidate's office visit courteously and set clear expectations for next steps.",
      responsible: 'HR Executive / HR Intern',
      communication: 'Courteous wrap-up conversation (do not make verbal promises of selection prior to official feedback).',
      records: 'Exit status updated in tracking sheet (Interview Completed – Feedback Pending).',
      outcome: 'Candidate leaves with a positive impression and knows HR will follow up with the outcome.',
      actions: [
        'Once all scheduled rounds are completed, politely inform the candidate that the interview process for the day is over.',
        'Thank the candidate genuinely for attending and for their time.',
        'Explain that the HR team will communicate the outcome after receiving feedback from the interview panel.',
        'Guide the candidate appropriately toward the exit before they leave the premises.',
      ],
      confirmationNote: null,
    },
    {
      step: 10,
      title: 'Interview Feedback and Selection Status',
      shortFlow: 'Follow up with panel → Selected / Rejected / Pending → Update ATS & tracker → Inform candidate',
      objective: 'Gather accurate final feedback from all panelists, maintain clean records, and communicate results.',
      responsible: 'HR Executive / HR Intern & Interview Panel Members',
      communication: 'Internal follow-up with panelists; professional outcome call/email to candidate (Script 5).',
      records: 'Final interview feedback, updated Candidate Tracking Sheet, and updated ATS.',
      outcome: 'Every interviewed candidate has a recorded final decision and receives timely, professional communication.',
      actions: [
        'Follow up with interviewers and panel members to obtain definitive feedback for every interviewed candidate.',
        'Confirm the official status: Selected, Rejected, or Pending.',
        'Immediately update the Candidate Tracking Sheet and ATS with the final feedback and selection status.',
        'Communicate the result professionally per company instructions (Outcome SLA & policy: To be confirmed with the HR Manager).',
      ],
      confirmationNote: 'Outcome SLA & rejection communication policy: To be confirmed with the HR Manager.',
    },
    {
      step: 11,
      title: 'Selected Candidate – Payroll Coordination',
      shortFlow: 'Collect/verify documents → Send details to Pavan (Payroll) → Offer letter rollout',
      objective: 'Verify selected candidate details and hand them over to Payroll (Pavan) for offer letter rollout.',
      responsible: 'HR Executive / HR Intern & Payroll Team (Point of Contact: Pavan)',
      communication: 'Internal handover email/message to Pavan with candidate details and selection confirmation.',
      records: 'Verified candidate documents, Offer Letter status log, Payroll handover confirmation, Tracking Sheet.',
      outcome: "Offer letter is rolled out and the candidate's details are safely logged with Payroll.",
      actions: [
        'For every candidate marked Selected, collect and verify all required personal details and documentation (Mandatory document list: To be confirmed with the HR Manager).',
        'Forward the complete, verified details to Pavan (Payroll/Admin team) to roll out the official Offer Letter and initiate payroll record creation.',
        'Follow up with Pavan to confirm receipt and track the status until the offer letter is rolled out.',
        'Update the Handover Status in the Candidate Tracking Sheet once offer rollout is confirmed.',
      ],
      confirmationNote: 'Mandatory document list for offer rollout: To be confirmed with the HR Manager.',
    },
    {
      step: 12,
      title: 'Administrative and Onboarding Handover',
      shortFlow: 'Hand over to Onboarding Coordinator → Map modules → Day-1 Biometrics & 9:30 AM–7:00 PM briefing',
      objective: 'Ensure a seamless transition from recruitment to Day-1 onboarding for every new joiner.',
      responsible: 'HR Executive / HR Intern, Administration, and Onboarding Coordinator',
      communication: 'Handover communication to Onboarding Coordinator; pre-joining / Day-1 briefing to the new joiner.',
      records: 'Final Onboarding Handover confirmation; Candidate Tracking Sheet updated to Completed.',
      outcome: 'New joiner is mapped into onboarding modules, completes biometrics on Day 1, and starts smoothly.',
      actions: [
        'After the offer letter is rolled out, compile the necessary administrative and onboarding information for the selected candidate.',
        "Hand over the candidate's details and relevant documentation to the respective Admin and Onboarding Coordinator so they can map onboarding modules and prepare joining formalities.",
        'Ensure the new joiner receives essential Day-1 instructions: Office Timings 9:30 AM to 7:00 PM, and Biometrics Registration via Pavan on Day 1 (Pavan contact number: To be confirmed with the HR Manager).',
        'Confirm receipt with the Onboarding Coordinator and mark final Handover Status as Completed.',
      ],
      confirmationNote: "Pavan's contact number & Day-1 coordinator checklist: To be confirmed with the HR Manager.",
    },
  ],
  phoneScripts: [
    {
      id: 'script-1',
      title: 'Script 1: Initial Candidate Contact (Freshers/Interns vs. Experienced)',
      stage: 'Stage 2',
      body: `“Hello, am I speaking with [Candidate Name]? Hi [Candidate Name], my name is [Your Name], calling from the HR team at Akshara. We received your details [via our Google Form / college placement cell] regarding the [Role Name] opportunity. Is this a good time to speak for 2 minutes?”

If Intern / Fresher:
“Could you briefly tell me about your academic background, current availability, and whether you are interested in attending an interview for this opportunity?”

If Experienced / Full-Time:
“Could you briefly share your current role, total experience, and whether you are actively looking for a full-time opportunity with us?”

“Thank you! Are you available to attend an in-person interview at our office? Could you share a convenient date and time?”

Best regards, [Your Name] | HR Team – Akshara | careers@aksharaenterprises.info`,
    },
    {
      id: 'script-2',
      title: 'Script 2: Interview Availability Confirmation',
      stage: 'Stage 3',
      body: `“Hello [Candidate Name], this is [Your Name] from Akshara HR. Thank you for your interest in the [Role Name] position. We have scheduled your interview on [Date] at [Time] at our office located at [Office Address/Floor]. Does this date and time work for you?”

“Great! I will send you an official interview invitation email shortly with all reporting details from our careers email ID. Please check your inbox and confirm receipt.”`,
    },
    {
      id: 'script-3',
      title: 'Script 3: Interview Reminder Call',
      stage: 'Stage 4',
      body: `“Hello [Candidate Name], this is [Your Name] from Akshara HR. This is a quick reminder that your interview for [Role Name] is scheduled for [Date] at [Time]. Will you be able to attend and arrive on time?”

If Yes:
“Wonderful, we look forward to meeting you. When you arrive, please let reception know you are here to meet [Your Name] from HR.”

If Reschedule/Cancel:
“Thank you for letting us know. I will inform the interview panel and update our schedule accordingly.”`,
    },
    {
      id: 'script-4',
      title: 'Script 4: Candidate Arrival and Reception',
      stage: 'Stage 5',
      body: `“Welcome to Akshara, [Candidate Name]! My name is [Your Name] from HR. May I quickly verify your full name and the role you are interviewing for? Thank you. Please follow me—I will guide you upstairs to the interview area. I am informing the panel that you have arrived. Please have a seat here; the interview will begin shortly.”`,
    },
    {
      id: 'script-5',
      title: 'Script 5: Interview Outcome Follow-up',
      stage: 'Stage 10',
      body: `Selected:
“Hello [Candidate Name], this is [Your Name] from Akshara HR. We are pleased to inform you that the panel shared positive feedback and you have been selected for the [Role Name] position! We will now collect a few details and coordinate with our Payroll team to roll out your offer letter. Congratulations!”

Rejected (per HR Manager instructions):
“Hello [Candidate Name], thank you for attending the interviews for [Role Name]. After reviewing the panel's feedback, we will not be moving forward at this time. We appreciate your time and wish you the best in your career.”

Pending:
“Hello [Candidate Name], thank you for attending the interview. We are still awaiting final feedback from the panel and will update you as soon as a decision is finalized.”`,
    },
  ],
  emailFormats: [
    {
      id: 'email-1',
      title: 'Format 1: Official Interview Invitation Email',
      stage: 'Stage 3',
      subject: 'Interview Invitation – [Role Name] at Akshara | [Date] at [Time]',
      body: `Dear [Candidate Name],

Thank you for your interest in the [Role Name] position at Akshara. Following our conversation, we are pleased to invite you for an in-person interview.

Date: [Date]
Time: [Time]
Venue: [Office Address/Floor] (To be confirmed with HR Manager)
Rounds: [First-Round / Admin / Second-Round]
Reporting Contact: [Your Name], HR Team ([Contact Number])

Reporting Instructions: Please arrive 10 minutes early, carry an updated copy of your resume and any required documents (To be confirmed with HR Manager), and inform reception upon arrival to connect with HR. Please reply to confirm your attendance.

Best regards,
[Your Name]
HR Team – Akshara | careers@aksharaenterprises.info`,
    },
    {
      id: 'email-2',
      title: 'Format 2: Interview Reminder Email',
      stage: 'Stage 4',
      subject: 'Reminder: Upcoming Interview for [Role Name] – [Date] at [Time]',
      body: `Dear [Candidate Name],

This is a friendly reminder regarding your scheduled interview for the [Role Name] position at Akshara on [Date] at [Time] at [Office Address/Floor].

Please arrive on time and bring a copy of your resume. Ask for [Your Name] (HR Team) at reception. We look forward to meeting you.

Best regards,
[Your Name]
HR Team – Akshara`,
    },
  ],
  checklistGroups: [
    {
      key: 'A',
      title: 'A. Sourcing & Scheduling',
      items: [
        { id: 'A1', label: 'Active JD and resume saved in the designated central folder.' },
        { id: 'A2', label: 'Candidate details collected via Google Form and verified for accuracy.' },
        { id: 'A3', label: 'Candidate logged in the central Candidate Database / ATS (coordinate with Vishnu if needed).' },
        { id: 'A4', label: 'Initial screening call completed (tailored for Fresher/Intern vs. Experienced).' },
        { id: 'A5', label: 'Candidate availability and interview panel availability matched.' },
        { id: 'A6', label: 'Official interview invitation email sent from the careers email account.' },
        { id: 'A7', label: 'Reminder call completed prior to the interview; panel alerted if rescheduled or cancelled.' },
      ],
    },
    {
      key: 'B',
      title: 'B. Interview Day Coordination',
      items: [
        { id: 'B1', label: 'Candidate welcomed politely and name/appointment verified at reception.' },
        { id: 'B2', label: 'Candidate escorted upstairs to the designated waiting or interview area.' },
        { id: 'B3', label: 'Concerned interviewer/panelist notified of candidate arrival immediately.' },
        { id: 'B4', label: 'First-round interview coordinated and status updated in tracker.' },
        { id: 'B5', label: 'Administrative/sitting interview coordinated (if applicable).' },
        { id: 'B6', label: 'Second-round interview coordinated for cleared candidates.' },
        { id: 'B7', label: 'Candidate thanked, informed HR will follow up, and guided to exit after final round.' },
      ],
    },
    {
      key: 'C',
      title: 'C. Selection, Payroll & Onboarding Handover',
      items: [
        { id: 'C1', label: 'Final feedback collected from all panelists (Selected / Rejected / Pending).' },
        { id: 'C2', label: 'Candidate Tracking Sheet and ATS updated with final status.' },
        { id: 'C3', label: 'Candidate professionally notified of the interview outcome.' },
        { id: 'C4', label: '(If Selected) Required documents collected and verified.' },
        { id: 'C5', label: '(If Selected) Candidate details handed over to Pavan (Payroll) for offer letter rollout.' },
        { id: 'C6', label: '(If Selected) Post-offer handover completed with the Admin & Onboarding Coordinator.' },
        { id: 'C7', label: '(If Selected) New joiner briefed on Day-1 instructions (9:30 AM – 7:00 PM timings and biometrics via Pavan).' },
      ],
    },
  ],
  openConfirmationItems: [
    'Zoho Mail credentials for careers@aksharaenterprises.info',
    'Designated central folder path for JDs and resumes',
    'Mandatory candidate document list (for interview & offer rollout)',
    'Exact reminder call lead time prior to interviews',
    'Candidate arrival / attendance log format',
    'Applicable roles for Administrative / Sitting interview round',
    'Outcome communication SLA & rejection communication policy',
    "Pavan's direct contact number for Day-1 biometrics",
    'Specific Admin & Onboarding Coordinator Day-1 checklist',
  ],
};

function sanitizeCsvCell(val) {
  const str = String(val ?? '');
  const trimmed = str.replace(/\r?\n/g, ' ');
  const neutralized = /^[=+\-@\t\r]/.test(trimmed) ? `'${trimmed}` : trimmed;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

router.use(authenticate, authorize(...HR_ALLOWED_ROLES));

// GET /api/v1/hr-recruitment/sop
router.get(
  '/sop',
  asyncHandler(async (req, res) => {
    res.json({
      success: true,
      data: {
        ...HR_SOP_DATA,
        options: {
          categories: CATEGORIES,
          interviewModes: INTERVIEW_MODES,
          interviewStatuses: INTERVIEW_STATUSES,
          selectionStatuses: SELECTION_STATUSES,
          handoverStatuses: HANDOVER_STATUSES,
        },
      },
    });
  })
);

// GET /api/v1/hr-recruitment/candidates
router.get(
  '/candidates',
  asyncHandler(async (req, res) => {
    const search = String(req.query.search || '').trim();
    const category = String(req.query.category || '').trim();
    const selectionStatus = String(req.query.selectionStatus || '').trim();
    const interviewStatus = String(req.query.interviewStatus || '').trim();
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 25));
    const skip = (page - 1) * limit;

    const where = {};
    if (search) {
      where.OR = [
        { candidateName: { contains: search, mode: 'insensitive' } },
        { contactNo: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
        { collegeOrSource: { contains: search, mode: 'insensitive' } },
        { roleApplied: { contains: search, mode: 'insensitive' } },
      ];
    }
    if (category) where.category = category;
    if (selectionStatus) where.selectionStatus = selectionStatus;
    if (interviewStatus) where.interviewStatus = interviewStatus;

    const [items, total, summaryTotal, summaryScheduled, summaryPending, summarySelected, summaryHandedOver] =
      await Promise.all([
        prisma.recruitmentCandidate.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          skip,
          take: limit,
        }),
        prisma.recruitmentCandidate.count({ where }),
        prisma.recruitmentCandidate.count(),
        prisma.recruitmentCandidate.count({
          where: {
            interviewStatus: {
              in: [
                'Scheduled',
                'Confirmed',
                'In Progress – Round 1',
                'Sitting / Admin Round',
                'In Progress – Round 2',
              ],
            },
          },
        }),
        prisma.recruitmentCandidate.count({ where: { selectionStatus: 'Pending' } }),
        prisma.recruitmentCandidate.count({ where: { selectionStatus: 'Selected' } }),
        prisma.recruitmentCandidate.count({
          where: {
            handoverStatus: { in: ['Sent to Pavan (Offer)', 'Handed to Onboarding', 'Completed'] },
          },
        }),
      ]);

    const safeItems = items.map(({ meetingPassword, ...rest }) => ({
      ...rest,
      hasMeetingPassword: Boolean(meetingPassword),
    }));

    res.json({
      success: true,
      data: {
        items: safeItems,
        pagination: {
          page,
          limit,
          total,
          pages: Math.max(1, Math.ceil(total / limit)),
        },
        summary: {
          total: summaryTotal,
          scheduled: summaryScheduled,
          pending: summaryPending,
          selected: summarySelected,
          handedOver: summaryHandedOver,
        },
      },
    });
  })
);

const createCandidateSchema = z.object({
  candidateName: z.string().trim().min(2).max(160),
  contactNo: z.string().trim().min(6).max(40),
  email: z.string().trim().email().optional().or(z.literal('')),
  collegeOrSource: z.string().trim().max(160).optional().or(z.literal('')),
  category: z.enum(['Fresher / Intern', 'Experienced']).default('Fresher / Intern'),
  roleApplied: z.string().trim().max(160).optional().or(z.literal('')),
  interviewMode: z.enum(['In-Person', 'Online (Zoho Meeting)']).default('In-Person'),
  interviewDate: z.string().optional().nullable().or(z.literal('')),
  interviewTime: z.string().trim().max(80).optional().or(z.literal('')),
  meetingLink: z.string().trim().max(500).optional().or(z.literal('')),
  meetingId: z.string().trim().max(80).optional().or(z.literal('')),
  meetingPassword: z.string().trim().max(120).optional().or(z.literal('')),
  round: z.string().trim().max(80).default('Screening'),
  interviewStatus: z.string().trim().max(100).default('Sourced'),
  feedback: z.string().trim().max(2000).optional().or(z.literal('')),
  selectionStatus: z.enum(['Pending', 'Selected', 'Rejected', 'Hold']).default('Pending'),
  handoverStatus: z.string().trim().max(100).default('N/A'),
  notes: z.string().trim().max(3000).optional().or(z.literal('')),
  checklistJson: z.record(z.boolean()).optional(),
});

const updateCandidateSchema = createCandidateSchema.partial();

// POST /api/v1/hr-recruitment/candidates
router.post(
  '/candidates',
  validate(createCandidateSchema),
  asyncHandler(async (req, res) => {
    const body = req.body;
    const parsedDate =
      body.interviewDate && String(body.interviewDate).trim()
        ? new Date(body.interviewDate)
        : null;
    if (parsedDate && Number.isNaN(parsedDate.getTime())) {
      throw new AppError('Invalid interview date', 400);
    }

    const created = await prisma.recruitmentCandidate.create({
      data: {
        candidateName: body.candidateName,
        contactNo: body.contactNo,
        email: body.email || null,
        collegeOrSource: body.collegeOrSource || null,
        category: body.category,
        roleApplied: body.roleApplied || null,
        interviewMode: body.interviewMode || 'In-Person',
        interviewDate: parsedDate,
        interviewTime: body.interviewTime || null,
        meetingLink: body.meetingLink || null,
        meetingId: body.meetingId || null,
        meetingPassword: body.meetingPassword || null,
        round: body.round || 'Screening',
        interviewStatus: body.interviewStatus || 'Sourced',
        feedback: body.feedback || null,
        selectionStatus: body.selectionStatus || 'Pending',
        handoverStatus: body.handoverStatus || 'N/A',
        notes: body.notes || null,
        checklistJson: body.checklistJson || {},
        createdById: req.user.id,
      },
    });

    res.status(201).json({ success: true, data: created });
  })
);

// GET /api/v1/hr-recruitment/candidates/:id
router.get(
  '/candidates/:id',
  asyncHandler(async (req, res) => {
    const candidate = await prisma.recruitmentCandidate.findUnique({
      where: { id: req.params.id },
    });
    if (!candidate) throw new AppError('Candidate not found', 404);
    res.json({ success: true, data: candidate });
  })
);

// PATCH /api/v1/hr-recruitment/candidates/:id
router.patch(
  '/candidates/:id',
  validate(updateCandidateSchema),
  asyncHandler(async (req, res) => {
    const existing = await prisma.recruitmentCandidate.findUnique({
      where: { id: req.params.id },
    });
    if (!existing) throw new AppError('Candidate not found', 404);

    const body = req.body;
    const data = {};
    if (body.candidateName !== undefined) data.candidateName = body.candidateName;
    if (body.contactNo !== undefined) data.contactNo = body.contactNo;
    if (body.email !== undefined) data.email = body.email || null;
    if (body.collegeOrSource !== undefined) data.collegeOrSource = body.collegeOrSource || null;
    if (body.category !== undefined) data.category = body.category;
    if (body.roleApplied !== undefined) data.roleApplied = body.roleApplied || null;
    if (body.interviewMode !== undefined) data.interviewMode = body.interviewMode;
    if (body.interviewTime !== undefined) data.interviewTime = body.interviewTime || null;
    if (body.meetingLink !== undefined) data.meetingLink = body.meetingLink || null;
    if (body.meetingId !== undefined) data.meetingId = body.meetingId || null;
    if (body.meetingPassword !== undefined) data.meetingPassword = body.meetingPassword || null;
    if (body.round !== undefined) data.round = body.round;
    if (body.interviewStatus !== undefined) data.interviewStatus = body.interviewStatus;
    if (body.feedback !== undefined) data.feedback = body.feedback || null;
    if (body.selectionStatus !== undefined) data.selectionStatus = body.selectionStatus;
    if (body.handoverStatus !== undefined) data.handoverStatus = body.handoverStatus;
    if (body.notes !== undefined) data.notes = body.notes || null;
    if (body.checklistJson !== undefined) data.checklistJson = body.checklistJson;
    if (body.interviewDate !== undefined) {
      if (!body.interviewDate || !String(body.interviewDate).trim()) {
        data.interviewDate = null;
      } else {
        const parsedDate = new Date(body.interviewDate);
        if (Number.isNaN(parsedDate.getTime())) {
          throw new AppError('Invalid interview date', 400);
        }
        data.interviewDate = parsedDate;
      }
    }

    const updated = await prisma.recruitmentCandidate.update({
      where: { id: existing.id },
      data,
    });

    res.json({ success: true, data: updated });
  })
);

// DELETE /api/v1/hr-recruitment/candidates/:id
router.delete(
  '/candidates/:id',
  asyncHandler(async (req, res) => {
    const existing = await prisma.recruitmentCandidate.findUnique({
      where: { id: req.params.id },
    });
    if (!existing) throw new AppError('Candidate not found', 404);
    await prisma.recruitmentCandidate.delete({ where: { id: existing.id } });
    res.json({ success: true, message: 'Candidate removed' });
  })
);

// GET /api/v1/hr-recruitment/candidates/export/csv
router.get(
  '/candidates/export/csv',
  asyncHandler(async (req, res) => {
    const candidates = await prisma.recruitmentCandidate.findMany({
      orderBy: { createdAt: 'desc' },
    });
    const headers = [
      'Candidate Name',
      'Contact No.',
      'Email',
      'College / Source',
      'Category',
      'Role Applied',
      'Interview Mode',
      'Interview Date',
      'Interview Time',
      'Meeting ID',
      'Round',
      'Interview Status',
      'Feedback',
      'Selection Status',
      'Handover Status',
      'Notes',
    ];
    const rows = candidates.map((c) => [
      c.candidateName,
      c.contactNo,
      c.email || '',
      c.collegeOrSource || '',
      c.category,
      c.roleApplied || '',
      c.interviewMode || 'In-Person',
      c.interviewDate ? new Date(c.interviewDate).toISOString().slice(0, 10) : '',
      c.interviewTime || '',
      c.meetingId || '',
      c.round,
      c.interviewStatus,
      c.feedback || '',
      c.selectionStatus,
      c.handoverStatus,
      c.notes || '',
    ]);
    const csv = [
      headers.map(sanitizeCsvCell).join(','),
      ...rows.map((r) => r.map(sanitizeCsvCell).join(',')),
    ].join('\n');

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="hr-candidate-tracker.csv"');
    res.send(csv);
  })
);

module.exports = router;
