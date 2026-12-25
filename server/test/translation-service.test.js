const test = require("node:test");
const assert = require("node:assert/strict");
const {
  UI_TEXTS,
  createGoogleTranslationService,
  createSearchTranslationService
} = require("../src/translation-service");

test("Google translation service translates only whitelisted UI text and caches results", async () => {
  const calls = [];
  const service = createGoogleTranslationService({
    apiKey: "test-key",
    fetcher: async (url, options) => {
      calls.push({ url, options });
      const { q } = JSON.parse(options.body);
      return {
        ok: true,
        json: async () => ({ data: { translations: q.map((text) => ({ translatedText: `ar:${text}` })) } })
      };
    }
  });

  const source = UI_TEXTS[0];
  assert.deepEqual(await service.translate("ar", [source]), { [source]: `ar:${source}` });
  assert.deepEqual(await service.translate("ar", [source]), { [source]: `ar:${source}` });
  assert.equal(calls.length, 1);
  assert.match(calls[0].url, /translate\/v2\?key=test-key/);
  assert.deepEqual(JSON.parse(calls[0].options.body).q, [source]);
});

test("Google translation service rejects unapproved text and unsupported locales", async () => {
  const service = createGoogleTranslationService({ apiKey: "test-key" });
  await assert.rejects(service.translate("xx", [UI_TEXTS[0]]), { status: 400 });
  await assert.rejects(service.translate("ar", ["restaurant owner supplied text"]), { status: 400 });
});

test("English needs no provider and missing Google credentials fail explicitly", async () => {
  const service = createGoogleTranslationService({ apiKey: "" });
  assert.deepEqual(await service.translate("en", [UI_TEXTS[0]]), { [UI_TEXTS[0]]: UI_TEXTS[0] });
  await assert.rejects(service.translate("ar", [UI_TEXTS[0]]), { status: 503, code: "TRANSLATION_NOT_CONFIGURED" });
});

test("search translation translates arbitrary natural-language queries and caches them", async () => {
  let calls = 0;
  const service = createSearchTranslationService({
    apiKey: "test-key",
    fetcher: async (_url, options) => {
      calls += 1;
      assert.equal(JSON.parse(options.body).source, "ar");
      return {
        ok: true,
        json: async () => ({ data: { translations: [{ translatedText: "biryani under 20" }] } })
      };
    }
  });
  assert.deepEqual(await service.translateToEnglish("برياني أقل من 20", "ar"), {
    text: "biryani under 20",
    sourceLanguage: "ar",
    configured: true,
    translated: true
  });
  await service.translateToEnglish("برياني أقل من 20", "ar");
  assert.equal(calls, 1);
});
