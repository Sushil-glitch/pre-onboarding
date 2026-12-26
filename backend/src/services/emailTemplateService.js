const env = require('../config/env');

function escapeHtml(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatDate(dateVal, timezone = env.app.timezone) {
  if (!dateVal) return null;
  const d = dateVal instanceof Date ? dateVal : new Date(dateVal);
  if (Number.isNaN(d.getTime())) return null;
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: timezone,
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).formatToParts(d);
    const day = parts.find((p) => p.type === 'day')?.value;
    const month = parts.find((p) => p.type === 'month')?.value;
    const year = parts.find((p) => p.type === 'year')?.value;
    return `${day}-${month}-${year}`;
  } catch {
    return d.toISOString().slice(0, 10).split('-').reverse().join('-');
  }
}

function cleanVal(v) {
  if (v === undefined || v === null) return null;
  const s = String(v).trim();
  if (!s || s === 'null' || s === 'undefined') return null;
  return s;
}

const BADGE_COLORS = {
  PASSED: { bg: '#ECFDF5', text: '#047857', border: '#A7F3D0' },
  APPROVED: { bg: '#ECFDF5', text: '#047857', border: '#A7F3D0' },
  COMPLETED: { bg: '#ECFDF5', text: '#047857', border: '#A7F3D0' },
  NOT_PASSED: { bg: '#FFFBEB', text: '#B45309', border: '#FDE68A' },
  CHANGES_REQUESTED: { bg: '#FFFBEB', text: '#B45309', border: '#FDE68A' },
  FAILED: { bg: '#FEF2F2', text: '#B91C1C', border: '#FECACA' },
  UNDER_REVIEW: { bg: '#EFF6FF', text: '#1D4ED8', border: '#BFDBFE' },
  INFO: { bg: '#F0FDFA', text: '#0F766E', border: '#99F6E4' },
};

function renderBadge(label, variant = 'INFO') {
  const c = BADGE_COLORS[variant] || BADGE_COLORS.INFO;
  return `<span style="display:inline-block;padding:5px 12px;border-radius:999px;font-size:11px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;background:${c.bg};color:${c.text};border:1px solid ${c.border};">${escapeHtml(label)}</span>`;
}

function renderDetailRows(rows) {
  const valid = rows.filter(([, value]) => cleanVal(value) !== null);
  if (valid.length === 0) return '';
  const body = valid
    .map(
      ([label, value], idx) => `
      <tr>
        <td style="padding:10px 14px;font-size:13px;color:#475569;border-top:${idx === 0 ? '0' : '1px solid #E2E8F0'};width:42%;vertical-align:top;">${escapeHtml(label)}</td>
        <td style="padding:10px 14px;font-size:13px;color:#0F172A;font-weight:600;border-top:${idx === 0 ? '0' : '1px solid #E2E8F0'};vertical-align:top;">${escapeHtml(value)}</td>
      </tr>`
    )
    .join('');
  return `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:18px 0;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;border-collapse:separate;">
      ${body}
    </table>`;
}

function renderButton(label, url) {
  const safeUrl = cleanVal(url);
  if (!label || !safeUrl) return '';
  return `
    <table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0 18px 0;">
      <tr>
        <td style="border-radius:8px;background:#0F172A;">
          <a href="${escapeHtml(safeUrl)}" style="display:inline-block;padding:12px 24px;font-size:14px;font-weight:600;color:#FFFFFF;text-decoration:none;border-radius:8px;">
            ${escapeHtml(label)}
          </a>
        </td>
      </tr>
    </table>`;
}

function wrapLayout({ companyName, supportEmail, heading, badgeLabel, badgeVariant, bodyHtml, ctaLabel, ctaUrl, signOff }) {
  const year = new Date().getFullYear();
  const safeCompany = escapeHtml(companyName || env.app.companyName);
  const safeSupport = escapeHtml(supportEmail || env.app.supportEmail);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <title>${escapeHtml(heading)}</title>
</head>
<body style="margin:0;padding:0;background-color:#F8FAFC;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0F172A;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#F8FAFC;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background-color:#FFFFFF;border:1px solid #E2E8F0;border-radius:12px;overflow:hidden;">
          <tr>
            <td style="height:4px;background-color:#0D9488;font-size:0;line-height:0;">&nbsp;</td>
          </tr>
          <tr>
            <td style="padding:24px 32px 16px 32px;border-bottom:1px solid #F1F5F9;">
              <p style="margin:0;font-size:18px;font-weight:700;letter-spacing:-0.02em;color:#0F172A;">${safeCompany}</p>
              <p style="margin:2px 0 0 0;font-size:12px;color:#64748B;">Employee Pre-Onboarding Platform</p>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 32px 24px 32px;">
              ${badgeLabel ? `<div style="margin-bottom:14px;">${renderBadge(badgeLabel, badgeVariant)}</div>` : ''}
              <h1 style="margin:0 0 18px 0;font-size:22px;line-height:1.3;font-weight:700;color:#0F172A;">${escapeHtml(heading)}</h1>
              <div style="font-size:15px;line-height:1.65;color:#334155;">
                ${bodyHtml}
              </div>
              ${renderButton(ctaLabel, ctaUrl)}
              ${signOff ? `<p style="margin:22px 0 0 0;font-size:14px;line-height:1.6;color:#334155;">${signOff}</p>` : ''}
            </td>
          </tr>
          <tr>
            <td style="padding:18px 32px;background-color:#F8FAFC;border-top:1px solid #E2E8F0;font-size:12px;line-height:1.5;color:#64748B;">
              <p style="margin:0 0 4px 0;">Need assistance? Reach us at <a href="mailto:${safeSupport}" style="color:#0F766E;text-decoration:none;">${safeSupport}</a>.</p>
              <p style="margin:0;">&copy; ${year} ${safeCompany}. All rights reserved.</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

// Note: No company logo <img> and no Employee ID rows per company preference.
const TEMPLATES = {
  WELCOME: {
    name: 'Welcome & Account Activation',
    defaultSubject: 'Welcome to {{companyName}} — Your Onboarding Journey Begins',
    defaultHeading: 'Welcome to the Team!',
    defaultCta: 'Activate Your Account',
    build(v) {
      const name = cleanVal(v.employeeName) || 'Team Member';
      const company = cleanVal(v.companyName) || env.app.companyName;
      const bodyHtml = `
        <p style="margin:0 0 14px 0;">Dear ${escapeHtml(name)},</p>
        <p style="margin:0 0 14px 0;">We are truly excited to welcome you to ${escapeHtml(company)}. Starting a new chapter is a meaningful moment, and we are glad to have you joining us.</p>
        <p style="margin:0 0 14px 0;">To help you settle in comfortably, we have put together a clear and guided pre-onboarding journey tailored to your role.</p>
        <p style="margin:18px 0 6px 0;font-size:13px;font-weight:700;color:#0F172A;text-transform:uppercase;letter-spacing:0.04em;">Your Onboarding Details</p>
        ${renderDetailRows([
          ['Name', name],
          ['Department', v.department],
          ['Role / Specialization', v.specialization || v.designation],
          ['Reporting Manager', v.managerName],
          ['Joining Date', formatDate(v.joiningDate)],
          ['Onboarding Deadline', formatDate(v.onboardingDeadline)],
        ])}
        <p style="margin:18px 0 8px 0;font-size:13px;font-weight:700;color:#0F172A;text-transform:uppercase;letter-spacing:0.04em;">Getting Started</p>
        <ol style="margin:0 0 14px 0;padding-left:20px;color:#334155;font-size:14px;line-height:1.8;">
          <li>Activate your account using the button below.</li>
          <li>Create your own secure password.</li>
          <li>Complete your profile details.</li>
          <li>Go through your assigned learning modules and assessments.</li>
        </ol>
        ${v.activationExpiry ? `<p style="margin:12px 0 0 0;font-size:13px;color:#64748B;">For your security, this activation link will expire on ${escapeHtml(formatDate(v.activationExpiry))}.</p>` : ''}
      `;
      const text = `Dear ${name},\n\nWelcome to ${company}! We are delighted to have you join us.\n\nDepartment: ${cleanVal(v.department) || '-'}\nActivate your account: ${cleanVal(v.activationLink) || env.app.frontendUrl + '/login'}\n\nWarm regards,\nHuman Resources Team\n${company}`;
      return {
        subject: `Welcome to ${company} — Your Onboarding Journey Begins`,
        heading: 'Welcome to the Team!',
        ctaLabel: 'Activate Your Account',
        ctaUrl: v.activationLink || `${env.app.frontendUrl}/login`,
        bodyHtml,
        text,
        signOff: `We wish you a warm and confident start.<br/><br/>Warm regards,<br/>Human Resources Team<br/>${escapeHtml(company)}`,
      };
    },
  },

  TRAINING_ASSIGNED: {
    name: 'Training Module Assigned',
    defaultSubject: 'Your Training Is Ready — {{trainingName}}',
    defaultHeading: 'A New Learning Opportunity',
    defaultCta: 'Start Learning',
    build(v) {
      const name = cleanVal(v.employeeName) || 'Team Member';
      const company = cleanVal(v.companyName) || env.app.companyName;
      const bodyHtml = `
        <p style="margin:0 0 14px 0;">Dear ${escapeHtml(name)},</p>
        <p style="margin:0 0 14px 0;">A new training module has been assigned to support your onboarding journey at ${escapeHtml(company)}.</p>
        ${renderDetailRows([
          ['Training Name', v.trainingName],
          ['Department', v.department],
          ['Completion Deadline', formatDate(v.onboardingDeadline)],
          ['Reporting Manager', v.managerName],
        ])}
        <p style="margin:0 0 10px 0;">Please take a little time to review the materials before the deadline. Your department lead is always happy to help if you have any questions.</p>
      `;
      const text = `Dear ${name},\n\nNew training assigned: ${cleanVal(v.trainingName) || 'Training Module'}\nView training: ${cleanVal(v.trainingLink) || env.app.frontendUrl + '/modules'}\n\nWarm regards,\nLearning and Development Team\n${company}`;
      return {
        subject: `Your Training Is Ready — ${cleanVal(v.trainingName) || 'Onboarding Module'}`,
        heading: 'A New Learning Opportunity',
        ctaLabel: 'Start Learning',
        ctaUrl: v.trainingLink || `${env.app.frontendUrl}/modules`,
        bodyHtml,
        text,
        signOff: `Best regards,<br/>Learning and Development Team<br/>${escapeHtml(company)}`,
      };
    },
  },

  ASSESSMENT_ASSIGNED: {
    name: 'Assessment Assigned',
    defaultSubject: 'Your Assessment Is Ready — {{assessmentName}}',
    defaultHeading: 'Assessment Available',
    defaultCta: 'View Assessment',
    build(v) {
      const name = cleanVal(v.employeeName) || 'Team Member';
      const company = cleanVal(v.companyName) || env.app.companyName;
      const bodyHtml = `
        <p style="margin:0 0 14px 0;">Dear ${escapeHtml(name)},</p>
        <p style="margin:0 0 14px 0;">Your assessment is now ready on the platform. Please review the related training materials first and start when you feel prepared. Opening the link will not start the timer.</p>
        ${renderDetailRows([
          ['Assessment', v.assessmentName],
          ['Department', v.department],
          ['Maximum Marks', v.maximumMarks],
          ['Passing Score', v.passingScore ? `${v.passingScore}%` : null],
          ['Remaining Attempts', v.remainingAttempts],
          ['Deadline', formatDate(v.submissionDeadline)],
        ])}
      `;
      const text = `Dear ${name},\n\nAssessment ready: ${cleanVal(v.assessmentName) || 'Assessment'}\nPassing Score: ${cleanVal(v.passingScore) || 70}%\nView assessment: ${cleanVal(v.assessmentLink) || env.app.frontendUrl + '/assessments/final'}\n\nRegards,\nLearning and Development Team\n${company}`;
      return {
        subject: `Your Assessment Is Ready — ${cleanVal(v.assessmentName) || 'Onboarding Assessment'}`,
        heading: 'Assessment Available',
        ctaLabel: 'View Assessment',
        ctaUrl: v.assessmentLink || `${env.app.frontendUrl}/assessments/final`,
        bodyHtml,
        text,
        signOff: `We wish you the very best.<br/><br/>Regards,<br/>Learning and Development Team<br/>${escapeHtml(company)}`,
      };
    },
  },

  ASSESSMENT_PASSED: {
    name: 'Assessment Passed',
    defaultSubject: 'Congratulations, {{employeeName}}! You Passed Your Assessment',
    defaultHeading: 'Assessment Successfully Completed',
    defaultCta: 'Continue Onboarding',
    build(v) {
      const name = cleanVal(v.employeeName) || 'Team Member';
      const company = cleanVal(v.companyName) || env.app.companyName;
      const bodyHtml = `
        <p style="margin:0 0 14px 0;">Dear ${escapeHtml(name)},</p>
        <p style="margin:0 0 14px 0;">Congratulations on passing your assessment! Your effort and focus really came through, and we are proud of the progress you have made so far.</p>
        ${renderDetailRows([
          ['Assessment Name', v.assessmentName],
          ['Department', v.department],
          ['Your Score', v.assessmentScore !== undefined ? `${v.assessmentScore}%` : null],
          ['Required Score', v.passingScore !== undefined ? `${v.passingScore}%` : null],
          ['Attempt Number', v.attemptNumber],
          ['Result', 'PASSED'],
        ])}
        <p style="margin:0 0 10px 0;">You are ready to move on to the next stage of your onboarding journey. Visit your dashboard to see what is coming up next.</p>
      `;
      const text = `Dear ${name},\n\nCongratulations! You passed "${cleanVal(v.assessmentName) || 'Assessment'}" with a score of ${v.assessmentScore}% (required: ${v.passingScore}%).\n\nContinue onboarding: ${cleanVal(v.dashboardLink) || env.app.frontendUrl + '/dashboard'}\n\nWarm regards,\nLearning and Development Team\n${company}`;
      return {
        subject: `Congratulations, ${name}! You Passed Your Assessment`,
        heading: 'Assessment Successfully Completed',
        badgeLabel: 'PASSED',
        badgeVariant: 'PASSED',
        ctaLabel: 'Continue Onboarding',
        ctaUrl: v.dashboardLink || `${env.app.frontendUrl}/dashboard`,
        bodyHtml,
        text,
        signOff: `Keep up the wonderful work.<br/><br/>Warm regards,<br/>Learning and Development Team<br/>${escapeHtml(company)}`,
      };
    },
  },

  ASSESSMENT_FAILED: {
    name: 'Assessment Not Passed (Attempts Remaining)',
    defaultSubject: 'Your Assessment Results and Next Steps',
    defaultHeading: 'A Little More Preparation Needed',
    defaultCta: 'Review Learning Materials',
    build(v) {
      const name = cleanVal(v.employeeName) || 'Team Member';
      const company = cleanVal(v.companyName) || env.app.companyName;
      const areas = Array.isArray(v.improvementAreas) && v.improvementAreas.length > 0
        ? `<ul style="margin:6px 0 14px 0;padding-left:20px;font-size:14px;line-height:1.75;color:#334155;">${v.improvementAreas.map((a) => `<li>${escapeHtml(a)}</li>`).join('')}</ul>`
        : cleanVal(v.improvementAreas)
        ? `<p style="margin:6px 0 14px 0;font-size:14px;color:#334155;">${escapeHtml(v.improvementAreas)}</p>`
        : '';
      const bodyHtml = `
        <p style="margin:0 0 14px 0;">Dear ${escapeHtml(name)},</p>
        <p style="margin:0 0 14px 0;">Thank you for completing your assessment and for the effort you have put into your training so far.</p>
        <p style="margin:0 0 14px 0;">Your score is just below the required passing mark this time. That is completely okay — we encourage you to take a calm look at the recommended materials and come back even stronger for your next attempt.</p>
        ${renderDetailRows([
          ['Assessment Name', v.assessmentName],
          ['Department', v.department],
          ['Your Score', v.assessmentScore !== undefined ? `${v.assessmentScore}%` : null],
          ['Required Score', v.passingScore !== undefined ? `${v.passingScore}%` : null],
          ['Attempt Number', v.attemptNumber],
          ['Remaining Attempts', v.remainingAttempts],
          ['Reassessment Deadline', formatDate(v.reassessmentDeadline)],
        ])}
        ${areas ? `<p style="margin:16px 0 4px 0;font-size:13px;font-weight:700;color:#0F172A;text-transform:uppercase;letter-spacing:0.04em;">Recommended Areas to Focus On</p>${areas}` : ''}
        <p style="margin:14px 0 8px 0;font-size:13px;font-weight:700;color:#0F172A;text-transform:uppercase;letter-spacing:0.04em;">Next Steps</p>
        <ol style="margin:0 0 10px 0;padding-left:20px;font-size:14px;line-height:1.8;color:#334155;">
          <li>Revisit the recommended training materials.</li>
          <li>Reach out to your department lead if anything feels unclear.</li>
          <li>Complete your next attempt when you feel confident.</li>
        </ol>
      `;
      const text = `Dear ${name},\n\nThank you for completing "${cleanVal(v.assessmentName) || 'Assessment'}".\nYour Score: ${v.assessmentScore}% | Required: ${v.passingScore}% | Remaining Attempts: ${v.remainingAttempts}\n\nPlease review your learning materials and take your next attempt when ready: ${cleanVal(v.trainingLink) || env.app.frontendUrl + '/modules'}\n\nWarm regards,\nLearning and Development Team\n${company}`;
      return {
        subject: 'Your Assessment Results and Next Steps',
        heading: 'Assessment Results',
        badgeLabel: 'NOT PASSED',
        badgeVariant: 'NOT_PASSED',
        ctaLabel: 'Review Learning Materials',
        ctaUrl: v.trainingLink || `${env.app.frontendUrl}/modules`,
        bodyHtml,
        text,
        signOff: `We are here to support you every step of the way.<br/><br/>Warm regards,<br/>Learning and Development Team<br/>${escapeHtml(company)}`,
      };
    },
  },

  ATTEMPTS_EXHAUSTED: {
    name: 'Assessment Attempts Exhausted (Under Review)',
    defaultSubject: 'Assessment Update — Your Results Are Under Review',
    defaultHeading: 'Assessment Under Review',
    defaultCta: 'View Assessment History',
    build(v) {
      const name = cleanVal(v.employeeName) || 'Team Member';
      const company = cleanVal(v.companyName) || env.app.companyName;
      const bodyHtml = `
        <p style="margin:0 0 14px 0;">Dear ${escapeHtml(name)},</p>
        <p style="margin:0 0 14px 0;">Thank you for completing your assessment attempts and for your patience throughout the process.</p>
        <p style="margin:0 0 14px 0;">Your results have been shared with your department lead and Human Resources team for a thoughtful review. We will reach out shortly with clear next steps.</p>
        ${renderDetailRows([
          ['Assessment Name', v.assessmentName],
          ['Department', v.department],
          ['Latest Score', v.assessmentScore !== undefined ? `${v.assessmentScore}%` : null],
          ['Required Score', v.passingScore !== undefined ? `${v.passingScore}%` : null],
          ['Attempts Completed', v.attemptNumber],
          ['Current Status', 'Under Review'],
        ])}
        <p style="margin:0 0 10px 0;">No further action is needed from you right now unless your department lead asks for anything additional.</p>
      `;
      const text = `Dear ${name},\n\nYou have completed all currently available attempts for "${cleanVal(v.assessmentName) || 'Assessment'}". Your results (${v.assessmentScore}%) are now under review by your department lead and HR.\n\nView history: ${cleanVal(v.dashboardLink) || env.app.frontendUrl + '/attempts'}\n\nRegards,\nHuman Resources Team\n${company}`;
      return {
        subject: 'Assessment Update — Your Results Are Under Review',
        heading: 'Assessment Under Review',
        badgeLabel: 'UNDER REVIEW',
        badgeVariant: 'UNDER_REVIEW',
        ctaLabel: 'View Assessment History',
        ctaUrl: v.dashboardLink || `${env.app.frontendUrl}/attempts`,
        bodyHtml,
        text,
        signOff: `Warm regards,<br/>Human Resources Team<br/>${escapeHtml(company)}`,
      };
    },
  },

  HR_REVIEW_REQUIRED: {
    name: 'HR / Lead Review Required',
    defaultSubject: 'Review Required — {{employeeName}} | {{assessmentName}}',
    defaultHeading: 'Employee Assessment Review Required',
    defaultCta: 'Review Employee Performance',
    build(v) {
      const company = cleanVal(v.companyName) || env.app.companyName;
      const bodyHtml = `
        <p style="margin:0 0 14px 0;">Dear Team,</p>
        <p style="margin:0 0 14px 0;">A team member has completed all permitted assessment attempts without meeting the passing threshold and is ready for your review.</p>
        ${renderDetailRows([
          ['Employee Name', v.employeeName],
          ['Department', v.department],
          ['Role / Specialization', v.specialization || v.designation],
          ['Assessment', v.assessmentName],
          ['Latest Score', v.assessmentScore !== undefined ? `${v.assessmentScore}%` : null],
          ['Required Score', v.passingScore !== undefined ? `${v.passingScore}%` : null],
          ['Attempts Completed', v.attemptNumber],
        ])}
        <p style="margin:0 0 10px 0;">Please review their performance history and decide whether to assign additional training, authorize another attempt, or arrange a brief check-in.</p>
      `;
      const text = `Dear Team,\n\n${cleanVal(v.employeeName) || 'Employee'} completed all permitted attempts for "${cleanVal(v.assessmentName) || 'Assessment'}" (Latest: ${v.assessmentScore}%, Required: ${v.passingScore}%).\n\nReview: ${cleanVal(v.dashboardLink) || env.app.frontendUrl + '/employees'}\n\nRegards,\n${company}`;
      return {
        subject: `Review Required — ${cleanVal(v.employeeName) || 'Employee'} | ${cleanVal(v.assessmentName) || 'Assessment'}`,
        heading: 'Employee Assessment Review Required',
        badgeLabel: 'UNDER REVIEW',
        badgeVariant: 'UNDER_REVIEW',
        ctaLabel: 'Review Employee Performance',
        ctaUrl: v.dashboardLink || `${env.app.frontendUrl}/employees`,
        bodyHtml,
        text,
        signOff: `Regards,<br/>${escapeHtml(company)} Pre-Onboarding System`,
      };
    },
  },

  ASSIGNMENT_APPROVED: {
    name: 'Assignment Approved',
    defaultSubject: 'Your Assignment Has Been Approved — {{assignmentName}}',
    defaultHeading: 'Assignment Approved',
    defaultCta: 'View Assignment Feedback',
    build(v) {
      const name = cleanVal(v.employeeName) || 'Team Member';
      const company = cleanVal(v.companyName) || env.app.companyName;
      const bodyHtml = `
        <p style="margin:0 0 14px 0;">Dear ${escapeHtml(name)},</p>
        <p style="margin:0 0 14px 0;">Great work! Your submitted practical assignment has been reviewed and approved.</p>
        ${renderDetailRows([
          ['Assignment Name', v.assignmentName],
          ['Department', v.department],
          ['Reviewed By', v.reviewerName],
          ['Status', 'Approved'],
        ])}
        ${cleanVal(v.reviewerFeedback) ? `<div style="padding:14px 16px;background:#F8FAFC;border-left:3px solid #0D9488;border-radius:6px;margin:14px 0;font-size:14px;color:#334155;"><strong>Reviewer Feedback:</strong><br/>${escapeHtml(v.reviewerFeedback)}</div>` : ''}
      `;
      const text = `Dear ${name},\n\nYour assignment "${cleanVal(v.assignmentName) || 'Assignment'}" has been approved.\nFeedback: ${cleanVal(v.reviewerFeedback) || '-'}\n\nBest regards,\n${company}`;
      return {
        subject: `Your Assignment Has Been Approved — ${cleanVal(v.assignmentName) || 'Assignment'}`,
        heading: 'Assignment Approved',
        badgeLabel: 'APPROVED',
        badgeVariant: 'APPROVED',
        ctaLabel: 'View Assignment Feedback',
        ctaUrl: v.assignmentLink || `${env.app.frontendUrl}/tech/assignments`,
        bodyHtml,
        text,
        signOff: `Well done, and thank you for your efforts.<br/><br/>Best regards,<br/>${escapeHtml(cleanVal(v.reviewerName) || 'Review Team')}<br/>${escapeHtml(company)}`,
      };
    },
  },

  CHANGES_REQUIRED: {
    name: 'Assignment Changes Required',
    defaultSubject: 'Updates Required for Your Assignment — {{assignmentName}}',
    defaultHeading: 'Assignment Feedback',
    defaultCta: 'Review and Resubmit',
    build(v) {
      const name = cleanVal(v.employeeName) || 'Team Member';
      const company = cleanVal(v.companyName) || env.app.companyName;
      const bodyHtml = `
        <p style="margin:0 0 14px 0;">Dear ${escapeHtml(name)},</p>
        <p style="margin:0 0 14px 0;">Your submission has been reviewed. A few thoughtful updates are needed before it can be approved.</p>
        ${renderDetailRows([
          ['Assignment Name', v.assignmentName],
          ['Reviewed By', v.reviewerName],
          ['Resubmission Deadline', formatDate(v.submissionDeadline)],
        ])}
        ${cleanVal(v.reviewerFeedback) ? `<div style="padding:14px 16px;background:#FFFBEB;border-left:3px solid #D97706;border-radius:6px;margin:14px 0;font-size:14px;color:#334155;"><strong>Reviewer Feedback:</strong><br/>${escapeHtml(v.reviewerFeedback)}</div>` : ''}
      `;
      const text = `Dear ${name},\n\nUpdates are requested for "${cleanVal(v.assignmentName) || 'Assignment'}".\nFeedback: ${cleanVal(v.reviewerFeedback) || '-'}\n\nResubmit: ${cleanVal(v.assignmentLink) || env.app.frontendUrl + '/tech/assignments'}`;
      return {
        subject: `Updates Required for Your Assignment — ${cleanVal(v.assignmentName) || 'Assignment'}`,
        heading: 'Assignment Feedback',
        badgeLabel: 'CHANGES REQUESTED',
        badgeVariant: 'CHANGES_REQUESTED',
        ctaLabel: 'Review and Resubmit',
        ctaUrl: v.assignmentLink || `${env.app.frontendUrl}/tech/assignments`,
        bodyHtml,
        text,
        signOff: `Please reach out if you would like to clarify any point.<br/><br/>Regards,<br/>${escapeHtml(cleanVal(v.reviewerName) || 'Review Team')}<br/>${escapeHtml(company)}`,
      };
    },
  },

  DEADLINE_REMINDER: {
    name: 'Deadline Reminder',
    defaultSubject: 'Reminder — Your Onboarding Deadline Is Approaching',
    defaultHeading: 'Pending Onboarding Activities',
    defaultCta: 'View Pending Activities',
    build(v) {
      const name = cleanVal(v.employeeName) || 'Team Member';
      const company = cleanVal(v.companyName) || env.app.companyName;
      const list = Array.isArray(v.pendingActivities) && v.pendingActivities.length > 0
        ? `<ul style="margin:10px 0 16px 0;padding-left:20px;font-size:14px;line-height:1.8;color:#334155;">${v.pendingActivities.map((p) => `<li>${escapeHtml(p)}</li>`).join('')}</ul>`
        : '';
      const bodyHtml = `
        <p style="margin:0 0 14px 0;">Dear ${escapeHtml(name)},</p>
        <p style="margin:0 0 14px 0;">This is a friendly reminder that your onboarding deadline is approaching and a few activities are still pending.</p>
        ${renderDetailRows([['Onboarding Deadline', formatDate(v.onboardingDeadline)]])}
        ${list}
        <p style="margin:0 0 10px 0;">If you are running into any difficulty, please let your department lead know so we can support you.</p>
      `;
      const text = `Dear ${name},\n\nFriendly reminder: your onboarding deadline (${formatDate(v.onboardingDeadline) || 'upcoming'}) is approaching.\nView dashboard: ${cleanVal(v.dashboardLink) || env.app.frontendUrl + '/dashboard'}`;
      return {
        subject: 'Reminder — Your Onboarding Deadline Is Approaching',
        heading: 'Pending Onboarding Activities',
        badgeLabel: 'REMINDER',
        badgeVariant: 'INFO',
        ctaLabel: 'View Pending Activities',
        ctaUrl: v.dashboardLink || `${env.app.frontendUrl}/dashboard`,
        bodyHtml,
        text,
        signOff: `Warm regards,<br/>Human Resources Team<br/>${escapeHtml(company)}`,
      };
    },
  },

  ADDITIONAL_TRAINING: {
    name: 'Additional Training Assigned',
    defaultSubject: 'Additional Training Assigned — {{trainingName}}',
    defaultHeading: 'Your Learning Plan Has Been Updated',
    defaultCta: 'View Training Materials',
    build(v) {
      const name = cleanVal(v.employeeName) || 'Team Member';
      const company = cleanVal(v.companyName) || env.app.companyName;
      const bodyHtml = `
        <p style="margin:0 0 14px 0;">Dear ${escapeHtml(name)},</p>
        <p style="margin:0 0 14px 0;">Following a recent review, additional training has been added to your plan to help you feel fully confident in the required topics.</p>
        ${renderDetailRows([
          ['Training Name', v.trainingName],
          ['Department', v.department],
          ['Completion Deadline', formatDate(v.onboardingDeadline)],
          ['Assigned By', v.reviewerName],
        ])}
        ${cleanVal(v.improvementAreas) ? `<p style="margin:12px 0 0 0;font-size:14px;color:#334155;"><strong>Focus Areas:</strong> ${escapeHtml(v.improvementAreas)}</p>` : ''}
      `;
      const text = `Dear ${name},\n\nAdditional training assigned: ${cleanVal(v.trainingName) || 'Refresher Module'}\nView training: ${cleanVal(v.trainingLink) || env.app.frontendUrl + '/modules'}`;
      return {
        subject: `Additional Training Assigned — ${cleanVal(v.trainingName) || 'Refresher Module'}`,
        heading: 'Your Learning Plan Has Been Updated',
        badgeLabel: 'LEARNING PLAN',
        badgeVariant: 'INFO',
        ctaLabel: 'View Training Materials',
        ctaUrl: v.trainingLink || `${env.app.frontendUrl}/modules`,
        bodyHtml,
        text,
        signOff: `Warm regards,<br/>Learning and Development Team<br/>${escapeHtml(company)}`,
      };
    },
  },

  ONBOARDING_COMPLETED: {
    name: 'Onboarding Completed',
    defaultSubject: 'Congratulations, {{employeeName}}! Your Onboarding Is Complete',
    defaultHeading: 'Congratulations on Completing Your Onboarding!',
    defaultCta: 'Download Certificate',
    build(v) {
      const name = cleanVal(v.employeeName) || 'Team Member';
      const company = cleanVal(v.companyName) || env.app.companyName;
      const hasCert = Boolean(cleanVal(v.certificateLink));
      const bodyHtml = `
        <p style="margin:0 0 14px 0;">Dear ${escapeHtml(name)},</p>
        <p style="margin:0 0 14px 0;">Congratulations on completing your pre-onboarding journey at ${escapeHtml(company)}! We genuinely appreciate the dedication and care you brought to your training and evaluations.</p>
        ${renderDetailRows([
          ['Name', name],
          ['Department', v.department],
          ['Role / Specialization', v.specialization || v.designation],
          ['Final Score', v.finalScore !== undefined && v.finalScore !== null ? `${v.finalScore}%` : null],
          ['Completion Date', formatDate(v.completionDate || new Date())],
          ['Status', 'Successfully Completed'],
        ])}
        <p style="margin:14px 0 10px 0;">${hasCert ? 'Your completion certificate is ready to download from your dashboard.' : 'Your certificate will be available once processing is complete.'}</p>
      `;
      const text = `Dear ${name},\n\nCongratulations on completing your pre-onboarding at ${company}!\n${hasCert ? 'Download certificate: ' + v.certificateLink : 'View dashboard: ' + (v.dashboardLink || env.app.frontendUrl + '/dashboard')}\n\nWelcome aboard!\nHuman Resources Team\n${company}`;
      return {
        subject: `Congratulations, ${name}! Your Onboarding Is Complete`,
        heading: 'Congratulations on Completing Your Onboarding!',
        badgeLabel: 'SUCCESSFULLY COMPLETED',
        badgeVariant: 'PASSED',
        ctaLabel: hasCert ? 'Download Certificate' : 'View Onboarding Summary',
        ctaUrl: hasCert ? v.certificateLink : (v.dashboardLink || `${env.app.frontendUrl}/dashboard`),
        bodyHtml,
        text,
        signOff: `Welcome aboard! We wish you continued success.<br/><br/>Warm regards,<br/>Human Resources Team<br/>${escapeHtml(company)}`,
      };
    },
  },

  CERTIFICATE_AVAILABLE: {
    name: 'Certificate Available',
    defaultSubject: 'Your Onboarding Certificate Is Ready',
    defaultHeading: 'Your Certificate Is Available',
    defaultCta: 'Download Certificate',
    build(v) {
      const name = cleanVal(v.employeeName) || 'Team Member';
      const company = cleanVal(v.companyName) || env.app.companyName;
      const bodyHtml = `
        <p style="margin:0 0 14px 0;">Dear ${escapeHtml(name)},</p>
        <p style="margin:0 0 14px 0;">Your onboarding completion certificate is now ready to download from your dashboard.</p>
        ${renderDetailRows([
          ['Name', name],
          ['Department', v.department],
          ['Certificate ID', v.certificateId],
          ['Completion Date', formatDate(v.completionDate || new Date())],
        ])}
      `;
      const text = `Dear ${name},\n\nYour onboarding certificate (${cleanVal(v.certificateId) || ''}) is ready: ${cleanVal(v.certificateLink) || env.app.frontendUrl + '/tech/certificate'}\n\nWarm regards,\nHuman Resources Team\n${company}`;
      return {
        subject: 'Your Onboarding Certificate Is Ready',
        heading: 'Your Certificate Is Available',
        badgeLabel: 'CERTIFICATE READY',
        badgeVariant: 'PASSED',
        ctaLabel: 'Download Certificate',
        ctaUrl: v.certificateLink || `${env.app.frontendUrl}/tech/certificate`,
        bodyHtml,
        text,
        signOff: `Congratulations once again.<br/><br/>Warm regards,<br/>Human Resources Team<br/>${escapeHtml(company)}`,
      };
    },
  },
};

function renderEmailTemplate(templateKey, variables = {}, customOverride = null) {
  const tpl = TEMPLATES[templateKey];
  if (!tpl) {
    throw new Error(`Unknown email template key: ${templateKey}`);
  }
  const companyName = cleanVal(variables.companyName) || env.app.companyName;
  const supportEmail = cleanVal(variables.supportEmail) || env.app.supportEmail;
  const built = tpl.build({ ...variables, companyName, supportEmail });

  const subject = customOverride?.subject || built.subject;
  const heading = customOverride?.heading || built.heading;
  const ctaLabel = customOverride?.ctaLabel || built.ctaLabel;

  const html = wrapLayout({
    companyName,
    supportEmail,
    heading,
    badgeLabel: built.badgeLabel,
    badgeVariant: built.badgeVariant,
    bodyHtml: built.bodyHtml,
    ctaLabel,
    ctaUrl: built.ctaUrl,
    signOff: built.signOff,
  });

  return { subject, html, text: built.text };
}

function listTemplateDefinitions() {
  return Object.entries(TEMPLATES).map(([key, tpl]) => ({
    key,
    name: tpl.name,
    defaultSubject: tpl.defaultSubject,
    defaultHeading: tpl.defaultHeading,
    defaultCta: tpl.defaultCta,
  }));
}

module.exports = {
  renderEmailTemplate,
  listTemplateDefinitions,
  escapeHtml,
  formatDate,
  TEMPLATES,
};
