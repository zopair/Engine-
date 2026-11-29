(() => {
  const root = document.querySelector("#strategy-modules");
  if (!root) return;
  const labels = {
    current_state: "الوضع الحالي", opportunities: "الفجوة والفرص الاستراتيجية",
    national_alignment: "الارتباط بأولويات الدولة", global_context: "المشهد والشركاء الدوليون",
    projects: "المشروعات والمبادرات المقترحة", funding: "التمويل والشراكات",
    national_return: "العائد الوطني المتوقع", implementation_path: "مسار التنفيذ",
    risks_alternatives: "المخاطر والبدائل", success_metrics: "مؤشرات قياس النجاح",
    decision_required: "القرار أو التوجيه المطلوب"
  };
  const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
  const render = (catalog, references, query = "") => {
    const term = query.trim().toLocaleLowerCase("ar");
    const modules = catalog.modules.filter((item) =>
      [item.name_ar, item.executive_summary, item.current_state, item.opportunities, item.national_alignment]
        .join(" ").toLocaleLowerCase("ar").includes(term)
    );
    root.querySelector("[data-module-count]").textContent = modules.length + " من " + catalog.modules.length + " محوراً";
    root.querySelector("[data-module-list]").innerHTML = modules.map((item) => {
      const sections = Object.entries(labels).map(([key, label]) =>
        '<section class="strategy-detail"><h4>' + label + '</h4><p>' + escapeHtml(item[key]) + '</p></section>'
      ).join("");
      const nationalRefs = (item.national_reference_ids || []).map((id) => references.references.find((ref) => ref.id === id)).filter(Boolean);
      const nationalReferenceHtml = nationalRefs.map((ref) =>
        '<a href="' + escapeHtml(ref.url) + '" target="_blank" rel="noopener noreferrer">' +
        escapeHtml(ref.title_ar) + ' · ' + escapeHtml(ref.publication_date) + ' ↗</a>'
      ).join("");
      const sources = item.sources.map((source) =>
        '<a href="' + escapeHtml(source.url) + '" target="_blank" rel="noopener noreferrer">' +
        escapeHtml(source.label) + ' ↗</a>'
      ).join("");
      return '<details class="strategy-card"><summary><span class="strategy-number">' +
        String(item.number).padStart(2, "0") + '</span><span class="strategy-card-title"><strong>' +
        escapeHtml(item.name_ar) + '</strong><small>' + escapeHtml(item.executive_summary) +
        '</small></span><span class="strategy-open">＋</span></summary><div class="strategy-body">' +
        '<div class="strategy-lead"><b>لماذا هذا المحور مهم؟</b><p>' + escapeHtml(item.executive_summary) +
        '</p></div><div class="strategy-details">' + sections +
        '</div><section class="strategy-detail"><h4>المصادر المرجعية للبدء</h4><div class="strategy-sources">' + sources +
        '</div></section><p class="strategy-caveat">' + escapeHtml(item.data_note) + '</p></div></details>';
    }).join("") || '<p class="muted">لا توجد محاور تطابق عبارة البحث.</p>';
  };
  Promise.all([fetch("data/strategy/modules.json"), fetch("data/strategy/national-references.json")])
    .then(async ([modulesResponse, referencesResponse]) => {
      if (!modulesResponse.ok || !referencesResponse.ok) throw new Error("تعذر تحميل ملفات الاستراتيجية");
      return Promise.all([modulesResponse.json(), referencesResponse.json()]);
    })
    .then(([catalog, references]) => {
      render(catalog, references);
      root.querySelector("[data-module-search]").addEventListener("input", (event) => render(catalog, references, event.target.value));
      root.querySelector("[data-expand-modules]").addEventListener("click", () => {
        root.querySelectorAll(".strategy-card").forEach((card) => { card.open = true; });
      });
      root.querySelector("[data-collapse-modules]").addEventListener("click", () => {
        root.querySelectorAll(".strategy-card").forEach((card) => { card.open = false; });
      });
    })
    .catch(() => { root.querySelector("[data-module-list]").textContent = "تعذر تحميل دليل المحاور الاستراتيجية."; });
})();
