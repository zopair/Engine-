const state = { data: null, selectedSector: "all" };
const $ = (selector) => document.querySelector(selector);
const number = (value) => new Intl.NumberFormat("ar-EG", { maximumFractionDigits: 1 }).format(value);

async function loadData() {
  const [indicators, sources] = await Promise.all([
    fetch("data/demo-indicators.json").then((response) => {
      if (!response.ok) throw new Error("تعذر تحميل مجموعة المؤشرات");
      return response.json();
    }),
    fetch("data/sources.json").then((response) => {
      if (!response.ok) throw new Error("تعذر تحميل سجل المصادر");
      return response.json();
    })
  ]);
  state.data = { indicators, sources };
  render();
  await Promise.all([loadOfficialData(), loadCapmasData(), loadGrantsAtlas(), loadProjectFactory()]);
}

async function loadGrantsAtlas() {
  const status = $("#grants-status");
  try {
    const response = await fetch("data/funding/global-grants-atlas.json");
    if (!response.ok) throw new Error("Grant catalog unavailable");
    const catalog = await response.json();
    renderGrantsAtlas(catalog);
    status.textContent = catalog.opportunities.length + " فرص مسجلة · تحقق " + catalog.verified_on;
  } catch {
    status.textContent = "تعذر تحميل سجل المنح.";
    $("#grant-grid").innerHTML = '<div class="panel">تعذر تحميل أطلس المنح. راجع ملف البيانات وسجل التحقق.</div>';
  }
}

function renderGrantsAtlas(catalog) {
  const items = catalog.opportunities;
  const openCount = items.filter((item) => item.status === "open").length;
  const recurringCount = items.filter((item) => item.status === "programme_open_calls_vary").length;
  const closedCount = items.filter((item) => item.status === "cycle_closed" ||
    item.status === "country_programme_no_current_call_verified").length;
  $("#grants-disclaimer").textContent = catalog.disclaimer_ar;
  $("#grants-summary").innerHTML = [
    ["دعوات مفتوحة الآن", openCount],
    ["برامج بدعوات متغيرة", recurringCount],
    ["دورات مغلقة / بلا دعوة حالية", closedCount]
  ].map((item) => '<div><strong>' + number(item[1]) + '</strong><span>' + item[0] + '</span></div>').join("");
  const labels = {
    open: "دعوة مفتوحة",
    programme_open_calls_vary: "برنامج مستمر · الدعوات حسب الجدول",
    cycle_closed: "دورة 2026 مغلقة",
    country_programme_no_current_call_verified: "برنامج قطري · لا توجد دعوة مفتوحة مؤكدة"
  };
  $("#grant-grid").innerHTML = items.map((item) =>
    '<article class="grant-card"><div class="grant-card-top"><span class="grant-status ' + item.status + '">' +
    labels[item.status] + '</span><span class="grant-funder">' + item.funder + '</span></div>' +
    '<h3>' + item.name_ar + '</h3><p class="grant-theme">' + item.themes_ar.join(" · ") + '</p>' +
    '<div class="grant-facts"><div><small>قيمة التمويل</small><strong>' + item.amount + '</strong></div>' +
    '<div><small>آخر موعد / حالة الدورة</small><strong>' + item.deadline + '</strong></div></div>' +
    '<div class="grant-eligibility"><b>نفاذ الجهات المصرية</b><p>' + item.lead_eligibility_ar + '</p>' +
    '<p class="grant-caveat">' + item.eligibility_caveat_ar + '</p></div>' +
    '<div class="grant-next"><b>الخطوة الوطنية المقترحة</b><p>' + item.next_action_ar + '</p></div>' +
    '<a href="' + item.source_url + '" target="_blank" rel="noopener noreferrer">المرجع الرسمي وشروط البرنامج ↗</a>' +
    '<small class="grant-verified">آخر تحقق: ' + item.verified_on + ' · ' + item.source_type + '</small></article>'
  ).join("");
}

async function loadProjectFactory() {
  try {
    const [projectResponse, grantResponse] = await Promise.all([
      fetch("data/funding/grant-ready-projects.json"),
      fetch("data/funding/global-grants-atlas.json")
    ]);
    if (!projectResponse.ok || !grantResponse.ok) throw new Error("Project factory data unavailable");
    const [catalog, grants] = await Promise.all([projectResponse.json(), grantResponse.json()]);
    renderProjectFactory(catalog, grants);
    $("#projects-status").textContent = catalog.projects.length + " نموذج مشروع · " + catalog.verified_on;
  } catch {
    $("#projects-status").textContent = "تعذر تحميل محفظة المشروعات.";
    $("#project-grid").innerHTML = '<div class="panel">تعذر تحميل محفظة المشروعات.</div>';
  }
}

function renderProjectFactory(catalog, grants) {
  const grantNames = Object.fromEntries(grants.opportunities.map((item) => [item.id, item.name_ar]));
  $("#projects-policy").textContent = catalog.policy_ar;
  $("#project-gates").innerHTML = '<strong>بوابات التأهيل قبل التقديم</strong><div>' +
    catalog.required_gates.map((gate) => '<span>' + ({
      national_owner_and_mandate: "مالك المشروع والتفويض",
      problem_and_baseline_evidence: "المشكلة وخط الأساس",
      technical_feasibility: "الجدوى الفنية",
      economic_and_financial_feasibility: "الجدوى الاقتصادية والمالية",
      environmental_and_social_safeguards: "الضمانات البيئية والاجتماعية",
      procurement_and_implementation_capacity: "التنفيذ والمشتريات",
      grant_call_eligibility_and_partner_roles: "أهلية الدعوة والشركاء",
      measurable_outcomes_and_monitoring: "الأثر والقياس"
    }[gate] || gate) + '</span>').join("") + '</div>';
  const renderProjects = (query = "") => {
    const normalized = query.trim().toLocaleLowerCase("ar");
    const filtered = catalog.projects.filter((item) =>
      [item.name_ar, item.sector_ar, item.geographic_scope_ar, item.concept_ar]
        .join(" ").toLocaleLowerCase("ar").includes(normalized)
    );
    $("#project-grid").innerHTML = filtered.map((item, index) =>
      '<article class="project-card"><div class="project-card-top"><span class="project-number">' +
      String(index + 1).padStart(2, "0") + '</span><span class="project-sector">' + item.sector_ar + '</span></div>' +
      '<h3>' + item.name_ar + '</h3><p>' + item.concept_ar + '</p>' +
      '<div class="project-scope"><b>النطاق المكاني المقترح</b><span>' + item.geographic_scope_ar + '</span></div>' +
      '<div class="project-detail"><b>متطلبات الجاهزية</b><p>' + item.readiness_requirements_ar + '</p></div>' +
      '<div class="project-detail"><b>مؤشرات النجاح المقترحة</b><p>' + item.success_metrics_ar + '</p></div>' +
      '<div class="project-funding"><b>مسارات المنح المرشحة — غير مؤكدة</b><div>' +
      item.grant_programme_ids.map((id) => '<span>' + (grantNames[id] || id) + '</span>').join("") + '</div></div>' +
      '<small class="project-caveat">' + item.caveat_ar + '</small></article>'
    ).join("") || '<div class="panel">لا توجد مشروعات تطابق البحث.</div>';
  };
  renderProjects();
  $("#project-search").addEventListener("input", (event) => renderProjects(event.target.value));
}

function activeIndicators() {
  return state.data.indicators.indicators.filter((item) =>
    state.selectedSector === "all" || item.sector_id === state.selectedSector
  );
}

function renderFilters() {
  const filter = $("#sector-filter");
  const sectors = state.data.indicators.sectors;
  filter.innerHTML = '<option value="all">جميع القطاعات</option>' +
    sectors.map((sector) => '<option value="' + sector.id + '">' + sector.name_ar + '</option>').join("");
  filter.value = state.selectedSector;
}

function renderKpis() {
  const items = activeIndicators();
  const cards = items.slice(0, 4);
  $("#kpi-grid").innerHTML = cards.map((item) =>
    '<article class="kpi-card"><div class="kpi-top"><span>' + item.name_ar + '</span><span class="kpi-icon">' + item.icon + '</span></div>' +
    '<div class="kpi-value">' + number(item.observations[item.observations.length - 1].value) + '</div>' +
    '<div class="kpi-foot">' + item.unit_ar + ' · ' + item.period_label + '</div></article>'
  ).join("") || '<div class="panel">لا توجد مؤشرات لهذا القطاع.</div>';
}

function renderTrend() {
  const item = activeIndicators()[0];
  if (!item) return;
  $("#trend-title").textContent = item.name_ar;
  $("#trend-unit").textContent = item.unit_ar;
  const values = item.observations.map((point) => point.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const spread = max - min || 1;
  const points = values.map((value, index) => ({
    x: 18 + index * 91,
    y: 166 - ((value - min) / spread) * 125
  }));
  const path = points.map((point, index) => (index ? "L" : "M") + point.x + " " + point.y).join(" ");
  const area = path + " L " + points[points.length - 1].x + " 180 L " + points[0].x + " 180 Z";
  const grid = [45, 90, 135, 180].map((y) => '<line x1="10" y1="' + y + '" x2="390" y2="' + y + '" stroke="#26374d" stroke-dasharray="3 5"/>').join("");
  const dots = points.map((point) => '<circle cx="' + point.x + '" cy="' + point.y + '" r="4" fill="#d5ad61" stroke="#101a29" stroke-width="2"/>').join("");
  $("#trend-chart").innerHTML = '<svg viewBox="0 0 400 190" preserveAspectRatio="none" aria-hidden="true">' + grid +
    '<defs><linearGradient id="trendFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#d5ad61" stop-opacity=".25"/><stop offset="1" stop-color="#d5ad61" stop-opacity="0"/></linearGradient></defs>' +
    '<path d="' + area + '" fill="url(#trendFill)"/><path d="' + path + '" fill="none" stroke="#d5ad61" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>' + dots + '</svg>';
  $("#insight-text").textContent = item.description_ar + " القيم المعروضة اصطناعية ولا تمثل قياساً رسمياً.";
}

function renderSectors() {
  $("#sector-grid").innerHTML = state.data.indicators.sectors.map((sector) =>
    '<button class="sector-card ' + (state.selectedSector === sector.id ? "selected" : "") + '" data-sector="' + sector.id + '" type="button">' +
    '<span class="sector-symbol">' + sector.icon + '</span><strong>' + sector.name_ar + '</strong><small>' + sector.description_ar + '</small></button>'
  ).join("");
  $("#sector-grid").querySelectorAll("[data-sector]").forEach((button) => {
    button.addEventListener("click", () => {
      state.selectedSector = button.dataset.sector;
      render();
    });
  });
}

function renderRegions() {
  $("#region-table").innerHTML = state.data.indicators.regions.map((region) =>
    "<tr><td>" + region.label + "</td><td>" + number(region.service_index) + "</td><td>" + number(region.investment_index) +
    "</td><td>" + number(region.completeness) + "%</td><td><span class='table-status'>عينة تجريبية</span></td></tr>"
  ).join("");
}

async function loadOfficialData() {
  const status = $("#official-data-status");
  const table = $("#official-data-table");
  try {
    const response = await fetch("data/official/world-bank-egypt.json");
    if (!response.ok) throw new Error("No published snapshot");
    const dataset = await response.json();
    const rows = dataset.indicators.map((item) => {
      const latest = [...item.observations].reverse().find((point) => point.value !== null);
      return "<tr><td>" + item.name_ar + "</td><td>" + (latest ? latest.year : "—") +
        "</td><td>" + (latest ? number(latest.value) : "غير متاح") + "</td><td>" + item.unit_ar +
        "</td><td><a href=\"" + item.source.api_url + "\" target=\"_blank\" rel=\"noopener noreferrer\">World Bank ↗</a></td></tr>";
    }).join("");
    table.innerHTML = rows || '<tr><td colspan="5">لا توجد مشاهدات منشورة لهذه المجموعة.</td></tr>';
    status.textContent = "تاريخ الاستيراد: " + new Date(dataset.retrieved_at).toLocaleString("ar-EG") +
      " · " + dataset.indicators.length + " مؤشرات · " + dataset.period.start_year + "–" + dataset.period.end_year;
  } catch {
    status.textContent = "لا توجد لقطة بيانات مستوردة حالياً. شغّل سير عمل التحديث اليدوي.";
  }
}

async function loadCapmasData() {
  const status = $("#capmas-data-status");
  const table = $("#capmas-data-table");
  const quality = $("#capmas-quality-note");
  try {
    const [response, analysisResponse] = await Promise.all([
      fetch("data/official/capmas-economic-census-2022-2023.json"),
      fetch("data/derived/capmas-analysis.json")
    ]);
    if (!response.ok || !analysisResponse.ok) throw new Error("CAPMAS data or analysis unavailable");
    const [dataset, analysis] = await Promise.all([response.json(), analysisResponse.json()]);
    renderCapmasAnalytics(analysis);
    const reported = dataset.reported_national_totals;
    const sorted = [...dataset.governorates].sort((a, b) => b.total_establishments - a.total_establishments);
    const topFive = sorted.slice(0, 5).reduce((sum, row) => sum + row.total_establishments, 0);
    const topFiveShare = topFive / reported.total_establishments * 100;
    const summary = [
      reported.total_establishments,
      reported.private_establishments,
      reported.public_establishments,
      topFiveShare.toFixed(2) + "%",
      reported.employees_end_of_year
    ];
    $("#capmas-summary").innerHTML = [
      ["إجمالي المنشآت المنشور", summary[0], "CAPMAS · 2022/2023", "▦"],
      ["منشآت القطاع الخاص", summary[1], "وفق الجدول الرسمي", "◈"],
      ["منشآت القطاع العام والأعمال العام", summary[2], "وفق الجدول الرسمي", "▤"],
      ["حصة أكبر خمس محافظات", summary[3], "محسوبة من بيانات المحافظات", "↗"],
      ["المشتغلون بنهاية العام", summary[4], "داخل المنشآت المشمولة بالتعداد", "◉"]
    ].map((item) =>
      '<article class="kpi-card"><div class="kpi-top"><span>' + item[0] + '</span><span class="kpi-icon">' + item[3] + '</span></div>' +
      '<div class="kpi-value">' + (typeof item[1] === "number" ? number(item[1]) : item[1]) + '</div><div class="kpi-foot">' + item[2] + '</div></article>'
    ).join("");
    table.innerHTML = sorted.map((row) =>
      "<tr><td>" + row.name_ar + "</td><td>" + number(row.total_establishments) + "</td><td>" +
      number(row.total_establishments / reported.total_establishments * 100) + "%</td><td>" +
      number(row.private_establishments) + "</td><td>" + number(row.public_establishments) + "</td><td>" + number(row.employees_end_of_year) + "</td></tr>"
    ).join("");
    status.textContent = dataset.dataset_name_ar + " · " + dataset.governorates.length + " محافظة · الجدول " + dataset.table_number;
    const governorateTotal = dataset.governorates.reduce((sum, row) => sum + row.total_establishments, 0);
    const difference = governorateTotal - reported.total_establishments;
    const employeeRowsTotal = dataset.governorates.reduce((sum, row) => sum + row.employees_end_of_year, 0);
    const employeeDifference = employeeRowsTotal - reported.employees_end_of_year;
    const establishmentNote = difference === 0
      ? "إجمالي المنشآت: مطابق."
      : "إجمالي المنشآت: فرق " + number(Math.abs(difference)) + " منشأة بين مجموع المحافظات والإجمالي المنشور.";
    const employeeNote = employeeDifference === 0
      ? "المشتغلون: مطابق."
      : "المشتغلون: فرق " + number(Math.abs(employeeDifference)) + " فرد بين مجموع المحافظات والإجمالي المنشور.";
    quality.textContent = establishmentNote + " " + employeeNote +
      " يذكر CAPMAS أن فروق جمع التفاصيل قد تنتج عن التقريب؛ لم يتم تعديل أي قيمة.";
  } catch {
    status.textContent = "تعذر تحميل مجموعة CAPMAS.";
    quality.textContent = "لا توجد بيانات معروضة.";
  }
}

function renderCapmasAnalytics(analysis) {
  const establishmentShare = analysis.top_five_establishments.share_pct;
  const employmentShare = analysis.top_five_employment.share_pct;
  $("#capmas-concentration-chart").innerHTML = [
    ["المنشآت", establishmentShare],
    ["المشتغلون", employmentShare]
  ].map((item) =>
    '<div class="concentration-item"><div class="concentration-label"><span>' + item[0] +
    '</span><strong>' + number(item[1]) + '%</strong></div><div class="concentration-track"><span style="width:' +
    item[1] + '%"></span></div></div>'
  ).join("");
  $("#capmas-concentration-note").textContent =
    "أكبر خمس محافظات تستحوذ على " + number(employmentShare) +
    "% من المشتغلين مقابل " + number(establishmentShare) +
    "% من المنشآت؛ فرق التركّز " +
    number(analysis.employment_vs_establishment_concentration_gap_pp) + " نقطة مئوية.";
  $("#capmas-intensity-table").innerHTML = analysis.top_five_employment_intensity.map((row) =>
    "<tr><td>" + row.name_ar + "</td><td>" + number(row.employees_per_establishment) + "</td></tr>"
  ).join("");

  const activity = analysis.economic_activity;
  if (activity) {
    const topRows = activity.sectors.slice(0, 8);
    const maxShare = Math.max(...topRows.map((row) => row.share_pct));
    $("#capmas-sector-chart").innerHTML = topRows.map((row) =>
      '<div class="sector-bar-row"><div class="sector-bar-label"><span>' + row.name_ar +
      '</span><strong>' + number(row.share_pct) + '%</strong></div><div class="concentration-track"><span style="width:' +
      (row.share_pct / maxShare * 100) + '%"></span></div></div>'
    ).join("");
    $("#capmas-sector-table").innerHTML = activity.sectors.map((row) =>
      "<tr><td>" + row.name_ar + "</td><td>" + number(row.total_establishments) +
      "</td><td>" + number(row.share_pct) + "%</td><td>" + number(row.private_share_pct) +
      "%</td><td>" + number(row.public_share_pct) + "%</td></tr>"
    ).join("");
    $("#capmas-sector-analysis-note").textContent =
      "أكبر ثلاث مجموعات نشاط تمثل " + number(activity.top_three_share_pct) +
      "% من إجمالي المنشآت المنشور. هذا تركّز في عدد المنشآت وليس في الناتج أو القيمة المضافة.";
  }
}

function renderSources() {
  $("#source-grid").innerHTML = state.data.sources.sources.map((source) =>
    '<article class="source-card"><div class="source-meta">' + source.type_ar + '</div><h4>' + source.name_ar + '</h4><p>' + source.description_ar +
    '</p><a href="' + source.url + '" target="_blank" rel="noopener noreferrer">زيارة المصدر المرجعي ↗</a></article>'
  ).join("");
}

function render() {
  renderFilters();
  renderKpis();
  renderTrend();
  renderSectors();
  renderRegions();
  renderSources();
}

$("#sector-filter").addEventListener("change", (event) => {
  state.selectedSector = event.target.value;
  render();
});
$("#about-button").addEventListener("click", () => $("#about-dialog").showModal());
$("#close-dialog").addEventListener("click", () => $("#about-dialog").close());

loadData().catch((error) => {
  $("#kpi-grid").innerHTML = '<div class="panel" role="alert">تعذر تحميل بيانات العرض. افتح المشروع عبر خادم محلي أو GitHub Pages بدلاً من فتح الملف مباشرة.</div>';
  console.error(error);
});
