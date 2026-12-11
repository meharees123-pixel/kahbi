const { AsyncLocalStorage } = require("node:async_hooks");

const requestStorage = new AsyncLocalStorage();

function runWithRequestContext(context, callback) {
  return requestStorage.run(context, callback);
}

function currentRequestContext() {
  return requestStorage.getStore() || {};
}

module.exports = { currentRequestContext, runWithRequestContext };
