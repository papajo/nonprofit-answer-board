/**
 * Opt-in live answers for WhatsApp: free text -> the model (OpenUI Gateway,
 * server-side THESYS_API_KEY) -> an OpenUI Lang program that whatsapp.ts
 * compiles into WhatsApp messages.
 *
 * Off by default: set WHATSAPP_LIVE_ANSWERS=true to turn it on, so the
 * no-secrets demo keeps returning the fixed sample board. The model defaults
 * to the free DEFAULT_MODEL; WHATSAPP_LIVE_MODEL may override it, but it must
 * be a model the app offers (free-only when PUBLIC_DEMO=true).
 * Errors thrown here are for server logs only — callers never show them to
 * the WhatsApp user.
 */

import { createOpenAI } from "@ai-sdk/openai";
import { buildSystemPrompt } from "@openuidev/channels/whatsapp";
import { generateText } from "ai";

import { requiredEnv } from "@/lib/env";
import { resolveRequestedModel } from "@/lib/models";
import { NONPROFIT_RULES } from "@/lib/nonprofit";

const GATEWAY_URL = "https://api.thesys.dev/v1";
const MAX_QUESTION_CHARS = 1000;
const TIMEOUT_MS = 25_000;

export function liveAnswersEnabled(): boolean {
  return ["true", "1"].includes((process.env.WHATSAPP_LIVE_ANSWERS ?? "").trim().toLowerCase());
}

/** Ask the model; returns its OpenUI Lang program (unvalidated). */
export async function generateLiveProgram(question: string): Promise<string> {
  const model = resolveRequestedModel(process.env.WHATSAPP_LIVE_MODEL || undefined);
  if (!model) throw new Error("WHATSAPP_LIVE_MODEL is not an available model");
  const openai = createOpenAI({ baseURL: GATEWAY_URL, apiKey: requiredEnv("THESYS_API_KEY") });
  const { text } = await generateText({
    model: openai.chat(model),
    system: buildSystemPrompt(undefined, NONPROFIT_RULES),
    prompt: question.slice(0, MAX_QUESTION_CHARS),
    abortSignal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const program = stripFences(text);
  if (!program) throw new Error("model returned an empty answer");
  return program;
}

/** Models sometimes wrap code in ``` fences despite the prompt. */
function stripFences(text: string): string {
  const fenced = text.trim().match(/^```[a-z-]*\n([\s\S]*?)\n```$/i);
  return (fenced ? fenced[1] : text).trim();
}
