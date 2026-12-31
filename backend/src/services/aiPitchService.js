/**
 * Pluggable AI Pitch Service
 * - Uses OPENAI_API_KEY / GROQ_API_KEY / GEMINI_API_KEY when present in environment.
 * - Falls back seamlessly to a persona-aware, SOP-driven rule engine so the platform
 *   works out of the box with zero external API keys or billing.
 */

const BRAND_KEYWORDS = {
  TALENTY: ['talenty', 'hire', 'hiring', 'candidate', 'recruit', 'staff', 'telecaller', 'accounts', 'sales', 'sla', 'replacement', 'salary', 'percentage', 'placement'],
  DIGITAL_FOOTPRINT: ['digital footprint', 'website', 'seo', 'google', 'instagram', 'facebook', 'social media', 'leads', 'online', 'marketing', 'package', 'audit'],
  RENOVATE_AI: ['renewvate', 'renovate', '3d', 'walkthrough', 'portfolio', 'interactive', 'model', 'floor plan', 'cad', 'real estate', 'construction', 'demo', 'project'],
  SCALEWISE_PRO: ['scalewise', 'manufacturer', 'manufacturers', 'wholesaler', 'wholesalers', 'smb', 'commission', 'buyers', 'sales network', 'customer reach', 'supplying', 'manufacturing unit', 'online meeting', 'meeting', 'partner', 'products'],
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
  const hasBrand = (BRAND_KEYWORDS[scenario.brand] || []).some((k) => msg.includes(k));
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

function computeTalkListenRatio(transcript) {
  let traineeWords = 0;
  let clientWords = 0;
  for (const t of transcript || []) {
    const count = normalize(t.text).split(/\s+/).filter(Boolean).length;
    if (t.speaker === 'trainee') traineeWords += count;
    else clientWords += count;
  }
  const total = traineeWords + clientWords || 1;
  const traineePct = Math.round((traineeWords / total) * 100);
  return {
    traineePct,
    clientPct: 100 - traineePct,
    traineeWords,
    clientWords,
  };
}

function skillLevelGuidance(skillLevel) {
  switch (skillLevel) {
    case 'experienced_sales':
      return {
        label: 'Experienced Sales Executive',
        closingAdvice: 'Sharpen your discovery pacing and anchor commercial value before offering to send WhatsApp collateral.',
      };
    case 'field_rep':
      return {
        label: 'Field-Visit Rep',
        closingAdvice: 'Pair your WhatsApp follow-up with a quick in-person drop-in or 10-minute site/office demo slot.',
      };
    default:
      return {
        label: 'Fresher BDE',
        closingAdvice: 'Focus on a relaxed, natural opening in your own words — clarity and warmth matter more than memorizing a script.',
      };
  }
}

function buildHighlights(transcript, scenario) {
  const highlights = [];
  const brandKeys = BRAND_KEYWORDS[scenario.brand] || [];
  for (const turn of transcript || []) {
    if (turn.speaker !== 'trainee') continue;
    const msg = normalize(turn.text);
    const hasBrand = brandKeys.some((k) => msg.includes(k));
    const hasDiscovery = DISCOVERY_WORDS.some((k) => msg.includes(k));
    const hasPolite = POLITE_WORDS.some((k) => msg.includes(k));
    const hasNext = NEXT_STEP_WORDS.some((k) => msg.includes(k));
    const ts = Number(turn.timestampSec) || 0;

    if (hasPolite && (hasBrand || hasDiscovery)) {
      highlights.push({
        timestampSec: ts,
        type: 'strength',
        label: hasDiscovery ? 'Strong Discovery & Tone' : 'Confident Brand Opening',
        quote: turn.text.slice(0, 140),
        note: hasDiscovery
          ? 'Nice job combining politeness with a clear discovery question to understand the client.'
          : 'Warm, confident opening that introduces the offering clearly.',
      });
    } else if (hasNext) {
      highlights.push({
        timestampSec: ts,
        type: 'strength',
        label: 'Clear Next Step Close',
        quote: turn.text.slice(0, 140),
        note: 'Great close — proposing a WhatsApp summary or scheduled callback keeps the lead warm.',
      });
    } else if (msg.split(/\s+/).length < 6) {
      highlights.push({
        timestampSec: ts,
        type: 'improve',
        label: 'Brief Response — Add Context',
        quote: turn.text.slice(0, 140),
        note: 'Try adding one short value line or open-ended question so the prospect stays engaged.',
      });
    } else if (!hasDiscovery && !hasNext) {
      highlights.push({
        timestampSec: ts,
        type: 'improve',
        label: 'Opportunity for Discovery',
        quote: turn.text.slice(0, 140),
        note: 'Consider following this statement with a quick question (e.g., timeline, budget, or current setup).',
      });
    }
  }

  if (highlights.length === 0) {
    highlights.push({
      timestampSec: 0,
      type: 'improve',
      label: 'Try a Longer Practice Turn',
      quote: 'Very short mock call recorded.',
      note: 'Aim for at least 2–3 back-and-forth exchanges so the AI Coach can give deeper timestamped feedback.',
    });
  }
  return highlights.slice(0, 8);
}

function ruleBasedScore({ scenario, transcript, traineeSkillLevel = 'fresher_bde' }) {
  const traineeTurns = (transcript || []).filter((t) => t.speaker === 'trainee');
  const fullText = traineeTurns.map((t) => t.text).join(' ');
  const msg = normalize(fullText);
  const wordCount = msg.split(/\s+/).filter(Boolean).length;

  const brandHits = (BRAND_KEYWORDS[scenario.brand] || []).filter((k) => msg.includes(k)).length;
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

  const objectionRaised = ['RUDE_BRUSH_OFF', 'NOT_INTERESTED', 'NEUTRAL_BUSY'].includes(scenario.personaState);

  // 0-100 visual radar breakdown for V2 AI Pitch Visualizer
  const skillBreakdown = {
    clarity: Math.max(0, Math.min(100, Math.round((pitchDelivery / 25) * 100))),
    tone: Math.max(0, Math.min(100, Math.round((toneHandling / 25) * 100))),
    discovery: Math.max(0, Math.min(100, Math.round((requirementCapture / 25) * 100))),
    objection_handling: objectionRaised
      ? Math.max(0, Math.min(100, Math.round((objectionConversion / 25) * 100)))
      : Math.max(0, Math.min(100, Math.round((objectionConversion / 25) * 100))),
    sop_accuracy: Math.max(0, Math.min(100, 42 + brandHits * 15 - verbatimPenalty * 2)),
  };

  if (!objectionRaised) {
    skillBreakdown.objection_note = 'Insufficient evidence — client raised no objection in this scenario.';
  }

  const scoreFormula = `Total (${autoScore}/100) = Pitch Delivery (${pitchDelivery}/25) + Tone (${toneHandling}/25) + Discovery (${requirementCapture}/25) + Next Step/Objection (${objectionConversion}/25)${verbatimPenalty ? ` (verbatim penalty -${verbatimPenalty})` : ''}.`;

  const strengths = [];
  if (politeHits >= 1) strengths.push('Maintained a respectful, calm, and approachable tone during the conversation.');
  if (brandHits >= 1) strengths.push(`Connected the pitch naturally to ${scenario.brand.replace('_', ' ')}'s core offering.`);
  if (discoveryHits >= 1) strengths.push('Asked helpful discovery questions instead of jumping straight into a monologue.');
  if (nextStepHits >= 1) strengths.push('Closed constructively with a WhatsApp / callback next step to keep the lead warm.');
  if (strengths.length === 0) strengths.push('Great first step practicing this scenario — every mock call builds real phone confidence.');

  const levelInfo = skillLevelGuidance(traineeSkillLevel);
  const nextAttemptTips = [];
  if (verbatimPenalty > 0) {
    nextAttemptTips.push('Try summarizing the value hook in your own everyday words instead of repeating the reference pitch closely.');
  }
  if (brandHits < 2) {
    nextAttemptTips.push(`Weave in one specific ${scenario.brand.replace('_', ' ')} differentiator (pricing model, SLA, or sample demo).`);
  }
  if (discoveryHits < 2) {
    nextAttemptTips.push('Suggested phrasing: "Just to share the most relevant package, what is your timeline and current requirement?"');
  }
  if (nextStepHits === 0) {
    nextAttemptTips.push('Suggested phrasing: "No worries at all — may I share a short one-page overview on WhatsApp for future reference?"');
  }
  nextAttemptTips.push(levelInfo.closingAdvice);

  const talkListenRatio = computeTalkListenRatio(transcript);
  const timestampedHighlights = buildHighlights(transcript, scenario);

  const politeFeedbackText = `Thank you for completing this ${scenario.personaLabel} mock call as a ${levelInfo.label}. ${strengths[0]} On your next attempt, focus gently on one small upgrade: ${nextAttemptTips[0]} ${scoreFormula}${skillBreakdown.objection_note ? ' ' + skillBreakdown.objection_note : ''}`;

  return {
    autoScore,
    branchScore: {
      pitchDelivery,
      toneHandling,
      requirementCapture,
      objectionConversion,
    },
    aiFeedback: politeFeedbackText,
    scoringMode: 'rule_based',
    auditFeedback: {
      skillBreakdownJson: skillBreakdown,
      timestampedHighlightsJson: timestampedHighlights,
      strengthsJson: strengths,
      politeFeedbackText,
      nextAttemptTipsJson: nextAttemptTips.slice(0, 4),
      talkListenRatio,
    },
  };
}

const LLM_TIMEOUT_MS = Number(process.env.LLM_TIMEOUT_MS) || 12000;
let cachedGroqModel = null;

async function discoverGroqChatModel(apiKey) {
  if (cachedGroqModel) return cachedGroqModel;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const resp = await fetch('https://api.groq.com/openai/v1/models', {
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: controller.signal,
    });
    if (!resp.ok) return null;
    const data = await resp.json();
    const ids = (data.data || [])
      .map((m) => String(m.id || ''))
      .filter(
        (id) =>
          id &&
          !/whisper|tts|playai|guard|embed|moderation|orpheus|safeguard|prompt-guard/i.test(id)
      );
    if (ids.length === 0) return null;
    const preferred =
      ids.find((id) => /llama/i.test(id)) ||
      ids.find((id) => /gpt-oss|qwen|gemma|mixtral|deepseek/i.test(id)) ||
      ids[0];
    cachedGroqModel = preferred;
    console.log(`[aiPitchService] Auto-selected active Groq model: ${preferred}`);
    return preferred;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function extractJsonObject(raw) {
  const cleaned = String(raw || '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  return JSON.parse(cleaned);
}

async function fetchLlmOnce({ url, apiKey, model, systemPrompt, userPrompt, jsonMode = false }) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), LLM_TIMEOUT_MS);
  try {
    const body = {
      model,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      temperature: jsonMode ? 0.2 : 0.7,
      max_tokens: jsonMode ? 650 : 180,
      ...(jsonMode ? { response_format: { type: 'json_object' } } : {}),
    };
    const resp = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!resp.ok) {
      const errText = await resp.text().catch(() => '');
      const err = new Error(`LLM HTTP ${resp.status}: ${errText.slice(0, 200)}`);
      err.status = resp.status;
      throw err;
    }
    const data = await resp.json();
    return data.choices?.[0]?.message?.content?.trim() || '';
  } finally {
    clearTimeout(timer);
  }
}

async function callOpenAiCompatible(opts) {
  const effectiveModel = opts.provider === 'groq' && cachedGroqModel ? cachedGroqModel : opts.model;
  try {
    return await fetchLlmOnce({ ...opts, model: effectiveModel });
  } catch (err) {
    const isGroqModelError =
      opts.provider === 'groq' &&
      (err.status === 400 || err.status === 404) &&
      /model/i.test(err.message || '');
    if (isGroqModelError) {
      cachedGroqModel = null;
      const discovered = await discoverGroqChatModel(opts.apiKey);
      if (discovered && discovered !== effectiveModel) {
        return await fetchLlmOnce({ ...opts, model: discovered });
      }
    }
    throw err;
  }
}

function getLlmConfig() {
  if (process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY.trim()) {
    return {
      provider: 'openai',
      url: 'https://api.openai.com/v1/chat/completions',
      apiKey: process.env.OPENAI_API_KEY.trim(),
      model: (process.env.OPENAI_MODEL || 'gpt-4o-mini').trim(),
    };
  }
  if (process.env.GROQ_API_KEY && process.env.GROQ_API_KEY.trim()) {
    return {
      provider: 'groq',
      url: 'https://api.groq.com/openai/v1/chat/completions',
      apiKey: process.env.GROQ_API_KEY.trim(),
      model: (process.env.GROQ_MODEL || 'llama-3.1-8b-instant').trim(),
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
    } catch (err) {
      console.warn(`[aiPitchService] ${llm.provider} reply fallback:`, err.message);
      // fall back gracefully to rule engine
    }
  }
  return {
    reply: ruleBasedReply({ scenario, traineeMessage, turnNumber }),
    mode: 'rule_based',
  };
}

async function scorePitchAttempt({ scenario, transcript, traineeSkillLevel = 'fresher_bde' }) {
  const llm = getLlmConfig();
  if (llm && (transcript || []).some((t) => t.speaker === 'trainee')) {
    try {
      const fullLog = transcript
        .map((t) => `[${t.timestampSec || 0}s] ${t.speaker === 'trainee' ? 'BDE' : 'Client'}: ${t.text}`)
        .join('\n');
      const levelInfo = skillLevelGuidance(traineeSkillLevel);
      const systemPrompt = `You are a polite, encouraging, coaching-first AI Pitch Auditor for Akshara Enterprises (${scenario.brand}).
Trainee Experience Level: ${levelInfo.label}
Persona: ${scenario.personaLabel} (${scenario.whatItTests})
SOP: ${scenario.sopReference}
Always start with what the employee did well before gently suggesting improvements. Never sound harsh or robotic.
Return strictly JSON with keys:
- "pitchDelivery" (0-25), "toneHandling" (0-25), "requirementCapture" (0-25), "objectionConversion" (0-25)
- "skill_breakdown": { "clarity": 0-100, "tone": 0-100, "discovery": 0-100, "objection_handling": 0-100, "sop_accuracy": 0-100 }
- "strengths": string[] (2-3 encouraging strengths)
- "polite_feedback_summary": string (warm, respectful 2-3 sentence coaching summary tailored to ${levelInfo.label})
- "next_attempt_tips": string[] (2-3 actionable tips with suggested phrasing)`;
      const raw = await callOpenAiCompatible({
        ...llm,
        systemPrompt,
        userPrompt: fullLog,
        jsonMode: true,
      });
      const parsed = extractJsonObject(raw);
      const pd = Math.max(0, Math.min(25, Number(parsed.pitchDelivery) || 0));
      const th = Math.max(0, Math.min(25, Number(parsed.toneHandling) || 0));
      const rc = Math.max(0, Math.min(25, Number(parsed.requirementCapture) || 0));
      const oc = Math.max(0, Math.min(25, Number(parsed.objectionConversion) || 0));
      const sb = parsed.skill_breakdown || {};
      const politeFeedbackText = String(parsed.polite_feedback_summary || 'Great effort practicing! Review one small tip below before your next call.');
      return {
        autoScore: pd + th + rc + oc,
        branchScore: { pitchDelivery: pd, toneHandling: th, requirementCapture: rc, objectionConversion: oc },
        aiFeedback: politeFeedbackText,
        scoringMode: llm.provider,
        auditFeedback: {
          skillBreakdownJson: {
            clarity: Math.max(0, Math.min(100, Number(sb.clarity) || pd * 4)),
            tone: Math.max(0, Math.min(100, Number(sb.tone) || th * 4)),
            discovery: Math.max(0, Math.min(100, Number(sb.discovery) || rc * 4)),
            objection_handling: Math.max(0, Math.min(100, Number(sb.objection_handling) || oc * 4)),
            sop_accuracy: Math.max(0, Math.min(100, Number(sb.sop_accuracy) || Math.round((pd + rc) * 2))),
          },
          timestampedHighlightsJson: buildHighlights(transcript, scenario),
          strengthsJson: Array.isArray(parsed.strengths) && parsed.strengths.length ? parsed.strengths : ['Showed initiative by completing the mock call.'],
          politeFeedbackText,
          nextAttemptTipsJson: Array.isArray(parsed.next_attempt_tips) && parsed.next_attempt_tips.length ? parsed.next_attempt_tips : [levelInfo.closingAdvice],
          talkListenRatio: computeTalkListenRatio(transcript),
        },
      };
    } catch (err) {
      console.warn(`[aiPitchService] ${llm.provider} scoring fallback:`, err.message);
      // fall back gracefully to rule-based scoring
    }
  }
  return ruleBasedScore({ scenario, transcript, traineeSkillLevel });
}

module.exports = { generateClientReply, scorePitchAttempt, getLlmConfig };
