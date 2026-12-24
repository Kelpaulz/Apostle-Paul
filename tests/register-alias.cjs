const Module = require("node:module");
const path = require("node:path");

const origResolve = Module._resolveFilename;
Module._resolveFilename = function (request, parent, isMain, options) {
  if (request.startsWith("@/")) {
    return origResolve.call(
      this,
      path.join(__dirname, "../.tmp-test/src", request.slice(2)),
      parent,
      isMain,
      options
    );
  }
  return origResolve.call(this, request, parent, isMain, options);
};
