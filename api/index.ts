import 'dotenv/config';
import express, { type Express, type Request, type Response } from 'express';
import dns from 'dns/promises';
import net from 'net';
import path from 'path';
import { GoogleGenAI, Type } from '@google/genai';
import { extractText } from 'unpdf';

const MAX_PDF_BYTES = 5 * 1024 * 1024; // 5MB

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured. Add it in your deployment environment variables or Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isPrivateOrBlockedIp(ip: string): boolean {
  const normalized = ip.toLowerCase();
  if (normalized === '::1' || normalized === '::' || normalized === '0.0.0.0') {
    return true;
  }
  if (normalized.startsWith('::ffff:')) {
    return isPrivateOrBlockedIp(normalized.slice(7));
  }
  if (net.isIPv6(normalized)) {
    // Link-local (fe80::/10) or unique local (fc00::/7)
    if (
      normalized.startsWith('fe8') ||
      normalized.startsWith('fe9') ||
      normalized.startsWith('fea') ||
      normalized.startsWith('feb') ||
      normalized.startsWith('fc') ||
      normalized.startsWith('fd')
    ) {
      return true;
    }
    return false;
  }
  if (net.isIPv4(normalized)) {
    const parts = normalized.split('.').map(Number);
    if (parts.length !== 4 || parts.some((p) => Number.isNaN(p))) return true;
    const [a, b] = parts;
    if (a === 10) return true;
    if (a === 127) return true;
    if (a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
    if (a >= 224) return true; // Multicast / reserved
    return false;
  }
  return true;
}

async function assertSafePublicUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('Invalid URL format.');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only http:// and https:// URLs are permitted.');
  }
  if (parsed.username || parsed.password) {
    throw new Error('URLs with embedded credentials are not permitted.');
  }
  const hostname = parsed.hostname.toLowerCase();
  if (
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal') ||
    hostname === 'metadata.google.internal'
  ) {
    throw new Error('Private or internal hostnames are blocked.');
  }
  if (net.isIP(hostname) && isPrivateOrBlockedIp(hostname)) {
    throw new Error('Private or loopback IP addresses are blocked.');
  }
  const records = await dns.lookup(hostname, { all: true });
  if (!records || records.length === 0) {
    throw new Error('Unable to resolve target hostname.');
  }
  for (const rec of records) {
    if (isPrivateOrBlockedIp(rec.address)) {
      throw new Error('Target host resolves to a restricted network address.');
    }
  }
  return parsed;
}

function htmlToCleanMarkdown(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<(h1|h2|h3|h4|p|li|br|div|section|article)[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, 15000);
}

export function createApiApp(): Express {
  const app = express();
  app.use(express.json({ limit: '8mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, timestamp: new Date().toISOString() });
  });

  // PDF Resume Upload & Text Extraction (unpdf)
  app.post('/api/resumes/upload', async (req: Request, res: Response) => {
    try {
      const { fileName, versionCode, base64Pdf } = req.body as {
        fileName?: string;
        versionCode?: string;
        base64Pdf?: string;
      };

      if (!fileName || !versionCode || !base64Pdf) {
        res.status(400).json({ error: 'fileName, versionCode, and base64Pdf are required.' });
        return;
      }

      const cleanBase64 = base64Pdf.replace(/^data:application\/pdf;base64,/i, '').trim();
      const buffer = Buffer.from(cleanBase64, 'base64');

      if (buffer.byteLength === 0 || buffer.byteLength > MAX_PDF_BYTES) {
        res.status(400).json({ error: 'PDF file must be between 1 byte and 5MB.' });
        return;
      }

      // Verify PDF magic bytes (%PDF-)
      const magic = buffer.subarray(0, 5).toString('ascii');
      if (magic !== '%PDF-') {
        res.status(400).json({ error: 'Uploaded file is not a valid PDF document.' });
        return;
      }

      const safeFileName = path
        .basename(fileName)
        .replace(/[^a-zA-Z0-9._-]/g, '_')
        .slice(0, 140);
      const safeVersionCode = versionCode
        .trim()
        .replace(/[^a-zA-Z0-9._-]/g, '_')
        .slice(0, 64);

      const { text } = await extractText(new Uint8Array(buffer), { mergePages: true });
      const extractedText = (Array.isArray(text) ? text.join('\n') : String(text || ''))
        .replace(/\s+\n/g, '\n')
        .trim()
        .slice(0, 28000);

      res.json({
        versionCode: safeVersionCode,
        fileName: safeFileName,
        storagePath: `/vault/resumes/${Date.now()}_${safeFileName}`,
        extractedText:
          extractedText ||
          'PDF parsed successfully, but no selectable text layer was detected. You may paste text manually.',
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to parse PDF resume.';
      res.status(500).json({ error: message });
    }
  });

  // Job Description URL Archiver (SSRF-hardened, optional Firecrawl)
  app.post('/api/archive-posting', async (req: Request, res: Response) => {
    try {
      const { url } = req.body as { url?: string };
      if (!url || typeof url !== 'string') {
        res.status(400).json({ error: 'A valid http(s) URL is required.' });
        return;
      }

      const safeUrl = await assertSafePublicUrl(url.trim());
      const firecrawlKey = process.env.FIRECRAWL_API_KEY;

      if (firecrawlKey && firecrawlKey !== 'MY_FIRECRAWL_API_KEY') {
        const fcRes = await fetch('https://api.firecrawl.dev/v1/scrape', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${firecrawlKey}`,
          },
          body: JSON.stringify({ url: safeUrl.toString(), formats: ['markdown'] }),
          signal: AbortSignal.timeout(10000),
        });
        if (fcRes.ok) {
          const fcData = (await fcRes.json()) as { data?: { markdown?: string } };
          const md = fcData?.data?.markdown?.trim();
          if (md) {
            res.json({
              snapshot: md.slice(0, 18000),
              source: 'firecrawl',
              archivedAt: new Date().toISOString(),
            });
            return;
          }
        }
      }

      const response = await fetch(safeUrl.toString(), {
        method: 'GET',
        redirect: 'manual',
        headers: {
          'User-Agent': 'CadenceTrackerArchiver/1.0',
          Accept: 'text/html,text/plain;q=0.9',
        },
        signal: AbortSignal.timeout(8000),
      });

      if (response.status >= 300 && response.status < 400) {
        res.status(422).json({
          error:
            'The posting URL redirected to another host. Open the final job page URL directly and paste it to archive safely.',
        });
        return;
      }

      if (!response.ok) {
        res.status(422).json({
          error: `Could not fetch posting (HTTP ${response.status}). Copy and paste the job description manually.`,
        });
        return;
      }

      const rawText = (await response.text()).slice(0, 250000);
      const snapshot = htmlToCleanMarkdown(rawText);

      if (!snapshot || snapshot.length < 40) {
        res.status(422).json({
          error: 'Target page returned minimal readable text (likely client-rendered). Paste the job description manually.',
        });
        return;
      }

      res.json({
        snapshot,
        source: 'direct-archive',
        archivedAt: new Date().toISOString(),
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unable to archive posting URL.';
      res.status(400).json({ error: message });
    }
  });

  // AI ATS Resume Alignment & Keyword Match
  app.post('/api/ai/resume-match', async (req: Request, res: Response) => {
    try {
      const { companyName, positionTitle, skillCluster, jobDescription, resumeText, resumeVersionCode } =
        req.body as {
          companyName?: string;
          positionTitle?: string;
          skillCluster?: string;
          jobDescription?: string;
          resumeText?: string;
          resumeVersionCode?: string;
        };

      if (!companyName || !positionTitle) {
        res.status(400).json({ error: 'companyName and positionTitle are required.' });
        return;
      }

      const ai = getGeminiClient();
      const prompt = [
        `Evaluate technical resume alignment for an engineering internship candidate.`,
        `Target Employer: ${companyName}`,
        `Role Title: ${positionTitle}`,
        `Domain Cluster: ${skillCluster || 'Software Engineering'}`,
        `Resume Version: ${resumeVersionCode || 'Uploaded CV'}`,
        '',
        `=== JOB DESCRIPTION SNAPSHOT ===`,
        (jobDescription || 'Infer standard engineering internship requirements from the company and role title.').slice(0, 12000),
        '',
        `=== CANDIDATE RESUME TEXT ===`,
        (resumeText || 'No resume text provided — highlight core expected competencies.').slice(0, 12000),
        '',
        `Score strictly from 0 to 100 based on keyword overlap, technical depth, and concrete quantified engineering outcomes.`,
      ].join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction:
            'You are an exacting Principal Software Engineer and technical ATS auditor. Return precise, actionable alignment metrics with zero fluff.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              atsMatchScore: {
                type: Type.INTEGER,
                description: 'Integer score from 0 to 100 estimating ATS & technical fit.',
              },
              matchedKeywords: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '6-10 technical keywords strongly matched in the resume.',
              },
              missingKeywords: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '4-8 high-signal technical keywords missing or under-emphasized.',
              },
              bulletSuggestions: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '3-4 rewritten quantified resume bullet points tailored to this role.',
              },
              tailoredCoverLetterParagraph: {
                type: Type.STRING,
                description: 'One high-signal 90-120 word technical value-proposition paragraph.',
              },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json({ result: parsed });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to run ATS resume match.';
      const status = message.includes('GEMINI_API_KEY') ? 503 : 500;
      res.status(status).json({ error: message });
    }
  });

  // Multi-Turn Principal Engineering Mock Interviewer
  app.post('/api/ai/mock-interview', async (req: Request, res: Response) => {
    try {
      const {
        companyName,
        positionTitle,
        employerTechFocus,
        jobDescription,
        resumeText,
        messages,
      } = req.body as {
        companyName?: string;
        positionTitle?: string;
        employerTechFocus?: string;
        jobDescription?: string;
        resumeText?: string;
        messages?: Array<{ role: 'user' | 'assistant'; content: string }>;
      };

      if (!companyName || !positionTitle) {
        res.status(400).json({ error: 'companyName and positionTitle are required.' });
        return;
      }

      const ai = getGeminiClient();
      const systemInstruction = [
        `You are a Principal Software Engineer at ${companyName} interviewing a candidate for the "${positionTitle}" internship.`,
        `Company Technical Focus: ${employerTechFocus || 'Production distributed systems and software engineering'}.`,
        `Job Description Context: ${(jobDescription || 'Standard internship engineering role').slice(0, 4000)}`,
        `Candidate Resume Context: ${(resumeText || 'CS Engineering undergraduate').slice(0, 4000)}`,
        `Interview Conduct Rules:`,
        `1. Ask ONE sharp, probing technical or systems design question at a time grounded in ${companyName}'s stack and the candidate's listed projects.`,
        `2. After each candidate answer, give a brief 2-sentence critique (what was strong + what trade-off or edge case was missed), then ask the next deeper follow-up question.`,
        `3. Keep responses concise (under 180 words), structured, and realistic—no generic cheerleading.`,
      ].join('\n');

      const history = Array.isArray(messages) ? messages.slice(-14) : [];
      const contents =
        history.length === 0
          ? `Begin the technical interview for ${positionTitle} at ${companyName}. Briefly introduce the interview scope in 1 sentence and ask Question 1.`
          : history.map((m) => ({
              role: m.role === 'assistant' ? 'model' : 'user',
              parts: [{ text: String(m.content || '').slice(0, 4000) }],
            }));

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents,
        config: {
          systemInstruction,
        },
      });

      res.json({ reply: (response.text ?? '').trim() });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Mock interview turn failed.';
      const status = message.includes('GEMINI_API_KEY') ? 503 : 500;
      res.status(status).json({ error: message });
    }
  });

  // Follow-Up Outreach Drafter + Stage-Triggered Interview Prep Brief
  app.post('/api/ai/prep-brief', async (req: Request, res: Response) => {
    try {
      const { mode, application, employerTechFocus, candidateName, candidateDegree, resumeText } =
        req.body as {
          mode?: 'follow-up' | 'stage-prep';
          application?: {
            companyName: string;
            positionTitle: string;
            lifecycleStatus: string;
            acquisitionChannel: string;
            primaryContactEmail?: string;
            notes?: string;
            jobDescriptionSnapshot?: string;
          };
          employerTechFocus?: string;
          candidateName?: string;
          candidateDegree?: string;
          resumeText?: string;
        };

      if (!mode || !application?.companyName || !application?.positionTitle) {
        res.status(400).json({ error: 'mode and application companyName/positionTitle are required.' });
        return;
      }

      const ai = getGeminiClient();
      const prompt =
        mode === 'follow-up'
          ? [
              `Draft a concise, high-signal follow-up email for an internship candidate:`,
              `Candidate: ${candidateName || 'Candidate'} (${candidateDegree || 'Computer Science & Engineering'})`,
              `Company: ${application.companyName}`,
              `Role: ${application.positionTitle}`,
              `Current Stage: ${application.lifecycleStatus}`,
              `Channel: ${application.acquisitionChannel}`,
              `Recipient Contact: ${application.primaryContactEmail || 'Talent Acquisition Team'}`,
              `Notes: ${application.notes || 'None'}`,
              `Return a crisp email subject line, a 3-paragraph email under 140 words referencing technical value, 3 key talking points, and 3 follow-up cadence steps.`,
            ].join('\n')
          : [
              `Generate a stage-triggered technical & recruiter interview preparation brief:`,
              `Company: ${application.companyName}`,
              `Company Stack / Focus: ${employerTechFocus || 'Enterprise software engineering'}`,
              `Role: ${application.positionTitle}`,
              `Triggered Stage: ${application.lifecycleStatus}`,
              `Job Description: ${(application.jobDescriptionSnapshot || 'Infer from role and employer focus').slice(0, 5000)}`,
              `Candidate Resume Highlights: ${(resumeText || 'Not attached').slice(0, 3500)}`,
              `Return a focused executive headline, 2-sentence strategy summary, 5 high-probability technical/behavioral topics with priority tags, and 3 concrete pre-interview drills.`,
            ].join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction:
            'You are a Principal Engineering Recruiting Strategist. Produce concrete, high-signal briefs tailored to the exact company stack and stage.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              headline: { type: Type.STRING },
              summary: { type: Type.STRING },
              subjectLine: { type: Type.STRING },
              draftMessage: { type: Type.STRING },
              keyItems: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    label: { type: Type.STRING },
                    detail: { type: Type.STRING },
                    priority: { type: Type.STRING },
                  },
                },
              },
              actionSteps: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json({ result: parsed });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to generate AI brief.';
      const status = message.includes('GEMINI_API_KEY') ? 503 : 500;
      res.status(status).json({ error: message });
    }
  });

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  return app;
}

const app = createApiApp();
export default app;
