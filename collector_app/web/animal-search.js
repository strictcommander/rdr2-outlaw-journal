(function () {
  "use strict";

  const aliases = {
    "Collared Peccary": ["领西猯", "西貒", "领西貒", "佩卡里", "Javelina", "Peccary"],
    "Deer": ["白尾鹿", "Whitetail Deer", "White-tailed Deer"],
    "Buck": ["白尾公鹿", "Whitetail Buck", "White-tailed Buck"],
    "Elk": ["落基山脉公麋鹿", "落基山脉母麋鹿", "Rocky Mountain Elk", "Wapiti"],
    "Moose": ["北美西部驼鹿", "北美西部公驼鹿", "Western Moose"],
    "Bear": ["灰熊", "大灰熊", "Grizzly Bear"],
    "Cougar": ["Puma", "Mountain Lion"]
  };

  function normalize(value) {
    return value.normalize("NFKC").toLowerCase().replace(/[-‐‑–]/g, " ").replace(/\s+/g, " ").trim();
  }

  function build(catalog, materialNames, includeSpecies = false) {
    const materials = new Map();
    for (const [name, id] of Object.entries(materialNames)) {
      if (name === id) continue;
      if (!materials.has(id)) materials.set(id, []);
      materials.get(id).push(name);
    }
    const speciesNames = new Map();
    if (includeSpecies) {
      for (const species of window.RDR2AnimalCatalog) {
        if (!species.materialId) continue;
        if (!speciesNames.has(species.materialId)) speciesNames.set(species.materialId, []);
        speciesNames.get(species.materialId).push(species.zh, species.en);
      }
    }
    const index = new Map();
    for (const [id, animal] of Object.entries(catalog)) {
      const variants = [...(aliases[animal.en] || []), ...(speciesNames.get(id) || [])];
      const names = [animal.zh, animal.en, ...variants].map(normalize);
      const terms = new Set(names);
      for (const name of materials.get(id) || []) {
        terms.add(normalize(name));
        // 沿用配方里的材料名称，允许输入“完美的西貒皮”等别名写法。
        for (const alias of variants) {
          const base = /[\u3400-\u9fff]/.test(alias) ? animal.zh : animal.en;
          if (name.includes(base)) terms.add(normalize(name.replace(base, alias)));
        }
      }
      index.set(id, {id, zh: animal.zh, en: animal.en, names, terms: Array.from(terms)});
    }
    return index;
  }

  function matches(animal, query) {
    const words = normalize(query);
    return !words || words.split(" ").every(word => animal.terms.some(term => term.includes(word)));
  }

  window.collectorAnimalSearch = {build, matches, normalize};
})();
