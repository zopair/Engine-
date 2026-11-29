(() => {
  "use strict";

  const button = document.getElementById("engine-submit-task");
  const input = document.getElementById("engine-task-json");
  const status = document.getElementById("engine-bridge-status");
  const resultContent = document.getElementById("engine-result-content");
  const refreshButton = document.getElementById("engine-result-refresh");
  const resultsUrl = "https://raw.githubusercontent.com/zopair/Engine-/enip-results/results/latest.json";

  if (button && input && status) {
    button.addEventListener("click", () => {
      let task;
      try {
        task = JSON.parse(input.value);
      } catch {
        status.textContent = "تعذر فتح المهمة: صيغة JSON غير صحيحة.";
        return;
      }

      if (!task || typeof task !== "object" || Array.isArray(task) ||
          task.schema_version !== "1.0" || task.source_platform !== "ENIP" ||
          typeof task.module_id !== "string" || !task.module_id.trim() ||
          typeof task.objective !== "string" || !task.objective.trim() ||
          !Array.isArray(task.evidence) || !Array.isArray(task.constraints) ||
          !task.output_contract || typeof task.output_contract !== "object" ||
          !task.data_policy || typeof task.data_policy !== "object") {
        status.textContent = "تعذر فتح المهمة: تحقق من حقول عقد ENIP المطلوبة.";
        return;
      }

      const date = new Date().toISOString().slice(0, 10).replaceAll("-", "");
      task.task_id = `enip-${date}-${Date.now().toString(36)}`;
      input.value = JSON.stringify(task, null, 2);

      const title = `[ENIP] ${task.module_id} — ${task.task_id}`;
      const url = new URL("https://github.com/zopair/Engine-/issues/new");
      url.searchParams.set("title", title);
      url.searchParams.set("body", JSON.stringify(task, null, 2));
      status.textContent = "تم تجهيز مسودة المهمة. راجع محتواها ثم اضغط Submit new issue داخل GitHub لبدء التنفيذ.";
      window.open(url.toString(), "_blank", "noopener,noreferrer");
    });
  }

  function addText(parent, tag, value, className) {
    const element = document.createElement(tag);
    element.textContent = String(value ?? "");
    if (className) element.className = className;
    parent.appendChild(element);
    return element;
  }

  function renderResult(result) {
    if (!result || result.schema_version !== "1.0" ||
        typeof result.task_id !== "string" ||
        !["completed", "partial"].includes(result.status) ||
        typeof result.summary !== "string" ||
        !Array.isArray(result.findings) ||
        !Array.isArray(result.sources) ||
        !Array.isArray(result.limitations)) {
      throw new Error("عقد النتيجة غير صالح أو غير مكتمل.");
    }

    resultContent.replaceChildren();
    const meta = document.createElement("div");
    meta.className = "engine-result-meta";
    addText(meta, "span", result.status === "completed" ? "اكتملت المهمة" : "نتيجة جزئية",
      result.status === "completed" ? "engine-result-status complete" : "engine-result-status partial");
    addText(meta, "span", `رقم المهمة: ${result.task_id}`);
    if (result.generated_at) addText(meta, "span", `تاريخ الإنشاء: ${result.generated_at}`);
    resultContent.appendChild(meta);

    addText(resultContent, "p", result.summary, "engine-result-summary");
    addText(resultContent, "h4", `النتائج (${result.findings.length})`);
    if (result.findings.length) {
      const list = document.createElement("ul");
      list.className = "engine-result-list";
      result.findings.forEach((finding) => {
        if (finding && typeof finding.claim === "string") addText(list, "li", finding.claim);
      });
      resultContent.appendChild(list);
    } else {
      addText(resultContent, "p", "لم تُعتمد استنتاجات؛ لم تتوفر أدلة مسترجعة كافية.", "muted small");
    }

    addText(resultContent, "h4", `المصادر (${result.sources.length})`);
    const sources = document.createElement("ul");
    sources.className = "engine-result-list";
    result.sources.forEach((source) => {
      if (!source || typeof source.title !== "string" || typeof source.url !== "string") return;
      const item = document.createElement("li");
      const anchor = document.createElement("a");
      try {
        const parsed = new URL(source.url);
        if (parsed.protocol !== "https:") return;
        anchor.href = parsed.href;
      } catch {
        return;
      }
      anchor.target = "_blank";
      anchor.rel = "noopener noreferrer";
      anchor.textContent = source.title;
      item.appendChild(anchor);
      addText(item, "span", ` — ${source.status || "غير متحقق"}`, "muted small");
      if (source.excerpt) addText(item, "p", source.excerpt, "engine-result-excerpt");
      sources.appendChild(item);
    });
    resultContent.appendChild(sources);

    if (result.limitations.length) {
      addText(resultContent, "h4", "القيود وملاحظات التحقق");
      const limitations = document.createElement("ul");
      limitations.className = "engine-result-list";
      result.limitations.forEach((item) => {
        if (typeof item === "string") addText(limitations, "li", item);
      });
      resultContent.appendChild(limitations);
    }
  }

  async function loadLatestResult() {
    if (!resultContent) return;
    if (refreshButton) refreshButton.disabled = true;
    resultContent.replaceChildren();
    addText(resultContent, "p", "جارٍ تحميل آخر نتيجة منشورة…", "muted small");
    try {
      const response = await fetch(`${resultsUrl}?t=${Date.now()}`, {
        cache: "no-store",
        headers: { "Accept": "application/json" }
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      renderResult(await response.json());
    } catch (error) {
      resultContent.replaceChildren();
      addText(resultContent, "p",
        "لا توجد نتيجة منشورة بعد، أو تعذر الوصول إلى سجل النتائج. أعد المحاولة بعد اكتمال تشغيل ENGINE.",
        "muted small");
      addText(resultContent, "p", String(error.message || error), "muted small");
    } finally {
      if (refreshButton) refreshButton.disabled = false;
    }
  }

  if (refreshButton) refreshButton.addEventListener("click", loadLatestResult);
  loadLatestResult();
})();