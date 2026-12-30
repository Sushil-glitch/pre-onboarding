const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

const BRAND_META = {
  TALENTY: {
    name: 'Talenty',
    subtitle: 'Recruitment Consultancy',
    sopReference:
      'Talenty hires, trains, and deploys pre-screened candidates across IT roles, non-IT sales executives, telecallers, and accounts staff on a salary-percentage placement model. Always confirm: (1) exact role & experience level, (2) salary bracket & headcount, (3) location/shift & joining timeline, and (4) explain our replacement SLA and placement fee structure clearly before sending the proposal on WhatsApp.',
    requirementPrompt: 'Actually, we are looking for an accounts executive and two telecallers urgently. How does Talenty work?',
    idealOpening:
      'Good morning! Calling from Talenty, Akshara Enterprises. We help companies hire job-ready IT, sales, telecalling, and accounts staff with a quick replacement SLA on a simple salary-percentage model. Are you currently planning any hires this month?',
  },
  DIGITAL_FOOTPRINT: {
    name: 'Digital Footprint',
    subtitle: 'Digital Marketing & Web Solutions',
    sopReference:
      'Digital Footprint delivers responsive websites, local SEO optimization, Google Business visibility, and social media growth (Instagram/Facebook) tailored for real estate, tours & travels, hotels, and cafes. Always capture: (1) current website/Instagram status, (2) target geography & lead goals, (3) monthly marketing budget comfort, and (4) offer a free mini audit & package deck over WhatsApp.',
    requirementPrompt: 'Yes, we actually need a better website and local SEO package so more customers find us on Google.',
    idealOpening:
      'Hello! Calling from Digital Footprint by Akshara Enterprises. We help local businesses get more direct inquiries through conversion-ready websites, SEO, and Instagram/Facebook growth. How are you currently bringing in online leads?',
  },
  RENOVATE_AI: {
    name: 'Renewvate AI',
    subtitle: 'Advanced AI & 3D Digital Experiences',
    sopReference:
      'Renewvate AI is our advanced digital tier offering 3D models, interactive portfolios, and 3D-effect websites (for example, visualizing building construction and floor plans for real estate and construction firms). Always capture: (1) upcoming project/launch timeline, (2) whether they have CAD/floor plans or photos ready, (3) target buyer profile, and (4) pitch a 10-minute live 3D demo link over WhatsApp.',
    requirementPrompt: 'We have a new residential project launching soon and want a full digital package with a 3D portfolio walkthrough.',
    idealOpening:
      'Hi! Reaching out from Renewvate AI, the advanced 3D & AI wing of Akshara Enterprises. We build interactive 3D project walkthroughs and modern websites that help real estate and construction brands close buyers faster. Are you launching any projects soon?',
  },
  SCALEWISE_PRO: {
    name: 'ScaleWise Pro',
    subtitle: 'Commission-Based B2B Sales Network',
    sopReference:
      'ScaleWise Pro partners with manufacturers, wholesalers, and small and medium-sized businesses to increase product sales and reach more customers. Key pitch points: (1) many businesses have good products but lack the sales network/customer reach for larger markets, (2) they focus on making and supplying products while we focus on finding buyers and generating sales, (3) commission-based model — we earn a commission only on sales we generate, (4) ask what products they offer to explore sales growth, and (5) offer to visit their office or manufacturing unit, invite them to our office, or arrange an online meeting this week.',
    requirementPrompt: 'We manufacture good products, but our sales reach is limited to nearby areas. How does your commission-based model work?',
    idealOpening:
      'Hello, am I speaking with the manager? Hi, I am calling from ScaleWise Pro. Do you have 2 minutes? We work with manufacturers, wholesalers, and SMBs to increase product sales through our sales network on a commission-based model — you focus on making and supplying while we focus on finding buyers. Would you be available for an office visit, manufacturing unit visit, or online meeting this week?',
  },
};

const PERSONAS = [
  {
    personaState: 'POSITIVE_WARM',
    personaLabel: 'Positive Warm Pick-Up',
    clientBehavior: 'The client answers politely and positively, but has not stated any requirement yet.',
    whatItTests: 'Opening energy, hook delivery, and gently steering the call toward discovery.',
    voicePitch: 1.08,
    voiceRate: 1.0,
    openingLine: () => 'Hello, good morning! Yes, tell me, how can I help you?',
    idealPitchSuffix:
      'Acknowledge the warm energy, deliver a concise 20-second value hook tailored to the brand, and ask one open-ended discovery question (e.g., current hiring/marketing/project launch plans) without sounding scripted.',
  },
  {
    personaState: 'ACTIVE_REQUIREMENT',
    personaLabel: 'Active Requirement / Discovery Call (COS)',
    clientBehavior: 'The client clearly states a requirement and expects structured discovery questions and package clarity.',
    whatItTests: 'Complete requirement gathering, clarifying questions, explaining relevant packages/pricing, and aligning with SLAs.',
    voicePitch: 1.0,
    voiceRate: 0.98,
    openingLine: (b) => `Hello! ${BRAND_META[b].requirementPrompt}`,
    idealPitchSuffix:
      'Confirm every key requirement detail (scope, timeline, budget/headcount, location), explain the brand pricing model and SLA clearly, and lock in a WhatsApp proposal + follow-up call slot.',
  },
  {
    personaState: 'NEUTRAL_BUSY',
    personaLabel: 'Neutral / Busy Prospect',
    clientBehavior: 'The client is polite but distracted or short on time.',
    whatItTests: 'Concise value framing, respecting time, and securing a scheduled callback or WhatsApp follow-up.',
    voicePitch: 0.96,
    voiceRate: 1.15,
    openingLine: () => 'Hey, I am in the middle of a meeting right now — you have maybe 30 seconds. What is this about?',
    idealPitchSuffix:
      'Respect their time immediately, give a crisp 1-sentence value proposition, ask permission to send a short brochure on WhatsApp, and confirm a specific callback day and time.',
  },
  {
    personaState: 'RUDE_BRUSH_OFF',
    personaLabel: 'Rude / Brush-Off Objection',
    clientBehavior: 'The client is impatient, dismissive, or abrupt on the call.',
    whatItTests: 'Composure, tone control, de-escalation, and calmly earning a chance to share details without sounding defensive.',
    voicePitch: 0.85,
    voiceRate: 1.12,
    openingLine: () => 'Look, I get ten of these sales calls every single day. Make it quick or hang up — I do not have patience for scripts.',
    idealPitchSuffix:
      'Stay calm, polite, and non-defensive. Apologize briefly for interrupting, drop the sales pitch tone, ask one brief permission-based question to send details only if relevant, and exit gracefully.',
  },
  {
    personaState: 'NOT_INTERESTED',
    personaLabel: 'Explicit "Not Interested" Conversion',
    clientBehavior: 'The client refuses outright ("No, madam/sir, not interested").',
    whatItTests: 'Persuasion without pushiness — acknowledging the refusal, briefly highlighting packages, offering WhatsApp details for future needs.',
    voicePitch: 0.92,
    voiceRate: 1.0,
    openingLine: () => 'No madam/sir, we are really not interested right now. We already have someone handling this.',
    idealPitchSuffix:
      'Respect their refusal without arguing, mention one concise differentiator or package highlight, offer to drop a one-page brochure on WhatsApp purely for future reference, and end warmly to keep the door open.',
  },
];

const SANDBOX_LEADS = [
  // IT Companies (5)
  { sector: 'IT Companies', companyName: 'VertexCloud Solutions Pvt Ltd', phoneNumber: '+91 98450 11201', location: 'Bengaluru, KA', source: 'LinkedIn Inbound', notesHint: 'Scaling QA & backend teams' },
  { sector: 'IT Companies', companyName: 'NexaByte Systems', phoneNumber: '+91 98801 44312', location: 'Hyderabad, TS', source: 'Website Form', notesHint: 'Hiring 3 React developers' },
  { sector: 'IT Companies', companyName: 'CodeHarbor Technologies', phoneNumber: '', location: 'Pune, MH', source: 'Cold List', notesHint: 'Blank phone — preserve record & mark Rude/No Answer or research note' },
  { sector: 'IT Companies', companyName: 'DataPulse Analytics', phoneNumber: '+91 97402 88210', location: '', source: 'Referral', notesHint: 'Blank location — ask location during discovery' },
  { sector: 'IT Companies', companyName: 'Skyline Softworks', phoneNumber: '+91 99001 55190', location: 'Chennai, TN', source: 'Event Lead', notesHint: 'Interested in Talenty SLA' },

  // Real Estate (5)
  { sector: 'Real Estate', companyName: 'Sovereign Estates & Developers', phoneNumber: '+91 98451 22301', location: 'Whitefield, Bengaluru', source: 'IndiaMART', notesHint: 'Launching 2BHK/3BHK tower; good Renewvate AI lead' },
  { sector: 'Real Estate', companyName: 'GreenMeadows Properties', phoneNumber: '+91 98862 33418', location: 'Kochi, KL', source: 'Instagram Ad', notesHint: 'Needs local SEO & 3D brochure' },
  { sector: 'Real Estate', companyName: 'UrbanCrest Realtors', phoneNumber: '+91 97390 19844', location: 'Gurugram, HR', source: '', notesHint: 'Blank source — keep record intact' },
  { sector: 'Real Estate', companyName: 'PrimeHorizon Homes', phoneNumber: '+91 96112 77805', location: 'Mysuru, KA', source: 'JustDial', notesHint: 'Asks for WhatsApp samples' },
  { sector: 'Real Estate', companyName: 'CrownVista Realty', phoneNumber: '', location: 'Noida, UP', source: 'Cold List', notesHint: 'Missing phone number — log incomplete record carefully' },

  // Construction (5)
  { sector: 'Construction', companyName: 'IronRidge Civil Contractors', phoneNumber: '+91 98452 61002', location: 'Bengaluru, KA', source: 'Trade Expo', notesHint: 'Hiring site engineers & accounts staff' },
  { sector: 'Construction', companyName: 'ApexStruct Builders', phoneNumber: '+91 98803 91234', location: 'Coimbatore, TN', source: 'Google Maps', notesHint: 'Needs interactive 3D project walkthrough' },
  { sector: 'Construction', companyName: 'SolidBase Infra Group', phoneNumber: '+91 97411 45098', location: '', source: 'Referral', notesHint: 'Location missing — confirm city on call' },
  { sector: 'Construction', companyName: 'MetroFrame Engineering', phoneNumber: '+91 96200 33120', location: 'Ahmedabad, GJ', source: 'Website Form', notesHint: 'Short on time — schedule callback' },
  { sector: 'Construction', companyName: 'BuildCraft Associates', phoneNumber: '+91 99450 87231', location: 'Mangaluru, KA', source: 'JustDial', notesHint: 'Good fit for Renewvate AI + Talenty' },

  // Tours & Travels (5)
  { sector: 'Tours & Travels', companyName: 'WanderPeak Holidays', phoneNumber: '+91 98453 10945', location: 'Bengaluru, KA', source: 'Instagram Ad', notesHint: 'Wants better booking website & reels' },
  { sector: 'Tours & Travels', companyName: 'HorizonTrail Tours', phoneNumber: '+91 98864 22190', location: 'Goa', source: 'Google Maps', notesHint: 'Peak season coming up' },
  { sector: 'Tours & Travels', companyName: 'EmeraldRoutes Travel Co.', phoneNumber: '+91 97392 40118', location: 'Kochi, KL', source: '', notesHint: 'Blank source — preserve field' },
  { sector: 'Tours & Travels', companyName: 'SummitWay Expeditions', phoneNumber: '', location: 'Dehradun, UK', source: 'Cold List', notesHint: 'Blank phone — do not delete' },
  { sector: 'Tours & Travels', companyName: 'RoyalVoyage Travels', phoneNumber: '+91 96114 66203', location: 'Jaipur, RJ', source: 'JustDial', notesHint: 'Looking for SEO packages' },

  // Hotels (5)
  { sector: 'Hotels', companyName: 'Grand Lotus Residency', phoneNumber: '+91 98454 33409', location: 'Indiranagar, Bengaluru', source: 'Google Maps', notesHint: 'Low Google review count — SEO pitch' },
  { sector: 'Hotels', companyName: 'CoastalBreeze Boutique Hotel', phoneNumber: '+91 98805 55671', location: 'Pondicherry', source: 'Website Form', notesHint: 'Needs direct booking site' },
  { sector: 'Hotels', companyName: 'Hilltop Heritage Inn', phoneNumber: '+91 97404 71290', location: 'Ooty, TN', source: 'Referral', notesHint: 'Owner usually busy before 4 PM' },
  { sector: 'Hotels', companyName: 'MapleCourt Suites', phoneNumber: '+91 96202 88941', location: '', source: 'Instagram Ad', notesHint: 'Blank location — verify branch city' },
  { sector: 'Hotels', companyName: 'Silversands Resort & Spa', phoneNumber: '+91 99003 12456', location: 'Udaipur, RJ', source: 'Trade Expo', notesHint: 'Interested in 3D room tour (Renewvate AI)' },

  // Cafes (5)
  { sector: 'Cafes', companyName: 'Roast & Rhythm Coffee', phoneNumber: '+91 98455 77102', location: 'Koramangala, Bengaluru', source: 'Instagram Ad', notesHint: 'Needs Instagram growth & local ads' },
  { sector: 'Cafes', companyName: 'BrewCraft Lounge', phoneNumber: '+91 98866 88213', location: 'Bandra, Mumbai', source: 'Google Maps', notesHint: 'Busy afternoon rush — request callback' },
  { sector: 'Cafes', companyName: 'BeanStory Bakery & Cafe', phoneNumber: '+91 97394 99324', location: 'Jubilee Hills, Hyderabad', source: 'JustDial', notesHint: 'Hiring cafe staff + marketing' },
  { sector: 'Cafes', companyName: 'CopperCup Espresso', phoneNumber: '', location: 'Kochi, KL', source: 'Cold List', notesHint: 'Blank phone — log properly without deleting' },
  { sector: 'Cafes', companyName: 'Sunbeam Artisan Cafe', phoneNumber: '+91 96116 44512', location: 'Pune, MH', source: '', notesHint: 'Source missing — preserve blank field' },

  // Clinics (5)
  { sector: 'Clinics', companyName: 'ClearSmile Dental Studio', phoneNumber: '+91 98456 55109', location: 'Jayanagar, Bengaluru', source: 'Google Maps', notesHint: 'Needs local SEO for patient bookings' },
  { sector: 'Clinics', companyName: 'VitalCare Ortho Clinic', phoneNumber: '+91 98807 66218', location: 'Hyderabad, TS', source: 'Website Form', notesHint: 'Hiring receptionist & accounts staff' },
  { sector: 'Clinics', companyName: 'Aurelia Skin & Aesthetics', phoneNumber: '+91 97406 77327', location: 'Chennai, TN', source: 'Instagram Ad', notesHint: 'Active requirement for social media reels' },
  { sector: 'Clinics', companyName: 'LotusHealth Diagnostics', phoneNumber: '+91 96204 88436', location: '', source: 'Referral', notesHint: 'Blank location — capture city in notes' },
  { sector: 'Clinics', companyName: 'Zenith Physio Center', phoneNumber: '+91 99005 99545', location: 'Mysuru, KA', source: 'JustDial', notesHint: 'Not interested right now — warm WhatsApp follow-up' },

  // CA Firms (5)
  { sector: 'CA Firms', companyName: 'Mehta & Iyer Chartered Accountants', phoneNumber: '+91 98457 22410', location: 'MG Road, Bengaluru', source: 'Referral', notesHint: 'Needs 2 accounts executives via Talenty' },
  { sector: 'CA Firms', companyName: 'Kulkarni Tax & Audit Associates', phoneNumber: '+91 98868 33521', location: 'Pune, MH', source: 'LinkedIn Inbound', notesHint: 'Looking for GST & audit staff' },
  { sector: 'CA Firms', companyName: 'Deshmukh Advisory LLP', phoneNumber: '+91 97396 44632', location: 'Mumbai, MH', source: '', notesHint: 'Blank source — keep field intact' },
  { sector: 'CA Firms', companyName: 'Rao & Partners CA', phoneNumber: '', location: 'Hyderabad, TS', source: 'Cold List', notesHint: 'Missing phone — preserve incomplete record' },
  { sector: 'CA Firms', companyName: 'Srinivasan Financial Consultants', phoneNumber: '+91 96118 66854', location: 'Chennai, TN', source: 'Google Maps', notesHint: 'Needs modern website & client portal pitch' },
];

async function seedPitchData({ creatorId = null } = {}) {
  let scenarioCount = 0;
  for (const [brandKey, meta] of Object.entries(BRAND_META)) {
    for (const p of PERSONAS) {
      await prisma.pitchScenario.upsert({
        where: {
          brand_personaState: {
            brand: brandKey,
            personaState: p.personaState,
          },
        },
        update:
          brandKey === 'RENOVATE_AI'
            ? {
                title: `${meta.name} — ${p.personaLabel}`,
                sopReference: meta.sopReference,
                hiddenIdealPitch: `${meta.idealOpening}\n\nStrategy: ${p.idealPitchSuffix}`,
              }
            : {},
        create: {
          title: `${meta.name} — ${p.personaLabel}`,
          brand: brandKey,
          personaState: p.personaState,
          personaLabel: p.personaLabel,
          clientBehavior: p.clientBehavior,
          whatItTests: p.whatItTests,
          openingLine: p.openingLine(brandKey),
          sopReference: meta.sopReference,
          hiddenIdealPitch: `${meta.idealOpening}\n\nStrategy: ${p.idealPitchSuffix}`,
          voicePitch: p.voicePitch,
          voiceRate: p.voiceRate,
          isPractice: true,
          isActive: true,
          createdById: creatorId,
        },
      });
      scenarioCount++;
    }
  }

  let leadCount = 0;
  for (const lead of SANDBOX_LEADS) {
    await prisma.sandboxLead.upsert({
      where: {
        sector_companyName: {
          sector: lead.sector,
          companyName: lead.companyName,
        },
      },
      update: {},
      create: {
        sector: lead.sector,
        companyName: lead.companyName,
        phoneNumber: lead.phoneNumber || null,
        location: lead.location || null,
        source: lead.source || null,
        notesHint: lead.notesHint || null,
        isPractice: true,
      },
    });
    leadCount++;
  }

  console.log(`Seeded Pitching Practice data: ${scenarioCount} scenarios, ${leadCount} sandbox leads.`);
  return { scenarioCount, leadCount };
}

if (require.main === module) {
  seedPitchData()
    .catch((e) => {
      console.error('Pitch seed error:', e);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}

module.exports = { seedPitchData, BRAND_META, PERSONAS };
