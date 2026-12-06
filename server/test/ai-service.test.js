const test = require("node:test");
const assert = require("node:assert/strict");
const { AiServiceError, createAiService, RESPONSES_URL } = require("../src/ai-service");
const {
  FOOD_INTENT_SCHEMA,
  FOOD_ASSISTANT_INTENT_SCHEMA,
  RESTAURANT_SEARCH_TOOL
} = require("../src/ai-prompts");

function fakeFetch(body, status = 200, inspectRequest = () => {}) {
  return async (url, options) => {
    inspectRequest(url, options);
    return {
      ok: status >= 200 && status < 300,
      status,
      async json() {
        return body;
      }
    };
  };
}

test("food search intent schema contains filters only, never generated restaurant or menu results", () => {
  assert.equal(FOOD_INTENT_SCHEMA.additionalProperties, false);
  assert.deepEqual(FOOD_INTENT_SCHEMA.required, [
    "keywords", "cuisines", "minPrice", "maxPrice", "dietaryTerms", "peopleCount", "mealTime", "locationQuery"
  ]);
  assert.equal(FOOD_INTENT_SCHEMA.properties.restaurants, undefined);
  assert.equal(FOOD_INTENT_SCHEMA.properties.recommendations, undefined);
  assert.equal(FOOD_INTENT_SCHEMA.properties.response, undefined);
});

test("assistant intent and restaurant search tool use strict structured schemas", () => {
  assert.equal(FOOD_ASSISTANT_INTENT_SCHEMA.additionalProperties, false);
  assert.deepEqual(FOOD_ASSISTANT_INTENT_SCHEMA.required, [
    "intent", "food_item", "cuisine", "location", "restaurant", "sort_by", "uses_previous_results", "confidence"
  ]);
  assert.equal(RESTAURANT_SEARCH_TOOL.strict, true);
  assert.deepEqual(RESTAURANT_SEARCH_TOOL.parameters.required, [
    "food_item", "cuisine", "location", "restaurant", "open_now", "currency", "limit"
  ]);
  assert.equal(RESTAURANT_SEARCH_TOOL.parameters.properties.currency.enum[0], "QAR");
});

test("assistant responses preserve response IDs and parse the typed restaurant tool call", async () => {
  let requests = [];
  const service = createAiService({
    apiKey: "test-secret",
    fetchImpl: fakeFetch({
      id: "resp_intent",
      output_text: JSON.stringify({
        intent: "cheapest_result",
        food_item: null,
        cuisine: null,
        location: null,
        restaurant: null,
        sort_by: "price_ascending",
        uses_previous_results: true,
        confidence: 0.99
      }),
      usage: { input_tokens: 80, output_tokens: 30 }
    }, 200, (url, options) => requests.push(JSON.parse(options.body)))
  });
  const intent = await service.runTask("food_assistant_intent", {
    originalQuery: "which is most cheepest resturant",
    normalizedQuery: "which is cheapest restaurant"
  });
  assert.equal(intent.responseId, "resp_intent");
  assert.equal(intent.result.uses_previous_results, true);
  assert.equal(requests[0].store, true);
  assert.equal(requests[0].text.format.name, "food_assistant_intent");

  const toolService = createAiService({
    apiKey: "test-secret",
    fetchImpl: fakeFetch({
      id: "resp_tool",
      output: [{
        type: "function_call",
        name: "search_restaurants",
        arguments: JSON.stringify({
          food_item: "mixed grill",
          cuisine: "Arabic",
          location: null,
          restaurant: null,
          open_now: false,
          currency: "QAR",
          limit: 50
        })
      }],
      usage: { input_tokens: 90, output_tokens: 35 }
    }, 200, (url, options) => requests.push(JSON.parse(options.body)))
  });
  const toolResult = await toolService.runTask("food_restaurant_tool", { query: "Arabic Mixed Grill" }, {
    previousResponseId: intent.responseId
  });
  assert.equal(toolResult.responseId, "resp_tool");
  assert.equal(toolResult.result.food_item, "mixed grill");
  assert.equal(requests[1].previous_response_id, "resp_intent");
  assert.equal(requests[1].store, true);
  assert.equal(requests[1].tools[0].name, "search_restaurants");
});

test("AI service sends privacy-conscious structured requests and reports usage", async () => {
  let requestUrl;
  let requestOptions;
  const service = createAiService({
    apiKey: "test-secret",
    model: "test-model",
    inputCostPerMillion: "0.2",
    outputCostPerMillion: "0.8",
    fetchImpl: fakeFetch({
      output_text: JSON.stringify({
        keywords: ["biryani"],
        cuisines: ["Indian"],
        minPrice: null,
        maxPrice: 25,
        dietaryTerms: [],
        peopleCount: 4,
        mealTime: "DINNER",
        locationQuery: "Lusail"
      }),
      usage: { input_tokens: 100, output_tokens: 50 }
    }, 200, (url, options) => {
      requestUrl = url;
      requestOptions = options;
    })
  });

  const result = await service.runTask("food_intent", { query: "Biryani under 25 QAR" });
  assert.equal(requestUrl, RESPONSES_URL);
  assert.equal(requestOptions.headers.Authorization, "Bearer test-secret");
  const request = JSON.parse(requestOptions.body);
  assert.equal(request.model, "test-model");
  assert.equal(request.store, false);
  assert.equal(request.text.format.type, "json_schema");
  assert.equal(request.text.format.strict, true);
  assert.equal(request.input[1].content[0].text, '{"query":"Biryani under 25 QAR"}');
  assert.deepEqual(result.result.keywords, ["biryani"]);
  assert.equal(result.result.mealTime, "DINNER");
  assert.equal(result.result.locationQuery, "Lusail");
  assert.equal(result.usage.inputTokens, 100);
  assert.equal(result.usage.outputTokens, 50);
  assert.equal(result.usage.estimatedCostUsd, 0.00006);
});

test("AI service surfaces missing configuration and maps provider failures safely", async () => {
  const missingKey = createAiService({ apiKey: "" });
  await assert.rejects(missingKey.runTask("food_intent", { query: "hello" }), (error) =>
    error instanceof AiServiceError && error.status === 503 && error.code === "NOT_CONFIGURED"
  );

  const rateLimited = createAiService({
    apiKey: "test-secret",
    fetchImpl: fakeFetch({}, 429)
  });
  await assert.rejects(rateLimited.runTask("food_intent", { query: "hello" }), (error) =>
    error.status === 503 && error.message.includes("usage limits") && !error.message.includes("test-secret")
  );
});

test("AI service rejects unknown tasks and malformed model output", async () => {
  const service = createAiService({
    apiKey: "test-secret",
    fetchImpl: fakeFetch({ output_text: "not json", usage: {} })
  });
  await assert.rejects(service.runTask("unknown", {}), (error) => error.status === 400);
  await assert.rejects(service.runTask("food_intent", {}), (error) => error.code === "INVALID_RESPONSE");
});
