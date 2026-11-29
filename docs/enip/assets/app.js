(() => {
  "use strict";
  const data = globalThis.ENIP_SIMULATION_DATA;
  const sim = globalThis.ENIPSimulation;
  const $ = (selector) => document.querySelector(selector);
  const fmt = (value, digits = 1) => new Intl.NumberFormat("ar-EG", { maximumFractionDigits: digits }).format(value);
  const state = { ...data.defaults, sector: "all", region: data.regions[0].id };
  const scenarioNames = { conservative: "متحفظ", balanced: "متوازن", accelerated: "متسارع" };
  $("#region").innerHTML = data.regions.map((region) =>
    '<option value="' + region.id + '">' + region.name + '</option>'
  ).join("");
  const allBase = () => {
    const items = state.sector === "all" ? data.sectors : data.sectors.filter((item) => item.id === state.sector);
    return ["activity", "employment", "exports", "services"].reduce((result, key) => {
      result[key] = items.reduce((sum, item) => sum + item[key], 0) / items.length;
      return result;
    }, {});
  };
  const assumptions = () => sim.normalizeAssumptions(state);
  function updateControls() {
    $("#scenario").value = state.scenario;
    $("#investment").value = state.investmentRate;
    $("#productivity").value = state.productivityGain;
    $("#horizon").value = state.horizon;
    $("#investment-value").textContent = fmt(state.investmentRate, 0) + "%";
    $("#productivity-value").textContent = fmt(state.productivityGain, 0) + "%";
    $("#horizon-value").textContent = fmt(state.horizon, 0) + " سنوات";
    $("#sector").value = state.sector;
    $("#region").value = state.region;
  }
  function renderKpis() {
    const result = sim.calculateScenario(allBase(), assumptions());
    const cards = [
      ["مؤشر النشاط الاقتصادي", result.activityIndex, "نقطة محاكاة", "↗"],
      ["فرص العمل التقديرية", result.employment, "ألف فرصة افتراضية", "◉"],
      ["مؤشر الصادرات", result.exportIndex, "نقطة محاكاة", "⇧"],
      ["مؤشر الخدمات", result.serviceIndex, "نقطة محاكاة", "◇"]
    ];
    $("#kpis").innerHTML = cards.map(([label, value, unit, icon]) =>
      '<article class="kpi"><div class="kpi-label"><span>' + label + '</span><b>' + icon + '</b></div>' +
      '<strong>' + fmt(value) + '</strong><small>' + unit + '</small></article>'
    ).join("");
    $("#active-scenario").textContent = scenarioNames[state.scenario] + " · " + state.horizon + " سنوات";
  }
  function renderTrend() {
    const base = allBase();
    const points = Array.from({ length: state.horizon + 1 }, (_, year) => {
      const result = sim.calculateScenario(base, { ...assumptions(), horizon: year || 1 });
      return { year, value: year === 0 ? base.activity : result.activityIndex };
    });
    const values = points.map((item) => item.value);
    const min = Math.min(...values) - 3;
    const max = Math.max(...values) + 3;
    const x = (index) => 44 + index * (690 / Math.max(1, points.length - 1));
    const y = (value) => 210 - ((value - min) / (max - min || 1)) * 165;
    const path = points.map((item, index) => (index ? "L" : "M") + x(index) + " " + y(item.value)).join(" ");
    const dots = points.map((item, index) =>
      '<circle cx="' + x(index) + '" cy="' + y(item.value) + '" r="4" fill="#e5bd70"><title>' +
      item.year + " سنة: " + fmt(item.value) + '</title></circle>'
    ).join("");
    const grid = [50, 100, 150, 200].map((line) =>
      '<line x1="35" y1="' + line + '" x2="745" y2="' + line + '" stroke="#26364b" stroke-dasharray="4 6"/>'
    ).join("");
    $("#trend-chart").innerHTML = '<svg viewBox="0 0 780 245" role="img" aria-label="تطور مؤشر النشاط في السيناريو المختار">' +
      grid + '<path d="' + path + '" fill="none" stroke="#e5bd70" stroke-width="3" stroke-linecap="round"/>' + dots +
      points.map((item, index) => '<text x="' + x(index) + '" y="235" text-anchor="middle" fill="#91a1b5" font-size="11">' + item.year + '</text>').join("") +
      '</svg>';
    $("#trend-caption").textContent = "المؤشر يبدأ من خط أساس افتراضي 100 تقريباً، ويُعاد حسابه وفق الفرضيات المختارة.";
  }
  function renderSectors() {
    $("#sector-cards").innerHTML = data.sectors.map((sector) => {
      const result = sim.calculateScenario(sector, assumptions());
      return '<button type="button" class="sector-card ' + (state.sector === sector.id ? "selected" : "") +
        '" data-sector="' + sector.id + '"><span>' + sector.name + '</span><strong>' +
        fmt(result.activityIndex) + '</strong><small>' + sector.description + '</small></button>';
    }).join("");
    $("#sector-cards").querySelectorAll("[data-sector]").forEach((button) => button.addEventListener("click", () => {
      state.sector = state.sector === button.dataset.sector ? "all" : button.dataset.sector;
      update();
    }));
  }
  function renderRegions() {
    const rows = data.regions.map((region) => ({ ...region, projected: sim.projectRegion(region, assumptions()) }));
    rows.sort((a, b) => b.projected.serviceIndex - a.projected.serviceIndex);
    $("#region-table").innerHTML = rows.map((region) =>
      '<tr class="' + (region.id === state.region ? "selected-row" : "") + '"><td><button class="row-select" type="button" data-region="' +
      region.id + '">' + region.name + '</button></td><td>' + fmt(region.projected.serviceIndex) +
      '</td><td>' + fmt(region.projected.investmentIndex) + '</td><td>' + fmt(region.projected.jobs) + '</td></tr>'
    ).join("");
    $("#region-table").querySelectorAll("[data-region]").forEach((button) => button.addEventListener("click", () => {
      state.region = button.dataset.region;
      update();
    }));
    const selected = rows.find((item) => item.id === state.region) || rows[0];
    $("#region-detail").innerHTML = '<strong>' + selected.name + '</strong><span>مؤشر الخدمات: ' +
      fmt(selected.projected.serviceIndex) + '</span><span>مؤشر الاستثمار: ' +
      fmt(selected.projected.investmentIndex) + '</span><span>التشغيل: ' +
      fmt(selected.projected.jobs) + ' ألف فرصة افتراضية</span>';
  }
  function renderComparisons() {
    const base = allBase();
    const scenarios = ["conservative", "balanced", "accelerated"];
    $("#scenario-comparison").innerHTML = scenarios.map((scenario) => {
      const result = sim.calculateScenario(base, { ...assumptions(), scenario });
      return '<article class="compare-card ' + (scenario === state.scenario ? "active" : "") +
        '"><span>' + scenarioNames[scenario] + '</span><strong>' + fmt(result.activityIndex) +
        '</strong><small>مؤشر النشاط · ' + fmt(result.employment) + ' ألف فرصة عمل افتراضية</small>' +
        '<button type="button" data-scenario="' + scenario + '">اعتماد السيناريو</button></article>';
    }).join("");
    $("#scenario-comparison").querySelectorAll("[data-scenario]").forEach((button) => button.addEventListener("click", () => {
      state.scenario = button.dataset.scenario;
      update();
    }));
  }

  const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  })[char]);
  function renderModules(query = "") {
    const normalized = query.trim().toLocaleLowerCase("ar");
    const modules = globalThis.ENIP_STRATEGY_DATA.modules.filter((item) =>
      Object.values(item).filter((value) => typeof value === "string").join(" ").toLocaleLowerCase("ar").includes(normalized)
    );
    $("#module-list").innerHTML = modules.map((item) => {
      const sections = [
        ["الوضع الحالي", item.current_state],["الفرص", item.opportunities],
        ["التوافق الاستراتيجي", item.national_alignment],["السياق الدولي", item.global_context],
        ["المشروعات المقترحة", item.projects],["مسارات التمويل المقترحة", item.funding],
        ["العائد الوطني", item.national_return],["مسار التنفيذ", item.implementation_path],
        ["المخاطر والبدائل", item.risks_alternatives],["مؤشرات النجاح", item.success_metrics],
        ["القرار المطلوب", item.decision_required]
      ];
      return '<details class="module-card"><summary><span class="module-number">' +
        String(item.number).padStart(2,"0") + '</span><span><b>' + escapeHtml(item.name_ar) +
        '</b><small>' + escapeHtml(item.executive_summary) + '</small></span><i>＋</i></summary>' +
        '<div class="module-content"><p class="module-lead">' + escapeHtml(item.executive_summary) + '</p><div class="module-sections">' +
        sections.map(([title,value]) => '<article><b>' + title + '</b><p>' + escapeHtml(value) + '</p></article>').join("") +
        '</div><small class="muted">' + escapeHtml(item.data_note) + '</small></div></details>';
    }).join("") || '<p class="muted">لا توجد محاور مطابقة.</p>';
  }
  function renderProjects(query = "") {
    const normalized = query.trim().toLocaleLowerCase("ar");
    const projects = globalThis.ENIP_PROJECT_DATA.projects.filter((item) =>
      [item.name_ar,item.sector_ar,item.geographic_scope_ar,item.concept_ar].join(" ").toLocaleLowerCase("ar").includes(normalized)
    );
    $("#project-gates").innerHTML = '<b>بوابات الجاهزية قبل اعتماد أي مشروع</b><div>' +
      globalThis.ENIP_PROJECT_DATA.required_gates.map((gate) => '<span>' + escapeHtml(gate.replaceAll("_"," ")) + '</span>').join("") + '</div>';
    $("#project-list").innerHTML = projects.map((item,index) =>
      '<article class="project-card"><div class="project-top"><span>' + String(index+1).padStart(2,"0") +
      '</span><small>' + escapeHtml(item.sector_ar) + '</small></div><h3>' + escapeHtml(item.name_ar) +
      '</h3><p>' + escapeHtml(item.concept_ar) + '</p><div><b>النطاق المكاني</b><p>' +
      escapeHtml(item.geographic_scope_ar) + '</p></div><div><b>متطلبات الجاهزية</b><p>' +
      escapeHtml(item.readiness_requirements_ar) + '</p></div><div><b>مؤشرات النجاح</b><p>' +
      escapeHtml(item.success_metrics_ar) + '</p></div><div><b>مسارات تمويل افتراضية</b><div class="track-list">' +
      item.financing_tracks_ar.map(track => '<span>' + escapeHtml(track) + '</span>').join("") +
      '</div></div><small class="muted">' + escapeHtml(item.caveat_ar) + '</small></article>'
    ).join("") || '<p class="muted">لا توجد مشروعات مطابقة.</p>';
  }

  function update() {
    updateControls();
    renderKpis();
    renderTrend();
    renderSectors();
    renderRegions();
    renderComparisons();
  }
  ["scenario", "sector", "region"].forEach((id) => $("#" + id).addEventListener("change", (event) => {
    state[id] = event.target.value;
    update();
  }));
  [["investment", "investmentRate"], ["productivity", "productivityGain"], ["horizon", "horizon"]].forEach(([id, key]) =>
    $("#" + id).addEventListener("input", (event) => {
      state[key] = Number(event.target.value);
      update();
    })
  );
  $("#reset").addEventListener("click", () => {
    Object.assign(state, data.defaults, { sector: "all", region: data.regions[0].id });
    update();
  });
  $("#export").addEventListener("click", () => {
    const payload = {
      classification: "synthetic_simulation_only",
      generatedAt: new Date().toISOString(),
      assumptions: assumptions(),
      sector: state.sector,
      region: state.region,
      nationalIndicators: sim.calculateScenario(allBase(), assumptions()),
      note: "All values are synthetic scenario outputs, not official statistics or forecasts."
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "enip-simulation-scenario.json";
    link.click();
    URL.revokeObjectURL(url);
  });
  $("#print").addEventListener("click", () => window.print());
  renderModules();
  renderProjects();
  $("#module-search").addEventListener("input", (event) => renderModules(event.target.value));
  $("#project-search").addEventListener("input", (event) => renderProjects(event.target.value));
  update();
})();
