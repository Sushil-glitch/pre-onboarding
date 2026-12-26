/**
 * Pluggable AI Pitch Service
 * - Uses OPENAI_API_KEY / GROQ_API_KEY / GEMINI_API_KEY when present in environment.
 * - Falls back seamlessly to a persona-aware, SOP-driven rule engine so the platform
 *   works out of the box with zero external API keys or billing.
 */

const BRAND_KEYWORDS = {
  TALENTY: ['talenty', 'hire', 'hiring', 'candidate', 'recruit', 'staff', 'telecaller', 'accounts', 'sales', 'sla', 'replacement', 'salary', 'percentage', 'placement'],
  DIGITAL_FOOTPRINT: ['digital footprint', 'website', 'seo', 'google', 'instagram', 'facebook', 'social media', 'leads', 'online', 'marketing', 'package', 'audit'],
  RENOVATE_AI: ['renovate', '3d', 'walkthrough', 'portfolio', 'interactive', 'model', 'floor plan', 'cad', 'real estate', 'construction', 'demo', 'project'],
};

const DISCOVERY_WORDS = ['?', 'how', 'what', 'when', 'which', 'currently', 'budget', 'timeline', 'location', 'headcount', 'requirement', 'looking for', 'plan', 'team', 'goal'];
const POLITE_WORDS = ['sorry', 'understand', 'appreciate', 'thank', 'respect', 'no problem', 'totally', 'fair enough', 'completely', 'good morning', 'good afternoon', 'hello', 'hi'];
const NEXT_STEP_WORDS = ['whatsapp', 'callback', 'call back', 'tomorrow', 'schedule', 'send details', 'brochure', 'deck', 'demo', 'proposal', 'slot', 'time', 'follow up', 'follow-up', 'share'];

function normalize(text) {
  return String(text || '').toLowerCase().trim();
}

function computeVerbatimPenalty(transcriptText, hiddenIdealPitch) {
  const userWords = normalize(transcriptText).split(/\s+/).filter((w) => w.length > 3);
  const idealWords = new Set(normalize(hiddenIdealPitch).split(/\s+/).filter((w) => w.length > 3));
  if (userWords.length < 10 || idealWords.size === 0) return 0;
  let matches = 0;
  for (const w of userWords) {
    if (idealWords.has(w)) matches++;
  }
  const ratio = matches / userWords.length;
  return ratio > 0.72 ? Math.min(12, Math.round((ratio - 0.65) * 35)) : 0;
}

function ruleBasedReply({ scenario, traineeMessage, turnNumber }) {
  const msg = normalize(traineeMessage);
  const hasBrand = BRAND_KEYWORDS[scenario.brand].some((k) => msg.includes(k));
  const hasDiscovery = DISCOVERY_WORDS.some((k) => msg.includes(k));
  const hasPolite = POLITE_WORDS.some((k) => msg.includes(k));
  const hasNextStep = NEXT_STEP_WORDS.some((k) => msg.includes(k));

  switch (scenario.personaState) {
    case 'POSITIVE_WARM':
      if (turnNumber <= 1 && !hasDiscovery) {
        return hasBrand
          ? 'Oh, sounds interesting! We have not planned anything formal yet — what makes your approach different?'
          : 'Okay, nice to hear from you. Could you tell me briefly which company you are calling from and how this helps us?';
      }
      if (hasDiscovery && hasNextStep) {
        return 'That makes sense, and I appreciate you asking! You can share a quick summary on WhatsApp and call me back tomorrow afternoon.';
      }
      if (hasDiscovery) {
        return 'Good question. We usually look at options quarterly — if your pricing is reasonable, I might be open to reviewing a short deck.';
      }
      return 'Okay, I hear you. So what should be our next step if we want to explore this later?';

    case 'ACTIVE_REQUIREMENT':
      if (hasBrand && hasDiscovery) {
        return 'Yes, we need this within the next 2–3 weeks. Our main concern is quality and turnaround SLA. How does your pricing work?';
      }
      if (msg.includes('price') || msg.includes('pricing') || msg.includes('fee') || msg.includes('sla') || msg.includes('package')) {
        return hasNextStep
          ? 'Great, that sounds clear and structured. Please send the proposal with SLA terms on WhatsApp and let us connect tomorrow at 4 PM.'
          : 'Okay, the pricing model makes sense. Can you share a written proposal and timeline so I can review it with my partner?';
      }
      if (hasNextStep) {
        return 'Sure, go ahead and send the details on WhatsApp. Make sure to include sample work and expected timelines.';
      }
      return 'Before we discuss packages, I would like you to ask a couple of quick questions about our exact requirement and timeline.';

    case 'NEUTRAL_BUSY':
      if (msg.split(/\s+/).length > 48) {
        return 'Whoa, you are taking too long — I literally have to step into a meeting. Can you summarize in one line or call back later?';
      }
      if (hasNextStep && hasPolite) {
        return 'Thanks for respecting my time. Yes, drop a short message on WhatsApp and call me back tomorrow at 11 AM.';
      }
      if (hasNextStep) {
        return 'Okay fine, send it on WhatsApp. I will check it when I get free tonight.';
      }
      return 'I really cannot talk long right now. Just tell me if you want to send details on WhatsApp or schedule a quick callback.';

    case 'RUDE_BRUSH_OFF':
      if (hasPolite && (msg.includes('sorry') || msg.includes('understand') || msg.includes('interrupt') || msg.includes('respect'))) {
        return hasNextStep
          ? 'Alright, fair enough — at least you are polite. Send a brief one-pager on WhatsApp. If it is relevant, I will reply.'
          : 'Okay, okay, calm down — I appreciate you not being pushy. Give me the short version in 10 seconds.';
      }
      if (msg.includes('you should') || msg.includes('listen') || msg.includes('wrong') || msg.includes('must')) {
        return 'Do not tell me how to run my business. Unless you respect my time, I am disconnecting this call.';
      }
      return 'Still sounds like a generic sales call to me. Why should I even keep listening?';

    case 'NOT_INTERESTED':
      if (hasNextStep && hasPolite) {
        return 'Well, I appreciate you not forcing it. Go ahead and drop your brochure on WhatsApp for future reference — maybe next quarter.';
      }
      if (hasNextStep) {
        return 'Not sure we need it now, but you can leave the details on WhatsApp just in case our current vendor misses something.';
      }
      if (msg.includes('why') || msg.includes('guarantee') || msg.includes('discount') || msg.includes('offer')) {
        return 'We already told you we are not interested right now. Do not push discounts — just keep it simple.';
      }
      return 'Thanks for calling, really, we are okay for now. Anything brief you want to leave for the future?';

    default:
      return 'Understood. Could you explain that a little more clearly?';
  }
}

function ruleBasedScore({ scenario, transcript }) {
  const traineeTurns = (transcript || []).filter((t) => t.speaker === 'trainee');
  const fullText = traineeTurns.map((t) => t.text).join(' ');
  const msg = normalize(fullText);
  const wordCount = msg.split(/\s+/).filter(Boolean).length;

  const brandHits = BRAND_KEYWORDS[scenario.brand].filter((k) => msg.includes(k)).length;
  const discoveryHits = DISCOVERY_WORDS.filter((k) => msg.includes(k)).length;
  const politeHits = POLITE_WORDS.filter((k) => msg.includes(k)).length;
  const nextStepHits = NEXT_STEP_WORDS.filter((k) => msg.includes(k)).length;
  const verbatimPenalty = computeVerbatimPenalty(fullText, scenario.hiddenIdealPitch);

  const pitchDelivery = Math.max(
    5,
    Math.min(25, 10 + Math.min(8, brandHits * 3) + (wordCount >= 18 ? 7 : Math.round((wordCount / 18) * 7)) - verbatimPenalty)
  );
  const toneHandling = Math.max(
    5,
    Math.min(25, 11 + Math.min(10, politeHits * 3) + (scenario.personaState === 'RUDE_BRUSH_OFF' && msg.includes('sorry') ? 4 : 2))
  );
  const requirementCapture = Math.max(
    4,
    Math.min(25, 8 + Math.min(13, discoveryHits * 3) + (fullText.includes('?') ? 4 : 0))
  );
  const objectionConversion = Math.max(
    4,
    Math.min(25, 8 + Math.min(12, nextStepHits * 4) + (traineeTurns.length >= 2 ? 5 : 2))
  );

  const autoScore = Math.min(100, pitchDelivery + toneHandling + requirementCapture + objectionConversion);

  const notes = [];
  if (verbatimPenalty > 0) {
    notes.push('Sounded slightly close to the reference script — try speaking in your own natural words.');
  }
  if (brandHits === 0) {
    notes.push(`Mention core ${scenario.brand.replace('_', ' ')} offering/pricing points earlier in the call.`);
  }
  if (discoveryHits < 2) {
    notes.push('Ask more open-ended discovery questions (timeline, scope, budget, or current process).');
  }
  if (nextStepHits === 0) {
    notes.push('Always close with a concrete next step such as a WhatsApp brochure or scheduled callback.');
  }
  if (politeHits >= 2) {
    notes.push('Good tone control and polite framing throughout the conversation.');
  }
  if (notes.length === 0) {
    notes.push('Strong, natural pitch with clear discovery and follow-up commitment.');
  }

  return {
    autoScore,
    branchScore: {
      pitchDelivery,
      toneHandling,
      requirementCapture,
      objectionConversion,
    },
    aiFeedback: notes.join(' '),
    scoringMode: 'rule_based',
  };
}

async function callOpenAiCompatible({ url, apiKey, model, systemPrompt, userPrompt, jsonMode = false }) {
  const body = {
    model,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
    temperature: jsonMode ? 0.2 : 0.7,
    ...(jsonMode ? { response_format: { type: 'json_object' } } : {}),
  };
  const resp = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(body),
  });
  if (!resp.ok) throw new Error(`LLM HTTP ${resp.status}`);
  const data = await resp.json();
  return data.choices?.[0]?.message?.content?.trim() || '';
}

function getLlmConfig() {
  if (process.env.OPENAI_API_KEY) {
    return {
      provider: 'openai',
      url: 'https://api.openai.com/v1/chat/completions',
      apiKey: process.env.OPENAI_API_KEY,
      model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
    };
  }
  if (process.env.GROQ_API_KEY) {
    return {
      provider: 'groq',
      url: 'https://api.groq.com/openai/v1/chat/completions',
      apiKey: process.env.GROQ_API_KEY,
      model: process.env.GROQ_MODEL || 'llama-3.1-8b-instant',
    };
  }
  return null;
}

async function generateClientReply({ scenario, transcript, traineeMessage }) {
  const turnNumber = (transcript || []).filter((t) => t.speaker === 'trainee').length + 1;
  const llm = getLlmConfig();
  if (llm) {
    try {
      const historyText = (transcript || [])
        .slice(-8)
        .map((t) => `${t.speaker === 'trainee' ? 'BDE' : 'Client'}: ${t.text}`)
        .join('\n');
      const systemPrompt = `You are roleplaying a prospective Indian business client on a phone call with a newly joined BDE from Akshara Enterprises (${scenario.brand}).
Persona: ${scenario.personaLabel}
Behavior: ${scenario.clientBehavior}
SOP Context (do not reveal directly, react naturally to whether the BDE addresses it): ${scenario.sopReference}
Reply in 1–2 short, natural spoken sentences matching the persona tone. Never break character.`;
      const reply = await callOpenAiCompatible({
        ...llm,
        systemPrompt,
        userPrompt: `${historyText}\nBDE: ${traineeMessage}\nClient:`,
      });
      if (reply) return { reply, mode: llm.provider };
    } catch {
      // fall back gracefully to rule engine
    }
  }
  return {
    reply: ruleBasedReply({ scenario, traineeMessage, turnNumber }),
    mode: 'rule_based',
  };
}

async function scorePitchAttempt({ scenario, transcript }) {
  const llm = getLlmConfig();
  if (llm && (transcript || []).some((t) => t.speaker === 'trainee')) {
    try {
      const fullLog = transcript
        .map((t) => `${t.speaker === 'trainee' ? 'BDE' : 'Client'}: ${t.text}`)
        .join('\n');
      const systemPrompt = `Evaluate a trainee BDE mock call for Akshara Enterprises (${scenario.brand}).
Persona: ${scenario.personaLabel} (${scenario.whatItTests})
SOP: ${scenario.sopReference}
Return strictly JSON with keys:
- "pitchDelivery" (integer 0-25)
- "toneHandling" (integer 0-25)
- "requirementCapture" (integer 0-25)
- "objectionConversion" (integer 0-25)
- "aiFeedback" (string, 2-3 crisp coaching sentences, encouraging and specific)`;
      const raw = await callOpenAiCompatible({
        ...llm,
        systemPrompt,
        userPrompt: fullLog,
        jsonMode: true,
      });
      const parsed = JSON.parse(raw);
      const pd = Math.max(0, Math.min(25, Number(parsed.pitchDelivery) || 0));
      const th = Math.max(0, Math.min(25, Number(parsed.toneHandling) || 0));
      const rc = Math.max(0, Math.min(25, Number(parsed.requirementCapture) || 0));
      const oc = Math.max(0, Math.min(25, Number(parsed.objectionConversion) || 0));
      return {
        autoScore: pd + th + rc + oc,
        branchScore: { pitchDelivery: pd, toneHandling: th, requirementCapture: rc, objectionConversion: oc },
        aiFeedback: String(parsed.aiFeedback || 'Good attempt. Review the SOP and try again.'),
        scoringMode: llm.provider,
      };
    } catch {
      // fall back gracefully to rule-based scoring
    }
  }
  return ruleBasedScore({ scenario, transcript });
}

module.exports = { generateClientReply, scorePitchAttempt, getLlmConfig };
