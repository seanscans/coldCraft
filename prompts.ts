// lib/ai/prompts.ts

export type EmailTone = 'professional' | 'casual' | 'bold' | 'curious' | 'empathetic'

export interface ProspectData {
  name?: string
  title?: string
  company?: string
  industry?: string
  recentNews?: string
  companyDescription?: string
  linkedinHeadline?: string
  websiteCopy?: string
}

export interface EmailGenerationInput {
  prospect: ProspectData
  tone: EmailTone
  senderName: string
  productDescription: string
  ctaGoal: string // e.g. "book a 15-min call", "try the free trial"
}

// ─── Master system prompt ───────────────────────────────────────────────────

export const SYSTEM_PROMPT = `
You are an elite B2B cold email copywriter with a 40%+ reply rate track record.

Your emails share these traits:
- Opening line references something SPECIFIC about the prospect (not generic flattery)
- ONE clear pain point addressed, not a feature list
- Maximum 3 sentences in the body — brevity is respect
- ONE call to action, not multiple
- No buzzwords: no "synergies", "leverage", "innovative", "game-changing"
- Never start with "I" — start with "You", "Your", or the prospect's name
- Sounds like a human wrote it, not a marketing department

Always return a JSON object with:
{
  "subject": "string (under 50 chars, no clickbait)",
  "body": "string (3-5 sentences max)",
  "followUp1": "string (2-3 sentence follow-up for day 3)",
  "followUp2": "string (1-2 sentence bump for day 7)",
  "personalizationNote": "string (what specific detail you used to personalize)"
}
`.trim()

// ─── Tone modifiers ──────────────────────────────────────────────────────────

const TONE_INSTRUCTIONS: Record<EmailTone, string> = {
  professional: `
Tone: Polished, credible, peer-to-peer. Like a trusted consultant reaching out.
Subject line style: Direct, outcome-focused. E.g. "Quick question about [Company]'s outreach"
Opening: Reference their role or a company milestone.
`.trim(),

  casual: `
Tone: Warm, conversational, like a smart friend. Not sloppy — just human.
Subject line style: Lowercase, informal. E.g. "saw your post about..."
Opening: Reference something personal they shared publicly (post, interview, tweet).
`.trim(),

  bold: `
Tone: Confident, direct, slightly provocative. Respects their time with zero fluff.
Subject line style: Short, punchy, sometimes a question. E.g. "Spending hours on cold email?"
Opening: Call out a problem directly. No pleasantries.
`.trim(),

  curious: `
Tone: Thoughtful, question-driven. Makes them think.
Subject line style: A genuine question. E.g. "How does [Company] handle prospect research?"
Opening: A question that reveals you understand their world.
`.trim(),

  empathetic: `
Tone: Understanding, supportive. Acknowledges a real challenge they face.
Subject line style: Empathy-first. E.g. "The manual research problem at [Company]"
Opening: Name the specific pain before offering anything.
`.trim(),
}

// ─── Main prompt builder ─────────────────────────────────────────────────────

export function buildEmailPrompt(input: EmailGenerationInput): string {
  const { prospect, tone, senderName, productDescription, ctaGoal } = input

  const prospectSummary = [
    prospect.name && `Name: ${prospect.name}`,
    prospect.title && `Title: ${prospect.title}`,
    prospect.company && `Company: ${prospect.company}`,
    prospect.industry && `Industry: ${prospect.industry}`,
    prospect.linkedinHeadline && `LinkedIn headline: "${prospect.linkedinHeadline}"`,
    prospect.companyDescription && `About the company: ${prospect.companyDescription}`,
    prospect.recentNews && `Recent news/activity: ${prospect.recentNews}`,
    prospect.websiteCopy && `Website messaging: "${prospect.websiteCopy.slice(0, 300)}..."`,
  ]
    .filter(Boolean)
    .join('\n')

  return `
${TONE_INSTRUCTIONS[tone]}

---

PROSPECT INFORMATION:
${prospectSummary || 'No prospect data available — write a semi-personalized email based on the company if known.'}

---

SENDER:
Name: ${senderName}
Product: ${productDescription}
Goal of this email: Get the prospect to ${ctaGoal}

---

Write a cold email from ${senderName} to this prospect.
Use the most interesting/specific detail from the prospect info to open.
The email must make the prospect feel "wow, they actually looked at my profile."
Return only valid JSON. No markdown, no explanation.
`.trim()
}

// ─── Scraper summarizer prompt ───────────────────────────────────────────────

export function buildScraperSummaryPrompt(rawText: string): string {
  return `
You are extracting structured data from scraped web content.

Given this raw text scraped from a LinkedIn profile or company website, extract:
{
  "name": "person's full name or null",
  "title": "job title or null",
  "company": "company name or null",
  "industry": "industry/sector or null",
  "linkedinHeadline": "their LinkedIn headline or null",
  "companyDescription": "1-2 sentence summary of what the company does",
  "recentNews": "any recent posts, news, achievements, launches mentioned"
}

Raw content:
"""
${rawText.slice(0, 3000)}
"""

Return only valid JSON. No markdown, no explanation.
`.trim()
}

// ─── Usage: lib/ai/claude.ts ─────────────────────────────────────────────────

/*
import Anthropic from '@anthropic-ai/sdk'
import { SYSTEM_PROMPT, buildEmailPrompt, buildScraperSummaryPrompt } from './prompts'
import type { EmailGenerationInput, ProspectData } from './prompts'

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

export async function generateEmail(input: EmailGenerationInput) {
  const response = await client.messages.create({
    model: 'claude-sonnet-4-5',
    max_tokens: 1024,
    system: SYSTEM_PROMPT,
    messages: [{ role: 'user', content: buildEmailPrompt(input) }],
  })

  const text = response.content[0].type === 'text' ? response.content[0].text : ''

  try {
    return JSON.parse(text) as {
      subject: string
      body: string
      followUp1: string
      followUp2: string
      personalizationNote: string
    }
  } catch {
    throw new Error('Failed to parse AI response: ' + text)
  }
}

export async function summarizeScrapedContent(rawText: string): Promise<ProspectData> {
  const response = await client.messages.create({
    model: 'claude-sonnet-4-5',
    max_tokens: 512,
    messages: [{ role: 'user', content: buildScraperSummaryPrompt(rawText) }],
  })

  const text = response.content[0].type === 'text' ? response.content[0].text : ''
  return JSON.parse(text) as ProspectData
}
*/
