const { PROMPTS } = require("./ai-prompts");

const RESPONSES_URL = "https://api.openai.com/v1/responses";
const REQUEST_TIMEOUT_MS = 30000;

class AiServiceError extends Error {
  constructor(message, status = 502, code = "AI_REQUEST_FAILED") {
    super(message);
    this.name = "AiServiceError";
    this.status = status;
    this.code = code;
    this.expose = true;
  }
}

function responseText(response) {
  if (typeof response?.output_text === "string") return response.output_text;
  const text = response?.output
    ?.flatMap((entry) => entry?.type === "message" && Array.isArray(entry.content) ? entry.content : [])
    .find((entry) => entry?.type === "output_text")?.text;
  return typeof text === "string" ? text : "";
}

function safeError(error) {
  const status = Number(error?.status);
  if (status === 401 || status === 403) return "AI service credentials are invalid or lack access.";
  if (status === 404) return "The configured AI model is unavailable.";
  if (status === 429) return "AI service rate or usage limits were reached. Try again later.";
  if (status >= 500) return "AI service is temporarily unavailable. Try again later.";
  if (error?.name === "TimeoutError" || error?.name === "AbortError") return "The AI request timed out. Try again.";
  if (["ENOTFOUND", "EAI_AGAIN", "ECONNREFUSED", "ECONNRESET", "ETIMEDOUT"].includes(error?.cause?.code)) {
    return "The API server could not connect to the AI service.";
  }
  return "The AI request could not be completed. Try again.";
}

function parseStructuredResult(text) {
  if (!text) throw new AiServiceError("The AI service returned an empty response.", 502, "EMPTY_RESPONSE");
  try {
    return JSON.parse(text);
  } catch {
    throw new AiServiceError("The AI service returned an invalid structured response.", 502, "INVALID_RESPONSE");
  }
}

function parseToolResult(response, tool) {
  const call = response?.output?.find((entry) =>
    entry?.type === "function_call" && entry.name === tool.name
  );
  if (!call) throw new AiServiceError("The AI service did not return the required search tool call.", 502, "MISSING_TOOL_CALL");
  return parseStructuredResult(call.arguments);
}

function configuredRate(value) {
  if (typeof value === "string" && !value.trim()) return null;
  const rate = Number(value);
  return Number.isFinite(rate) && rate >= 0 ? rate : null;
}

function createAiService({
  apiKey = process.env.OPENAI_API_KEY,
  model = process.env.OPENAI_MODEL || "gpt-4.1-mini",
  inputCostPerMillion = process.env.OPENAI_INPUT_COST_PER_MILLION_USD,
  outputCostPerMillion = process.env.OPENAI_OUTPUT_COST_PER_MILLION_USD,
  fetchImpl = globalThis.fetch
} = {}) {
  return {
    async runTask(task, input, { previousResponseId = null } = {}) {
      const prompt = PROMPTS[task];
      if (!prompt) throw new AiServiceError("This AI task is not available.", 400, "UNKNOWN_TASK");
      if (!apiKey || apiKey === "YOUR_OPENAI_API_KEY") {
        throw new AiServiceError("AI features are not configured. Set OPENAI_API_KEY on the API server.", 503, "NOT_CONFIGURED");
      }

      const startedAt = Date.now();
      let response;
      try {
        response = await fetchImpl(RESPONSES_URL, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            model,
            store: prompt.store === true || Boolean(previousResponseId),
            max_output_tokens: prompt.maxOutputTokens,
            ...(previousResponseId ? { previous_response_id: previousResponseId } : {}),
            input: [
              { role: "system", content: [{ type: "input_text", text: prompt.system }] },
              { role: "user", content: [{ type: "input_text", text: JSON.stringify(input) }] }
            ],
            ...(prompt.tool ? {
              tools: [prompt.tool],
              tool_choice: prompt.toolChoice
            } : {
              text: {
                format: {
                  type: "json_schema",
                  name: prompt.schemaName,
                  strict: true,
                  schema: prompt.schema
                }
              }
            })
          }),
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
        });
      } catch (error) {
        const mapped = new AiServiceError(safeError(error), 502, "UPSTREAM_UNAVAILABLE");
        mapped.cause = error;
        throw mapped;
      }

      if (!response.ok) {
        const status = response.status;
        throw new AiServiceError(safeError({ status }), status === 429 ? 503 : 502, `UPSTREAM_${status}`);
      }

      let body;
      try {
        body = await response.json();
      } catch {
        throw new AiServiceError("The AI service returned an invalid response.", 502, "INVALID_RESPONSE");
      }

      const inputTokens = Number(body?.usage?.input_tokens);
      const outputTokens = Number(body?.usage?.output_tokens);
      const validInputTokens = Number.isFinite(inputTokens) && inputTokens >= 0 ? inputTokens : null;
      const validOutputTokens = Number.isFinite(outputTokens) && outputTokens >= 0 ? outputTokens : null;
      const inputRate = configuredRate(inputCostPerMillion);
      const outputRate = configuredRate(outputCostPerMillion);
      const estimatedCostUsd = validInputTokens !== null && validOutputTokens !== null &&
        inputRate !== null && outputRate !== null
        ? (validInputTokens * inputRate + validOutputTokens * outputRate) / 1_000_000
        : null;

      return {
        result: prompt.tool ? parseToolResult(body, prompt.tool) : parseStructuredResult(responseText(body)),
        responseId: typeof body?.id === "string" ? body.id : null,
        model,
        durationMs: Date.now() - startedAt,
        usage: {
          inputTokens: validInputTokens,
          outputTokens: validOutputTokens,
          estimatedCostUsd
        }
      };
    }
  };
}

module.exports = {
  AiServiceError,
  createAiService,
  parseStructuredResult,
  safeError,
  RESPONSES_URL
};
