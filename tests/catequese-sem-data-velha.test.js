// Rode com: node tests/catequese-sem-data-velha.test.js
var assert = require("assert");
var fs = require("fs");
var path = require("path");
var html = fs.readFileSync(path.join(__dirname, "..", "catequese-infantil.html"), "utf8");
assert.ok(!html.includes("31/10"), "31/10 não pode ficar no HTML");
assert.ok(!html.includes("neste sábado"), "'neste sábado' não pode ficar no HTML");
assert.ok(!html.includes("data-encontro"), "sem data automática");
assert.ok(!html.includes("catequese-encontro.js"));
assert.ok(html.includes("A volta em 2027 ainda não tem data confirmada."));
console.log("ok: página infantil sem data velha");
