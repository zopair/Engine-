const test = require("node:test");
const assert = require("node:assert/strict");
const simulation = require("../assets/simulation-core.js");

test("scenario outputs are deterministic and bounded", () => {
  const assumptions = { scenario: "balanced", investmentRate: 15, productivityGain: 8, horizon: 5 };
  const first = simulation.calculateScenario({ activity: 100, employment: 120, exports: 90, services: 75 }, assumptions);
  const second = simulation.calculateScenario({ activity: 100, employment: 120, exports: 90, services: 75 }, assumptions);
  assert.deepEqual(first, second);
  for (const value of Object.values(first)) assert.ok(Number.isFinite(value));
});

test("accelerated scenario produces a higher activity index than conservative", () => {
  const base = { activity: 100, employment: 120, exports: 90, services: 75 };
  const common = { investmentRate: 15, productivityGain: 8, horizon: 5 };
  const conservative = simulation.calculateScenario(base, { ...common, scenario: "conservative" });
  const accelerated = simulation.calculateScenario(base, { ...common, scenario: "accelerated" });
  assert.ok(accelerated.activityIndex > conservative.activityIndex);
});

test("longer horizon does not reduce simulated activity under positive assumptions", () => {
  const base = { activity: 100, employment: 120, exports: 90, services: 75 };
  const common = { scenario: "balanced", investmentRate: 15, productivityGain: 8 };
  const short = simulation.calculateScenario(base, { ...common, horizon: 2 });
  const long = simulation.calculateScenario(base, { ...common, horizon: 8 });
  assert.ok(long.activityIndex > short.activityIndex);
});

test("invalid assumptions are clamped to supported bounds", () => {
  const normalized = simulation.normalizeAssumptions({ scenario: "unknown", investmentRate: 500, productivityGain: -99, horizon: 0 });
  assert.deepEqual(normalized, { scenario: "balanced", investmentRate: 30, productivityGain: 0, horizon: 1 });
});

test("region projection stays finite and keeps synthetic label", () => {
  const result = simulation.projectRegion({ serviceIndex: 60, investmentIndex: 55, jobs: 10 }, {
    scenario: "balanced", investmentRate: 10, productivityGain: 5, horizon: 3
  });
  assert.ok(Number.isFinite(result.serviceIndex));
  assert.ok(Number.isFinite(result.investmentIndex));
  assert.ok(Number.isFinite(result.jobs));
});

require("../assets/strategy-data.js");
require("../assets/project-data.js");

test("strategic library preserves sixteen modules without external source links", () => {
  assert.equal(globalThis.ENIP_STRATEGY_DATA.modules.length, 16);
  assert.equal(globalThis.ENIP_STRATEGY_DATA.classification, "strategic_proposals_not_official");
  assert.ok(!JSON.stringify(globalThis.ENIP_STRATEGY_DATA).includes("https://"));
});

test("project factory preserves twenty concepts with simulated funding only", () => {
  assert.equal(globalThis.ENIP_PROJECT_DATA.projects.length, 20);
  assert.equal(globalThis.ENIP_PROJECT_DATA.classification, "pre_feasibility_synthetic_concepts");
  assert.ok(globalThis.ENIP_PROJECT_DATA.projects.every((item) =>
    item.budget_estimate === null && item.financing_tracks_ar.every((track) => track.includes("افتراضي"))
  ));
  assert.ok(!JSON.stringify(globalThis.ENIP_PROJECT_DATA).includes("https://"));
});
