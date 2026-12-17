import librarySpec from "@/generated/spec.json";
import { createOpenAI } from "@ai-sdk/openai";
import { generateSystemPrompt } from "@openuidev/lang-core";
import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  stepCountIs,
  streamText,
  toUIMessageStream,
  type UIMessage,
} from "ai";

import { requiredEnv } from "@/lib/env";
import { storeTurn } from "@/lib/history";
import { resolveRequestedModel } from "@/lib/models";
import { ownsThread } from "@/lib/openui";
import { rateLimit } from "@/lib/rate-limit";
import { appTools } from "@/lib/tools";

// The generated spec carries the library and its prompt options; generateSystemPrompt takes them separately.
const { promptOptions, ...library } = librarySpec;

export const runtime = "nodejs";

const MAX_BODY_BYTES = 256 * 1024;
const MAX_MESSAGES = 50;
const CHAT_LIMIT_PER_MINUTE = 10;

export async function POST(req: Request) {
  const limited = rateLimit(req, "chat", CHAT_LIMIT_PER_MINUTE);
  if (limited) return limited;

  const declaredLength = Number(req.headers.get("content-length"));
  if (declaredLength > MAX_BODY_BYTES) return tooLarge();

  let text: string;
  let body: unknown;
  try {
    text = await req.text();
    if (new TextEncoder().encode(text).length > MAX_BODY_BYTES) return tooLarge();
    body = JSON.parse(text);
  } catch {
    return badRequest("request body must be valid JSON");
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return badRequest("request body must be a JSON object");
  }
  const {
    messages,
    threadId,
    model: requestedModel,
  } = body as { messages?: UIMessage[]; threadId?: unknown; model?: unknown };

  if (!Array.isArray(messages) || messages.length === 0) {
    return badRequest("messages must be a non-empty UIMessage[]");
  }
  if (messages.length > MAX_MESSAGES) {
    return badRequest(`messages is limited to ${MAX_MESSAGES} per request`);
  }
  if (messages.some((m) => typeof m !== "object" || m === null || !Array.isArray(m.parts))) {
    return badRequest("each message must be a UIMessage with a parts array");
  }

  if (typeof threadId !== "string" || !threadId.trim()) {
    return badRequest("threadId is required");
  }

  const model = resolveRequestedModel(requestedModel);
  if (!model) {
    return badRequest("model is not available in this agent");
  }

  let apiKey: string;
  try {
    apiKey = requiredEnv("THESYS_API_KEY");
  } catch {
    return Response.json(
      { error: { message: "THESYS_API_KEY is not configured" } },
      { status: 500 },
    );
  }
  const openai = createOpenAI({ baseURL: "https://api.thesys.dev/v1", apiKey });

  if (!(await ownsThread(threadId, req.signal))) {
    return Response.json({ error: { message: "Thread not found" } }, { status: 404 });
  }

  const modelMessages = await convertToModelMessages(messages);
  const question = modelMessages.at(-1);
  if (question?.role !== "user") {
    return badRequest("messages must end with a user message");
  }

  const result = streamText({
    model: openai.chat(model),
    system: generateSystemPrompt({ cloud: true, library, promptOptions }),
    messages: modelMessages,
    tools: appTools,
    stopWhen: stepCountIs(5),
    abortSignal: req.signal,
    // Save the completed turn so OpenUI Cloud storage can reload the thread.
    // Only the new user message and this turn's replies; never the replayed history.
    onEnd: async ({ responseMessages }) => {
      try {
        await storeTurn(threadId, [question, ...responseMessages]);
      } catch (error) {
        console.error("Failed to save the turn to OpenUI Cloud:", error);
      }
    },
  });

  return createUIMessageStreamResponse({
    stream: toUIMessageStream({ stream: result.stream }),
  });
}

function tooLarge(): Response {
  return Response.json({ error: { message: "Request is too large" } }, { status: 413 });
}

function badRequest(message: string): Response {
  return Response.json({ error: { message } }, { status: 400 });
}
