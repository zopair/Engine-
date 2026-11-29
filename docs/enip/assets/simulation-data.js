(() => {
  "use strict";
  const sectors = [
    { id:"economy", name:"الاقتصاد الكلي", activity:100, employment:1250, exports:100, services:72, description:"مؤشرات النشاط والتوازن الاقتصادي" },
    { id:"industry", name:"الصناعة", activity:92, employment:980, exports:88, services:68, description:"القدرة الصناعية والتشغيل" },
    { id:"trade", name:"التجارة والتصدير", activity:89, employment:620, exports:92, services:70, description:"حركة التجارة والقدرة التصديرية" },
    { id:"agriculture", name:"الزراعة والأمن الغذائي", activity:95, employment:840, exports:86, services:74, description:"الإنتاج الزراعي وسلاسل الإمداد" },
    { id:"energy", name:"الطاقة والمياه", activity:91, employment:310, exports:78, services:81, description:"كفاءة الطاقة والموارد" },
    { id:"tourism", name:"السياحة", activity:97, employment:540, exports:96, services:76, description:"الجذب السياحي والخدمات" },
    { id:"logistics", name:"النقل واللوجستيات", activity:90, employment:430, exports:84, services:69, description:"الموانئ والنقل وسلاسل الإمداد" },
    { id:"digital", name:"الاتصالات والاقتصاد الرقمي", activity:94, employment:390, exports:90, services:83, description:"البنية الرقمية والخدمات التقنية" }
  ];
  const names = [
    "القاهرة","الجيزة","الإسكندرية","الدقهلية","البحر الأحمر","البحيرة","الفيوم","الغربية","الإسماعيلية",
    "المنوفية","المنيا","القليوبية","الوادي الجديد","السويس","أسوان","أسيوط","بني سويف","بورسعيد",
    "دمياط","الشرقية","جنوب سيناء","كفر الشيخ","مطروح","الأقصر","قنا","شمال سيناء","سوهاج"
  ];
  const regions = names.map((name, index) => ({
    id: "region-" + (index + 1),
    name,
    serviceIndex: 57 + ((index * 13 + 7) % 37),
    investmentIndex: 54 + ((index * 17 + 11) % 42),
    jobs: 18 + ((index * 29 + 13) % 95)
  }));
  globalThis.ENIP_SIMULATION_DATA = Object.freeze({
    classification: "synthetic_simulation_only",
    version: "1.0",
    sectors,
    regions,
    defaults: { scenario:"balanced", investmentRate:15, productivityGain:8, horizon:5 }
  });
})();
