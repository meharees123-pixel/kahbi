const QATAR_UTC_OFFSET_MS = 3 * 60 * 60 * 1000;

function nextQatarMidnightMs(now = new Date()) {
  const nowMs = now.getTime();
  const qatarDay = Math.floor((nowMs + QATAR_UTC_OFFSET_MS) / (24 * 60 * 60 * 1000));
  return (qatarDay + 1) * 24 * 60 * 60 * 1000 - QATAR_UTC_OFFSET_MS;
}

function scheduleAiSearchDailyPipeline({
  run,
  logger = console,
  now = () => new Date(),
  setTimeoutImpl = setTimeout,
  clearTimeoutImpl = clearTimeout
}) {
  if (typeof run !== "function") throw new TypeError("AI search pipeline run must be a function.");
  let timer = null;
  let stopped = false;
  const scheduleNext = () => {
    if (stopped) return;
    const delay = Math.max(1000, nextQatarMidnightMs(now()) - now().getTime());
    timer = setTimeoutImpl(async () => {
      try {
        await run();
      } catch (error) {
        logger.error("Scheduled AI search pipeline failed.", { error: error.message });
      } finally {
        scheduleNext();
      }
    }, delay);
    if (typeof timer?.unref === "function") timer.unref();
  };
  scheduleNext();
  return {
    stop() {
      stopped = true;
      if (timer) clearTimeoutImpl(timer);
    }
  };
}

module.exports = { nextQatarMidnightMs, scheduleAiSearchDailyPipeline };
