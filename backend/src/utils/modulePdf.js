/**
 * Zero-dependency PDF 1.4 chapter generator for OnboardPro Training Modules.
 * Produces clean, multi-page, offline-readable PDF chapters with:
 *   1. Learn   (goal, plain-language overview, key terms)
 *   2. Follow  (worked example & common mistake)
 *   3. Try     (independent practice task & what to submit)
 */

function sanitizeAscii(text) {
  return String(text || '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[–—]/g, '-')
    .replace(/•/g, '-')
    .replace(/₹/g, 'INR ')
    .replace(/→/g, '->')
    .replace(/[^\x09\x0A\x20-\x7E]/g, ' ');
}

function pdfEscape(str) {
  return sanitizeAscii(str)
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function wrapText(text, maxChars = 84) {
  const result = [];
  const paragraphs = sanitizeAscii(text).split('\n');
  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) {
      result.push('');
      continue;
    }
    const words = trimmed.split(/\s+/);
    let line = '';
    for (const w of words) {
      if ((line + ' ' + w).trim().length > maxChars && line) {
        result.push(line.trim());
        line = w;
      } else {
        line = (line + ' ' + w).trim();
      }
    }
    if (line) result.push(line.trim());
  }
  return result;
}

function buildChapterSections(mod) {
  const title = mod.title || 'Training Module';
  const deptName = mod.department?.name || 'Core Compliance';
  const duration = `${mod.durationMinutes || 30} min`;
  const isDa03 = /DA\s*03|POS\s*\/\s*COS/i.test(title);
  const isTech = /TECHNOLOGY|TECH/i.test(mod.department?.code || '') || /Tech/i.test(title);

  const sections = [];

  sections.push({
    heading: '1. LEARN — Goal & Plain-Language Overview',
    lines: [
      `Module: ${title}`,
      `Department: ${deptName} | Estimated Duration: ${duration}`,
      '',
      `Goal: ${mod.description || 'Complete this module and apply the steps accurately in your daily track work.'}`,
      '',
      ...(isDa03
        ? [
            'Key Terms:',
            '- POS (Possible Opportunity / Positive Interest): The prospect shows interest or asks for a brochure/callback, but has NO confirmed current requirement or deadline.',
            '- COS (Confirmed Opportunity / Active Requirement): The prospect explicitly confirms a specific current requirement, scope, and/or due date.',
            '- Separate Next Step: A callback date alone does not prove a requirement. Record follow-up timing separately from POS/COS classification.',
            '- Unclear Remark: If the caller remark lacks evidence, flag the row for review instead of guessing.',
            '',
          ]
        : [
            'Key Guidance:',
            '- Read the lesson content below carefully before attempting the practical exercise.',
            '- Note all required definitions, checklists, and handoff rules for your department.',
            '',
          ]),
      ...wrapText(mod.content || ''),
    ],
  });

  if (isDa03) {
    sections.push({
      heading: '2. FOLLOW — Worked Example',
      lines: [
        'Example A (POS):',
        '  Remark: "Send your brochure. We may need help next quarter."',
        '  Result: POS — shows interest ("send your brochure") but NO confirmed current requirement.',
        '',
        'Example B (COS):',
        '  Remark: "We need three callers this month. Please send a quote by Friday."',
        '  Result: COS — states exact requirement ("three callers this month") and due date ("Friday").',
        '',
        'Calculation Example:',
        '  If 18 out of 60 reviewed calls are COS, COS share = 18 / 60 = 30%.',
        '  Always show numerator and denominator, and keep missing/unresolved rows in a separate count.',
        '',
        'Common Mistake to Avoid:',
        '  Do NOT mark a row as COS simply because the caller wrote "Call back tomorrow." Without confirmed requirement evidence, flag or classify according to the remark.',
      ],
    });
    sections.push({
      heading: '3. TRY — Practice Task & What to Submit',
      lines: [
        'Practice Case:',
        '  A fictional client asks for a proposal on Friday. The caller agrees, but the Workbook entry says "Not interested".',
        '  1. Replay/review the record and flag the mismatch.',
        '  2. Quote the exact words supporting your finding.',
        '  3. Recommend the corrected status (POS/COS) and follow-up action.',
        '  4. Compute updated POS vs COS counts separately (keeping unresolved rows visible).',
        '',
        'What to Submit:',
        '  Upload your reviewed sheet/notes via Data Analyst Practice or Assessments.',
        '  Your trainer reviews accuracy, evidence quoted, calculations, and missing/flagged items.',
        '  Feedback and retry notes appear under Attempt History and Feedback & Retraining.',
      ],
    });
  } else if (isTech) {
    sections.push({
      heading: '2. FOLLOW — Worked Example',
      lines: [
        '1. Review the project folder structure and required environment setup.',
        '2. Build a small, working vertical slice (UI form -> validation -> API save -> clear error message).',
        '3. Test both the happy path and an invalid input case before pushing your feature branch.',
        '',
        'Common Mistake to Avoid:',
        '  Never commit real API keys, passwords, or .env files to GitHub, and always verify error states in the browser.',
      ],
    });
    sections.push({
      heading: '3. TRY — Practice Task & What to Submit',
      lines: [
        '1. Complete the checklist items or feature described in this module.',
        '2. Create a feature branch, test locally, and push your changes.',
        '3. Submit your Pull Request URL, screenshots, and short test steps under Assignments.',
        '4. Check trainer feedback under Assignments / Support / Feedback & Retraining.',
      ],
    });
  } else {
    sections.push({
      heading: '2. FOLLOW — Worked Example',
      lines: [
        '1. Start by identifying the exact business/customer context before taking action.',
        '2. Apply the module checklist step by step, documenting factual evidence instead of assumptions.',
        '3. Double-check that names, dates, statuses, and follow-up notes match before saving.',
        '',
        'Common Mistake to Avoid:',
        '  Skipping verification or leaving ambiguous notes — always record clear evidence and the exact next step.',
      ],
    });
    sections.push({
      heading: '3. TRY — Practice Task & What to Submit',
      lines: [
        '1. Open the matching Practice page or Assessment for your department.',
        '2. Complete one independent exercise using the steps in this chapter.',
        '3. Submit your work through the portal and mark this module Complete once reviewed.',
        '4. Check your score, trainer comments, and any retraining steps in Attempt History.',
      ],
    });
  }

  return sections;
}

function generateModulePdfBuffer(mod) {
  const sections = buildChapterSections(mod);

  // Convert sections into typed drawing lines: { text, size, bold, color, gapBefore }
  const drawLines = [];
  drawLines.push({
    text: 'ONBOARDPRO  |  AKSHARA ENTERPRISES  |  MODULE CHAPTER PDF',
    size: 9,
    bold: true,
    color: [0.06, 0.46, 0.43], // teal-700
    gapBefore: 0,
  });
  for (const tLine of wrapText(mod.title || 'Training Module', 54)) {
    drawLines.push({ text: tLine, size: 17, bold: true, color: [0.06, 0.09, 0.16], gapBefore: 4 });
  }
  drawLines.push({
    text: `${mod.department?.name || 'Core Compliance'}  •  ${mod.durationMinutes || 30} min  •  Offline Study Chapter`,
    size: 10,
    bold: false,
    color: [0.39, 0.45, 0.55],
    gapBefore: 3,
  });
  drawLines.push({ rule: true, gapBefore: 8 });

  for (const sec of sections) {
    drawLines.push({ text: sec.heading, size: 12, bold: true, color: [0.06, 0.09, 0.16], gapBefore: 14 });
    drawLines.push({ rule: true, light: true, gapBefore: 3 });
    for (const raw of sec.lines) {
      for (const wrapped of wrapText(raw, 86)) {
        drawLines.push({
          text: wrapped,
          size: 10,
          bold: false,
          color: [0.15, 0.2, 0.28],
          gapBefore: wrapped === '' ? 4 : 3,
        });
      }
    }
  }

  // Paginate onto A4 pages (595 x 842 pt)
  const pageWidth = 595;
  const pageHeight = 842;
  const marginX = 50;
  const topY = 790;
  const bottomY = 58;

  const pages = [];
  let currentOps = [];
  let y = topY;

  const flushPage = () => {
    if (currentOps.length > 0) {
      pages.push(currentOps);
      currentOps = [];
    }
    y = topY;
  };

  for (const item of drawLines) {
    const needed = item.rule ? 10 : item.size + item.gapBefore + 2;
    if (y - needed < bottomY) flushPage();

    y -= item.gapBefore;
    if (item.rule) {
      const gray = item.light ? 0.85 : 0.08;
      const lw = item.light ? 0.6 : 1.2;
      currentOps.push(`${lw} w ${gray} ${gray} ${gray} RG ${marginX} ${y.toFixed(1)} m ${pageWidth - marginX} ${y.toFixed(1)} l S`);
      y -= 6;
      continue;
    }

    if (item.text) {
      const fontKey = item.bold ? '/F2' : '/F1';
      const [r, g, b] = item.color;
      currentOps.push(
        `BT ${fontKey} ${item.size} Tf ${r} ${g} ${b} rg 1 0 0 1 ${marginX} ${y.toFixed(1)} Tm (${pdfEscape(item.text)}) Tj ET`
      );
    }
    y -= item.size + 3;
  }
  flushPage();

  if (pages.length === 0) pages.push(['BT /F1 11 Tf 50 760 Td (Empty module) Tj ET']);

  // Build PDF object table
  const objects = [];
  const addObj = (body) => {
    objects.push(body);
    return objects.length;
  };

  const catalogId = addObj(''); // placeholder 1
  const pagesId = addObj(''); // placeholder 2
  const fontRegularId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const fontBoldId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');

  const pageIds = [];
  pages.forEach((ops, idx) => {
    // Footer
    const footerText = `OnboardPro — Akshara Enterprises   |   Page ${idx + 1} of ${pages.length}`;
    ops.push(`0.5 w 0.85 0.85 0.85 RG ${marginX} 42 m ${pageWidth - marginX} 42 l S`);
    ops.push(`BT /F1 8 Tf 0.45 0.5 0.58 rg 1 0 0 1 ${marginX} 29 Tm (${pdfEscape(footerText)}) Tj ET`);

    const streamStr = ops.join('\n');
    const contentId = addObj(`<< /Length ${Buffer.byteLength(streamStr, 'latin1')} >>\nstream\n${streamStr}\nendstream`);
    const pageId = addObj(
      `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /Font << /F1 ${fontRegularId} 0 R /F2 ${fontBoldId} 0 R >> >> /Contents ${contentId} 0 R >>`
    );
    pageIds.push(pageId);
  });

  objects[catalogId - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
  objects[pagesId - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;

  // Serialize PDF with accurate byte offsets
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (let i = 0; i < objects.length; i++) {
    offsets.push(Buffer.byteLength(pdf, 'latin1'));
    pdf += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
  }
  const xrefOffset = Buffer.byteLength(pdf, 'latin1');
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(pdf, 'latin1');
}

module.exports = { generateModulePdfBuffer };
