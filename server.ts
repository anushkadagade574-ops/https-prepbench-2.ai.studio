import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import nodemailer from 'nodemailer';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

const ALLOWED_LEVELS = new Set(['Junior', 'Mid-Level', 'Senior', 'Staff']);
const ALLOWED_FOCUS = new Set(['Mixed', 'Fundamentals', 'Deep Dive', 'Scenario']);
const ALLOWED_CATEGORIES = new Set(['Conceptual', 'Coding', 'System Design', 'Debugging']);

const GEMINI_MODEL = 'gemini-helium';

let cachedAi: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY_MISSING');
  }
  if (!cachedAi) {
    cachedAi = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return cachedAi;
}

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isValidEmail(email: string): boolean {
  if (email.length > 254) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return '***';
  const visible = local.length <= 2 ? local.slice(0, 1) : local.slice(0, 2);
  return `${visible}***@${domain}`;
}

function getSmtpConfig() {
  const host = (process.env.SMTP_HOST || 'smtp.gmail.com').trim();
  const rawPort = Number(process.env.SMTP_PORT || '465');
  const port = Number.isFinite(rawPort) && rawPort > 0 && rawPort <= 65535 ? rawPort : 465;
  const user = (process.env.SMTP_USER || '').trim();
  const pass = (process.env.SMTP_APP_PASSWORD || '').trim();
  const fromName = (process.env.SMTP_FROM_NAME || 'PrepBench Interview Studio').trim().slice(0, 80);

  return {
    configured: Boolean(user && pass),
    host,
    port,
    secure: port === 465,
    user,
    pass,
    fromName,
  };
}

function handleGeminiError(error: unknown, res: express.Response) {
  if (error instanceof Error && error.message === 'GEMINI_API_KEY_MISSING') {
    return res.status(500).json({
      error: 'Gemini API key is not configured. Add GEMINI_API_KEY in Settings > Secrets and try again.',
    });
  }

  const errObj = error as { status?: number; message?: string; code?: string } | null;
  const status = typeof errObj?.status === 'number' ? errObj.status : 500;
  const rawMessage = errObj?.message || 'Unexpected error calling Gemini API.';

  if (status === 400 || status === 403 || /API_KEY_INVALID|PERMISSION_DENIED/i.test(rawMessage)) {
    return res.status(403).json({
      error: 'Unable to authenticate with Gemini API. Please check your GEMINI_API_KEY in Settings > Secrets.',
    });
  }

  if (status === 429 || /RESOURCE_EXHAUSTED|quota/i.test(rawMessage)) {
    return res.status(429).json({
      error: 'Gemini API rate limit or quota reached. Wait briefly or check your billing tier in Settings > Secrets.',
    });
  }

  console.error('Gemini API error:', rawMessage);
  return res.status(502).json({
    error: 'The question generator encountered an upstream error. Please try again.',
  });
}

function extractJsonText(rawText: string | undefined): string {
  if (!rawText) return '';
  const trimmed = rawText.trim();
  if (trimmed.startsWith('```')) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/, '')
      .trim();
  }
  return trimmed;
}

interface EmailQuestionInput {
  number: number;
  category: string;
  difficulty: string;
  estimatedMinutes: number;
  question: string;
  codeSnippet?: string;
  keyPoints: string[];
  modelAnswer: string;
  followUp: string;
  userAnswer?: string;
  evaluation?: {
    rating: string;
    summary: string;
  };
}

interface EmailOptionsInput {
  includeAnswers: boolean;
  includeKeyPoints: boolean;
  includeFollowUps: boolean;
  includePracticeWork: boolean;
}

function buildEmailContent(
  topic: string,
  level: string,
  focus: string,
  summary: string,
  questions: EmailQuestionInput[],
  options: EmailOptionsInput
) {
  const safeTopic = escapeHtml(topic);
  const safeLevel = escapeHtml(level);
  const safeFocus = escapeHtml(focus);
  const safeSummary = escapeHtml(summary);

  const textLines: string[] = [
    `${topic} — Technical Interview Prep`,
    `${level} | ${focus} | ${questions.length} questions`,
    '',
  ];
  if (summary) {
    textLines.push(summary, '');
  }
  textLines.push('----------------------------------------', '');

  const htmlQuestions = questions
    .map((q) => {
      textLines.push(`Q${q.number}. ${q.question}`);
      textLines.push(`[${q.category} | ${q.difficulty} | ~${q.estimatedMinutes} min]`);
      if (q.codeSnippet) {
        textLines.push('', q.codeSnippet);
      }
      if (options.includeKeyPoints && q.keyPoints.length > 0) {
        textLines.push('', 'Key Points:');
        for (const p of q.keyPoints) textLines.push(`  - ${p}`);
      }
      if (options.includeAnswers) {
        textLines.push('', 'Model Answer:', q.modelAnswer);
      }
      if (options.includeFollowUps && q.followUp) {
        textLines.push('', `Follow-Up Probe: ${q.followUp}`);
      }
      if (options.includePracticeWork && q.userAnswer?.trim()) {
        textLines.push('', 'Your Practice Answer:', q.userAnswer.trim());
        if (q.evaluation) {
          textLines.push(`Review (${q.evaluation.rating}): ${q.evaluation.summary}`);
        }
      }
      textLines.push('', '----------------------------------------', '');

      const codeBlock = q.codeSnippet
        ? `<pre style="background:#F2F4F7;border:1px solid #E4E7EC;border-radius:6px;padding:12px;font-family:'JetBrains Mono',Menlo,monospace;font-size:12px;line-height:1.5;overflow-x:auto;color:#101828;white-space:pre-wrap;margin:12px 0 0;">${escapeHtml(q.codeSnippet)}</pre>`
        : '';

      const keyPointsBlock =
        options.includeKeyPoints && q.keyPoints.length > 0
          ? `<div style="margin-top:14px;">
              <div style="font-size:12px;font-weight:600;color:#475467;margin-bottom:6px;">Key points to cover</div>
              <ul style="margin:0;padding-left:18px;color:#344054;font-size:14px;line-height:1.55;">
                ${q.keyPoints.map((pt) => `<li style="margin-bottom:3px;">${escapeHtml(pt)}</li>`).join('')}
              </ul>
            </div>`
          : '';

      const answerBlock = options.includeAnswers
        ? `<div style="margin-top:14px;padding:14px;background:#F7F8FA;border:1px solid #E4E7EC;border-radius:6px;">
            <div style="font-size:12px;font-weight:600;color:#1D4ED8;margin-bottom:6px;">Model answer</div>
            <div style="font-size:14px;line-height:1.6;color:#101828;white-space:pre-wrap;">${escapeHtml(q.modelAnswer)}</div>
          </div>`
        : '';

      const followUpBlock =
        options.includeFollowUps && q.followUp
          ? `<div style="margin-top:12px;font-size:13px;color:#475467;line-height:1.5;">
              <strong style="color:#101828;">Follow-up probe:</strong> ${escapeHtml(q.followUp)}
            </div>`
          : '';

      const practiceBlock =
        options.includePracticeWork && q.userAnswer?.trim()
          ? `<div style="margin-top:12px;padding:12px;background:#EFF6FF;border:1px solid #BFDBFE;border-radius:6px;">
              <div style="font-size:12px;font-weight:600;color:#1E40AF;margin-bottom:4px;">Your practice response${q.evaluation ? ` · ${escapeHtml(q.evaluation.rating)}` : ''}</div>
              <div style="font-size:13px;line-height:1.55;color:#1E293B;white-space:pre-wrap;">${escapeHtml(q.userAnswer.trim())}</div>
              ${q.evaluation ? `<div style="margin-top:8px;font-size:13px;color:#334155;"><strong>Feedback:</strong> ${escapeHtml(q.evaluation.summary)}</div>` : ''}
            </div>`
          : '';

      return `<div style="padding:20px 0;border-bottom:1px solid #E4E7EC;">
        <div style="font-size:12px;color:#667085;margin-bottom:6px;">
          Question ${escapeHtml(q.number)} &middot; ${escapeHtml(q.category)} &middot; ${escapeHtml(q.difficulty)} &middot; ~${escapeHtml(q.estimatedMinutes)} min
        </div>
        <h2 style="margin:0;font-size:17px;line-height:1.4;color:#101828;font-weight:600;">${escapeHtml(q.question)}</h2>
        ${codeBlock}
        ${keyPointsBlock}
        ${answerBlock}
        ${followUpBlock}
        ${practiceBlock}
      </div>`;
    })
    .join('');

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>${safeTopic} — Interview Prep</title>
  </head>
  <body style="margin:0;padding:24px 12px;background:#F7F8FA;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#101828;">
    <div style="max-width:680px;margin:0 auto;background:#FFFFFF;border:1px solid #E4E7EC;border-radius:10px;padding:28px 32px;">
      <div style="font-size:13px;font-weight:700;color:#1D4ED8;letter-spacing:-0.01em;margin-bottom:12px;">PrepBench</div>
      <h1 style="margin:0;font-size:24px;line-height:1.25;color:#101828;font-weight:700;">${safeTopic}</h1>
      <div style="margin-top:8px;font-size:13px;color:#667085;">
        ${safeLevel} &middot; ${safeFocus} &middot; ${escapeHtml(questions.length)} questions
      </div>
      ${safeSummary ? `<p style="margin:14px 0 0;font-size:14px;line-height:1.6;color:#475467;">${safeSummary}</p>` : ''}
      <div style="margin-top:20px;border-top:1px solid #E4E7EC;">
        ${htmlQuestions}
      </div>
      <div style="margin-top:20px;font-size:12px;color:#667085;text-align:center;">
        Generated with PrepBench Technical Interview Studio
      </div>
    </div>
  </body>
</html>`;

  return { html, text: textLines.join('\n').trim() };
}

const app = express();
app.use(express.json({ limit: '1mb' }));

app.post('/api/generate-questions', async (req, res) => {
  try {
    const rawTopic = typeof req.body?.topic === 'string' ? req.body.topic.trim() : '';
    const rawLevel = typeof req.body?.level === 'string' ? req.body.level.trim() : 'Mid-Level';
    const rawFocus = typeof req.body?.focus === 'string' ? req.body.focus.trim() : 'Mixed';
    const rawCount = Number(req.body?.count);
    const rawCategories = Array.isArray(req.body?.categories) ? req.body.categories : [];
    const rawNotes = typeof req.body?.notes === 'string' ? req.body.notes.trim() : '';

    if (!rawTopic || rawTopic.length < 2 || rawTopic.length > 140) {
      return res.status(400).json({
        error: 'Please enter a technical topic between 2 and 140 characters.',
      });
    }

    const level = ALLOWED_LEVELS.has(rawLevel) ? rawLevel : 'Mid-Level';
    const focus = ALLOWED_FOCUS.has(rawFocus) ? rawFocus : 'Mixed';
    const count = Number.isInteger(rawCount) ? Math.min(Math.max(rawCount, 3), 12) : 6;
    const validCategories = rawCategories
      .filter((c: unknown): c is string => typeof c === 'string' && ALLOWED_CATEGORIES.has(c))
      .slice(0, 4);
    const categories =
      validCategories.length > 0 ? validCategories : ['Conceptual', 'Coding', 'System Design', 'Debugging'];
    const notes = rawNotes.slice(0, 500);

    const ai = getGeminiClient();

    const promptParts = [
      `Generate ${count} realistic, high-signal technical interview questions for the topic: "${rawTopic}".`,
      `Target candidate seniority: ${level}.`,
      `Session focus: ${focus}.`,
      `Question categories to draw from: ${categories.join(', ')}.`,
      notes ? `Additional context from candidate/interviewer: ${notes}` : '',
      'For each question, provide:',
      '- category (one of the requested categories)',
      '- difficulty (Core, Intermediate, or Advanced calibrated to the target seniority)',
      '- estimatedMinutes (integer between 3 and 15)',
      '- question (clear, direct interview question as a senior engineer would ask it)',
      '- codeSnippet (optional concise code block ONLY when the question benefits from inspecting/debugging/completing code; otherwise empty string)',
      '- keyPoints (3 to 5 concise concepts a strong answer should cover)',
      '- modelAnswer (thorough, practical, well-structured answer in plain readable paragraphs — no excessive markdown fluff)',
      '- followUp (one realistic follow-up probe the interviewer would ask next)',
      'Also include a concise 1-2 sentence summary describing what this question set tests.',
    ].filter(Boolean);

    const interaction = await ai.interactions.create({
      model: GEMINI_MODEL,
      system_instruction:
        'You are a principal software engineer and technical hiring bar-raiser. Generate crisp, realistic, practical interview questions and accurate, deeply informative model answers. Avoid trivia or vague buzzwords.',
      input: promptParts.join('\n'),
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            summary: { type: 'string' },
            questions: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  category: {
                    type: 'string',
                    enum: ['Conceptual', 'Coding', 'System Design', 'Debugging'],
                  },
                  difficulty: {
                    type: 'string',
                    enum: ['Core', 'Intermediate', 'Advanced'],
                  },
                  estimatedMinutes: { type: 'integer' },
                  question: { type: 'string' },
                  codeSnippet: { type: 'string' },
                  keyPoints: {
                    type: 'array',
                    items: { type: 'string' },
                  },
                  modelAnswer: { type: 'string' },
                  followUp: { type: 'string' },
                },
                required: [
                  'category',
                  'difficulty',
                  'estimatedMinutes',
                  'question',
                  'keyPoints',
                  'modelAnswer',
                  'followUp',
                ],
              },
            },
          },
          required: ['summary', 'questions'],
        },
      },
    });

    const jsonText = extractJsonText(interaction.output_text);
    if (!jsonText) {
      return res.status(502).json({ error: 'Gemini returned an empty response. Please try again.' });
    }

    const parsed = JSON.parse(jsonText) as {
      summary?: string;
      questions?: Array<{
        category?: string;
        difficulty?: string;
        estimatedMinutes?: number;
        question?: string;
        codeSnippet?: string;
        keyPoints?: string[];
        modelAnswer?: string;
        followUp?: string;
      }>;
    };

    if (!Array.isArray(parsed.questions) || parsed.questions.length === 0) {
      return res.status(502).json({ error: 'Could not generate structured questions. Please try again.' });
    }

    const stamp = Date.now();
    const formattedQuestions = parsed.questions.map((item, idx) => ({
      id: `q-${stamp}-${idx + 1}`,
      number: idx + 1,
      category: ALLOWED_CATEGORIES.has(item.category || '') ? item.category : categories[0],
      difficulty:
        item.difficulty === 'Core' || item.difficulty === 'Intermediate' || item.difficulty === 'Advanced'
          ? item.difficulty
          : 'Intermediate',
      estimatedMinutes:
        typeof item.estimatedMinutes === 'number' && item.estimatedMinutes >= 1 && item.estimatedMinutes <= 60
          ? Math.round(item.estimatedMinutes)
          : 5,
      question: String(item.question || '').trim(),
      codeSnippet: item.codeSnippet && item.codeSnippet.trim() ? item.codeSnippet.trim() : undefined,
      keyPoints: Array.isArray(item.keyPoints)
        ? item.keyPoints.map((pt) => String(pt).trim()).filter(Boolean).slice(0, 6)
        : [],
      modelAnswer: String(item.modelAnswer || '').trim(),
      followUp: String(item.followUp || '').trim(),
    }));

    return res.json({
      topic: rawTopic,
      level,
      focus,
      categories,
      summary: String(parsed.summary || '').trim(),
      questions: formattedQuestions,
    });
  } catch (error) {
    return handleGeminiError(error, res);
  }
});

app.post('/api/evaluate-answer', async (req, res) => {
  try {
    const topic = typeof req.body?.topic === 'string' ? req.body.topic.trim().slice(0, 140) : '';
    const level = ALLOWED_LEVELS.has(req.body?.level) ? req.body.level : 'Mid-Level';
    const question = typeof req.body?.question === 'string' ? req.body.question.trim().slice(0, 1500) : '';
    const modelAnswer = typeof req.body?.modelAnswer === 'string' ? req.body.modelAnswer.trim().slice(0, 4000) : '';
    const userAnswer = typeof req.body?.userAnswer === 'string' ? req.body.userAnswer.trim().slice(0, 5000) : '';

    if (!question || !userAnswer || userAnswer.length < 10) {
      return res.status(400).json({
        error: 'Please write at least a short answer (10+ characters) before requesting feedback.',
      });
    }

    const ai = getGeminiClient();

    const interaction = await ai.interactions.create({
      model: GEMINI_MODEL,
      system_instruction:
        'You are a supportive yet rigorous senior technical interviewer evaluating a candidate response. Be specific, fair, and actionable. Judge against the target seniority level.',
      input: [
        `Topic: ${topic || 'Technical Engineering'}`,
        `Target Seniority: ${level}`,
        `Interview Question: ${question}`,
        modelAnswer ? `Reference Model Answer: ${modelAnswer}` : '',
        `Candidate's Answer: ${userAnswer}`,
        '',
        'Evaluate the candidate answer honestly and constructively. Choose rating: Strong, Solid, or Developing.',
      ]
        .filter(Boolean)
        .join('\n'),
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            rating: { type: 'string', enum: ['Strong', 'Solid', 'Developing'] },
            summary: { type: 'string' },
            strengths: { type: 'array', items: { type: 'string' } },
            improvements: { type: 'array', items: { type: 'string' } },
            refinedAnswer: { type: 'string' },
          },
          required: ['rating', 'summary', 'strengths', 'improvements', 'refinedAnswer'],
        },
      },
    });

    const jsonText = extractJsonText(interaction.output_text);
    if (!jsonText) {
      return res.status(502).json({ error: 'Gemini returned an empty evaluation. Please try again.' });
    }

    const parsed = JSON.parse(jsonText) as {
      rating?: string;
      summary?: string;
      strengths?: string[];
      improvements?: string[];
      refinedAnswer?: string;
    };

    return res.json({
      rating:
        parsed.rating === 'Strong' || parsed.rating === 'Solid' || parsed.rating === 'Developing'
          ? parsed.rating
          : 'Solid',
      summary: String(parsed.summary || '').trim(),
      strengths: Array.isArray(parsed.strengths)
        ? parsed.strengths.map((s) => String(s).trim()).filter(Boolean).slice(0, 5)
        : [],
      improvements: Array.isArray(parsed.improvements)
        ? parsed.improvements.map((s) => String(s).trim()).filter(Boolean).slice(0, 5)
        : [],
      refinedAnswer: String(parsed.refinedAnswer || '').trim(),
      evaluatedAt: new Date().toISOString(),
    });
  } catch (error) {
    return handleGeminiError(error, res);
  }
});

app.get('/api/email/status', (_req, res) => {
  const smtp = getSmtpConfig();
  return res.json({
    configured: smtp.configured,
    provider: 'Google Gmail SMTP',
    host: smtp.host,
    port: smtp.port,
    senderHint: smtp.configured ? maskEmail(smtp.user) : null,
  });
});

app.post('/api/send-email', async (req, res) => {
  try {
    const smtp = getSmtpConfig();
    if (!smtp.configured) {
      return res.status(503).json({
        error:
          'Google Gmail SMTP is not configured on the server yet. Add SMTP_USER and SMTP_APP_PASSWORD in Settings > Secrets to enable direct email delivery.',
        code: 'SMTP_NOT_CONFIGURED',
      });
    }

    const recipient = typeof req.body?.to === 'string' ? req.body.to.trim() : '';
    if (!isValidEmail(recipient)) {
      return res.status(400).json({ error: 'Please enter a valid recipient email address.' });
    }

    const set = req.body?.questionSet;
    if (!set || typeof set !== 'object' || !Array.isArray(set.questions) || set.questions.length === 0) {
      return res.status(400).json({ error: 'A valid question set is required to send an email.' });
    }

    const topic = String(set.topic || 'Technical Interview Prep').trim().slice(0, 140);
    const level = String(set.level || 'Mid-Level').trim().slice(0, 40);
    const focus = String(set.focus || 'Mixed').trim().slice(0, 40);
    const summary = String(set.summary || '').trim().slice(0, 600);

    const questions: EmailQuestionInput[] = set.questions.slice(0, 20).map((q: Record<string, unknown>, idx: number) => ({
      number: Number.isInteger(q.number) ? Number(q.number) : idx + 1,
      category: String(q.category || 'Conceptual').slice(0, 40),
      difficulty: String(q.difficulty || 'Intermediate').slice(0, 30),
      estimatedMinutes: Number(q.estimatedMinutes) || 5,
      question: String(q.question || '').slice(0, 2000),
      codeSnippet: typeof q.codeSnippet === 'string' ? q.codeSnippet.slice(0, 3000) : undefined,
      keyPoints: Array.isArray(q.keyPoints)
        ? q.keyPoints.slice(0, 8).map((p) => String(p).slice(0, 300))
        : [],
      modelAnswer: String(q.modelAnswer || '').slice(0, 6000),
      followUp: String(q.followUp || '').slice(0, 1000),
      userAnswer: typeof q.userAnswer === 'string' ? q.userAnswer.slice(0, 5000) : undefined,
      evaluation:
        q.evaluation && typeof q.evaluation === 'object'
          ? {
              rating: String((q.evaluation as Record<string, unknown>).rating || '').slice(0, 30),
              summary: String((q.evaluation as Record<string, unknown>).summary || '').slice(0, 1000),
            }
          : undefined,
    }));

    const options: EmailOptionsInput = {
      includeAnswers: req.body?.options?.includeAnswers !== false,
      includeKeyPoints: req.body?.options?.includeKeyPoints !== false,
      includeFollowUps: req.body?.options?.includeFollowUps !== false,
      includePracticeWork: Boolean(req.body?.options?.includePracticeWork),
    };

    const customSubject = typeof req.body?.subject === 'string' ? req.body.subject.trim().slice(0, 180) : '';
    const subject = (customSubject || `Interview Prep: ${topic} (${level})`).replace(/[\r\n]+/g, ' ');

    const { html, text } = buildEmailContent(topic, level, focus, summary, questions, options);

    const transporter = nodemailer.createTransport({
      host: smtp.host,
      port: smtp.port,
      secure: smtp.secure,
      auth: {
        user: smtp.user,
        pass: smtp.pass,
      },
    });

    const info = await transporter.sendMail({
      from: `"${smtp.fromName.replace(/["\r\n]/g, '')}" <${smtp.user}>`,
      to: recipient,
      subject,
      text,
      html,
    });

    return res.json({
      sent: true,
      recipient,
      messageId: info.messageId,
      sentAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error('SMTP send error:', error instanceof Error ? error.message : 'Unknown error');
    return res.status(502).json({
      error:
        'Failed to deliver email through Google Gmail SMTP. Verify that SMTP_USER is your Gmail address and SMTP_APP_PASSWORD is a valid 16-character Google App Password.',
    });
  }
});

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PrepBench server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
