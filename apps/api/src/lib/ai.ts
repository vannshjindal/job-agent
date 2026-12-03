import OpenAI from 'openai';
import { prisma } from '../db.js';

const model = () => process.env.OPENAI_MODEL || 'gpt-6-luna';
const costPerMillionInput = () => Number(process.env.OPENAI_INPUT_COST_PER_MILLION || 0);
const costPerMillionOutput = () => Number(process.env.OPENAI_OUTPUT_COST_PER_MILLION || 0);
const costPerWebSearch = () => Number(process.env.OPENAI_WEB_SEARCH_COST_PER_CALL || 0);

/** Returns why AI cannot run right now, or null when it can. */
export async function aiUnavailableReason(): Promise<string | null> {
  if (!process.env.OPENAI_API_KEY) return 'OPENAI_API_KEY is not set in apps/api/.env';
  const settings = await prisma.appSettings.findUnique({ where: { id: 1 } });
  if (settings && !settings.aiEnabled) return 'AI is disabled in settings';
  const budget = settings?.monthlyAiBudgetUsd ?? 5;
  const start = new Date(); start.setUTCDate(1); start.setUTCHours(0, 0, 0, 0);
  const usage = await prisma.aIUsageLog.aggregate({ where: { createdAt: { gte: start } }, _sum: { estimatedCost: true } });
  return (usage._sum.estimatedCost ?? 0) < budget ? null : `Monthly AI budget of $${budget} reached`;
}

/** Models sometimes wrap JSON in prose, citations or code fences; take the outermost object. */
export function parseJsonLoose(text: string) {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  try { return JSON.parse(text.slice(start, end + 1)); } catch { throw new Error(`AI returned invalid JSON: ${text.slice(0, 300)}`); }
}

/**
 * One JSON call to the OpenAI Responses API. Throws with a readable reason on any failure,
 * so callers can fall back and tell the user why.
 */
export async function jsonWithAI(operation: string, system: string, payload: object, opts: { maxTokens: number; webSearch?: boolean }) {
  const reason = await aiUnavailableReason();
  if (reason) throw new Error(reason);
  const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const response = await client.responses.create({
    model: model(),
    max_output_tokens: opts.maxTokens,
    input: [{ role: 'system', content: system }, { role: 'user', content: JSON.stringify(payload) }],
    // shortcut: web_search is not combined with json_object format (not supported on every model); its JSON is parsed loosely instead.
    ...(opts.webSearch ? { tools: [{ type: 'web_search' as const }] } : { text: { format: { type: 'json_object' as const } } })
  });
  const promptTokens = response.usage?.input_tokens ?? 0;
  const outputTokens = response.usage?.output_tokens ?? 0;
  // Web search is billed per search call on top of tokens, so the budget guard counts it too.
  const searches = response.output.filter(o => o.type === 'web_search_call').length;
  const estimatedCost = (promptTokens / 1_000_000) * costPerMillionInput() + (outputTokens / 1_000_000) * costPerMillionOutput() + searches * costPerWebSearch();
  await prisma.aIUsageLog.create({ data: { operation, model: model(), promptTokens, outputTokens, estimatedCost, cacheKey: '' } });
  if (response.status === 'incomplete') throw new Error(`AI response was cut off (${response.incomplete_details?.reason ?? 'unknown reason'})`);
  return parseJsonLoose(response.output_text);
}
