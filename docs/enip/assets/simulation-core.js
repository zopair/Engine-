(() => {
  "use strict";
  const SCENARIOS = Object.freeze({ conservative: 0.65, balanced: 1, accelerated: 1.3 });
  const clamp = (value, min, max) => Math.min(max, Math.max(min, Number(value) || 0));
  function normalizeAssumptions(input = {}) {
    const scenario = Object.prototype.hasOwnProperty.call(SCENARIOS, input.scenario) ? input.scenario : "balanced";
    return {
      scenario,
      investmentRate: clamp(input.investmentRate ?? 15, 0, 30),
      productivityGain: clamp(input.productivityGain ?? 8, 0, 25),
      horizon: Math.round(clamp(input.horizon ?? 5, 1, 10))
    };
  }
  function calculateScenario(base, input) {
    const a = normalizeAssumptions(input);
    const factor = SCENARIOS[a.scenario];
    const years = a.horizon;
    const investment = a.investmentRate / 100;
    const productivity = a.productivityGain / 100;
    const activityGrowth = (investment * 0.12 + productivity * 0.15) * factor;
    const employmentGrowth = (investment * 0.07 + productivity * 0.11) * factor;
    const exportGrowth = (investment * 0.10 + productivity * 0.14) * factor;
    const serviceGrowth = productivity * 0.13 * factor;
    return {
      activityIndex: base.activity * Math.pow(1 + activityGrowth, years),
      employment: base.employment * (1 + employmentGrowth * years),
      exportIndex: base.exports * (1 + exportGrowth * years),
      serviceIndex: base.services * (1 + serviceGrowth * years)
    };
  }
  function projectRegion(base, input) {
    const result = calculateScenario({
      activity: base.investmentIndex,
      employment: base.jobs,
      exports: base.investmentIndex * 0.94,
      services: base.serviceIndex
    }, input);
    return {
      serviceIndex: Math.min(100, result.serviceIndex),
      investmentIndex: result.activityIndex,
      jobs: result.employment
    };
  }
  const api = Object.freeze({ normalizeAssumptions, calculateScenario, projectRegion });
  globalThis.ENIPSimulation = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})();
