// Everything the site says about models, results, baselines and data comes from
// data/site.json, written by `gitambi site-data` from the registry and the evaluation
// reports. This file only draws it; it never adds a number of its own.
(function () {
  "use strict";
  var G = window.G, el = G.el, bi = G.bi, put = G.put, pct = G.pct, $ = G.$;

  var FAMILY = {
    shruti: { page: "shruti.html", task: ["बोली → पाठ", "Speech → text"] },
    swar: { page: "swar.html", task: ["पाठ → आवाज", "Text → speech"] },
    akshar: { page: "akshar.html", task: ["तस्बिर → पाठ", "Image → text"] },
    bodh: { page: "bodh.html", task: ["नेपाली कुराकानी", "Nepali chat"] },
  };
  var DATASET = {
    "all": ["पूरा test set", "full test set"],
    "fleurs-ne": ["FLEURS नेपाली test", "FLEURS Nepali test"],
    "openslr-54": ["OpenSLR 54 test", "OpenSLR 54 test"],
    "indicvoices-ne": ["IndicVoices नेपाली test", "IndicVoices Nepali test"],
  };
  var dataset = function (id) { return DATASET[id] || [id, id]; };

  // What a result measured, in both languages.
  function testName(r) {
    if (r.kind === "speech") { var d = dataset(r.dataset); return [d[0] + ", " + r.clips + " clip", d[1] + ", " + r.clips + " clips"]; }
    if (r.kind === "reading") return ["Belebele नेपाली पठन-बोध, " + r.questions + " प्रश्न", "Belebele Nepali reading comprehension, " + r.questions + " questions"];
    if (r.kind === "voice") return ["बोलेको आवाज " + r.recogniser + " ले फेरि पाठमा बदल्दा, " + r.sentences + " वाक्य",
      "speech read back by " + r.recogniser + ", " + r.sentences + " sentences"];
    if (r.kind === "ocr") return r.condition === "degraded"
      ? ["scan जस्तो धमिलो पारिएको छापिएको पाठ, " + r.images + " तस्बिर, " + r.fonts + " font", "print roughened like a scan, " + r.images + " images, " + r.fonts + " fonts"]
      : ["सफा छापिएको पाठ, " + r.images + " तस्बिर, " + r.fonts + " font", "clean print, " + r.images + " images, " + r.fonts + " fonts"];
    return ["छोटा नेपाली प्रश्न, " + r.questions + " वटा", "short Nepali questions, " + r.questions];
  }
  // The headline figure: [label, value, lower-is-better].
  function headline(r) {
    if (r.kind === "speech") return ["WER", pct(r.wer), true];
    if (r.kind === "ocr" || r.kind === "voice") return ["CER", pct(r.cer), true];
    if (r.kind === "reading") return [null, pct(r.accuracy), false];
    return [null, r.correct + " / " + r.questions, false];
  }
  function secondary(r) {
    if (r.kind === "speech") return "CER " + pct(r.cer);
    if (r.kind === "ocr" || r.kind === "voice") return "WER " + pct(r.wer);
    if (r.kind === "reading") return bi("अड्कलले " + pct(r.chance), "chance " + pct(r.chance));
    return r.tokens_per_s ? r.tokens_per_s + " tokens/s" : "";
  }

  function resultNode(r) {
    var box = el("div", "result");
    var h = headline(r);
    box.appendChild(el("b", null, (h[0] ? h[0] + " " : "") + h[1]));
    var sec = secondary(r);
    if (sec) { box.appendChild(document.createTextNode(" · ")); box.appendChild(typeof sec === "string" ? document.createTextNode(sec) : sec); }
    box.appendChild(document.createTextNode(" · "));
    var t = testName(r);
    box.appendChild(bi(t[0], t[1]));
    box.appendChild(el("span", "src", r.measured_at + " · " + r.report));
    return box;
  }

  function badge(m) {
    var frag = document.createDocumentFragment();
    if (m.in_use) {
      var use = el("span", "tag use");
      use.appendChild(bi("प्रयोगमा", "In use"));
      frag.appendChild(use);
    }
    var kind = el("span", m.untouched_base ? "tag base" : "tag");
    kind.appendChild(m.untouched_base
      ? bi("आधार model, Gitambi को तालिम बाँकी", "Base model, not yet trained by Gitambi")
      : bi("Gitambi ले थप तालिम दिएको", "Fine-tuned by Gitambi"));
    frag.appendChild(kind);
    return frag;
  }

  function modelNode(m) {
    var box = el("article", "model card");
    box.appendChild(el("h3", "id", m.id));
    box.appendChild(badge(m));
    var dl = el("dl");
    [[bi("आधार", "Base"), m.base_model], [bi("प्रकार", "Kind"), m.kind], [bi("Licence", "Licence"), m.license_note], [bi("मिति", "Date"), m.created_at]]
      .forEach(function (pair) {
        var dt = el("dt");
        dt.appendChild(pair[0]);
        dl.appendChild(dt);
        dl.appendChild(el("dd", null, pair[1] || "-"));
      });
    box.appendChild(dl);
    if (m.results.length) m.results.forEach(function (r) { box.appendChild(resultNode(r)); });
    else {
      var empty = el("p", "empty");
      empty.appendChild(bi("शुद्धता: नापिएको छैन।", "Accuracy: not measured."));
      box.appendChild(empty);
    }
    return box;
  }

  function sortModels(list) {
    return list.slice().sort(function (a, b) {
      return (b.in_use - a.in_use) || b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id);
    });
  }
  var inUse = function (data, family) { return data.models.filter(function (m) { return m.family === family && m.in_use; })[0]; };

  // ------------------------------------------------------------ renderers
  function renderNow(data) {
    var list = $("now");
    if (!list) return;
    list.textContent = "";
    data.families.forEach(function (f) {
      var m = inUse(data, f.id), li = el("li"), a = el("a");
      a.href = FAMILY[f.id] ? FAMILY[f.id].page : "#";
      var task = el("span", "task");
      task.appendChild(FAMILY[f.id] ? bi(FAMILY[f.id].task[0], FAMILY[f.id].task[1]) : document.createTextNode(f.task));
      a.appendChild(task);
      a.appendChild(el("span", "id", m ? m.id : "—"));
      if (m && m.untouched_base) {
        var tag = el("span", "tag base");
        tag.appendChild(bi("आधार", "base"));
        a.appendChild(tag);
      }
      li.appendChild(a);
      list.appendChild(li);
    });
  }

  function renderProducts(data) {
    var host = $("products");
    if (!host) return;
    host.textContent = "";
    data.families.forEach(function (f) {
      var meta = FAMILY[f.id] || { page: "#", task: [f.task, f.task] };
      var card = el("a", "product card");
      card.href = meta.page;
      var task = el("span", "eyebrow");
      task.appendChild(bi(meta.task[0], meta.task[1]));
      card.appendChild(task);
      card.appendChild(el("h3", null, f.name));
      card.appendChild(el("p", "ne", f.name_ne + " · " + f.meaning));
      var m = inUse(data, f.id);
      var line = el("p", "muted small");
      if (m && m.results.length) {
        var h = headline(m.results[0]), t = testName(m.results[0]);
        line.appendChild(el("b", "figure", (h[0] ? h[0] + " " : "") + h[1]));
        line.appendChild(document.createTextNode(" "));
        line.appendChild(bi(t[0], t[1]));
      } else {
        line.appendChild(bi("शुद्धता: अझै नापिएको छैन", "Accuracy: not measured yet"));
      }
      card.appendChild(line);
      if (m) card.appendChild(el("span", "id small", m.id));
      var more = el("span", "more");
      more.appendChild(bi("विवरण हेर्नुहोस् →", "Learn more →"));
      card.appendChild(more);
      host.appendChild(card);
    });
  }

  function renderStats(data) {
    var host = $("stats");
    if (!host) return;
    var measured = data.models.reduce(function (n, m) { return n + m.results.length; }, 0);
    var tuned = data.models.filter(function (m) { return !m.untouched_base; }).length;
    var stats = [
      [data.families.length, "model परिवार", "model families"],
      [data.models.length, "दर्ता भएका model", "registered models"],
      [tuned, "Gitambi ले तालिम दिएका", "fine-tuned by Gitambi"],
      [measured, "प्रकाशित नापजोख", "published measurements"],
      [data.datasets.length, "licence प्रमाणित dataset", "licence-verified datasets"],
    ];
    host.textContent = "";
    stats.forEach(function (s) {
      var item = el("div", "stat");
      item.appendChild(el("b", null, String(s[0])));
      var label = el("span");
      label.appendChild(bi(s[1], s[2]));
      item.appendChild(label);
      host.appendChild(item);
    });
  }

  function renderFamily(data) {
    G.all("[data-family-models]").forEach(function (host) {
      var family = host.dataset.familyModels;
      var models = sortModels(data.models.filter(function (m) { return m.family === family; }));
      host.textContent = "";
      if (!models.length) {
        var p = el("p", "empty");
        p.appendChild(bi("अझै कुनै model छैन।", "No model yet."));
        host.appendChild(p);
      }
      models.forEach(function (m) { host.appendChild(modelNode(m)); });
    });
    G.all("[data-family-inuse]").forEach(function (node) {
      var m = inUse(data, node.dataset.familyInuse);
      node.textContent = m ? m.id : "—";
    });
  }

  // Our model beside other publishers' models on the same test.
  function sameTest(a, b) {
    return a.kind === b.kind && (a.kind === "speech" ? a.dataset === b.dataset : a.condition === b.condition);
  }
  function renderCompare(data) {
    G.all("[data-compare]").forEach(function (host) {
      var family = host.dataset.compare;
      var rows = [];
      // Each baseline sits beside the Gitambi models built on it; one that no Gitambi model
      // is built on sits beside the model in use.
      var short = function (name) { return String(name || "").split(/[\s(]/)[0].split("/").pop().toLowerCase(); };
      data.baselines.filter(function (b) { return !family || b.family === family; }).forEach(function (base) {
        var peers = data.models.filter(function (m) { return m.family === base.family; });
        var built = peers.filter(function (m) { return short(m.base_model) === short(base.model); });
        (built.length ? built : peers.filter(function (m) { return m.in_use; })).forEach(function (m) {
          m.results.forEach(function (r) { if (sameTest(r, base)) rows.push([m, r, base]); });
        });
      });
      host.textContent = "";
      if (!rows.length) {
        var p = el("p", "empty");
        p.appendChild(bi("तुलना अझै नापिएको छैन।", "No comparison measured yet."));
        host.appendChild(p);
        return;
      }
      var table = el("table", "data");
      var head = el("tr");
      [bi("Test", "Test"), bi("Gitambi model", "Gitambi model"), bi("अर्को प्रकाशकको model (तुलनाका लागि)", "Other publisher's model (baseline)")]
        .forEach(function (h) { var th = el("th"); th.appendChild(h); head.appendChild(th); });
      var thead = el("thead"); thead.appendChild(head); table.appendChild(thead);
      var body = el("tbody");
      rows.forEach(function (row) {
        var m = row[0], r = row[1], base = row[2], tr = el("tr");
        var t = testName(r), h = headline(r), hb = headline(base);
        var td = el("td"); td.appendChild(bi(t[0], t[1])); tr.appendChild(td);
        td = el("td");
        var better = h[2] ? (r[h[0].toLowerCase()] <= base[h[0].toLowerCase()]) : true;
        td.appendChild(el("b", better ? "figure good" : "figure", h[0] + " " + h[1]));
        td.appendChild(el("span", "id small block", m.id));
        if (m.untouched_base) {
          var tag = el("span", "tag base");
          tag.appendChild(bi("आधार model, Gitambi को तालिम बाँकी", "base model, not trained by Gitambi"));
          td.appendChild(tag);
        }
        tr.appendChild(td);
        td = el("td");
        td.appendChild(el("b", "figure", hb[0] + " " + hb[1]));
        td.appendChild(el("span", "id small block", base.model));
        tr.appendChild(td);
        body.appendChild(tr);
      });
      table.appendChild(body);
      host.appendChild(table);
      var note = el("p", "fine");
      note.appendChild(bi("WER र CER: जति कम, उति राम्रो। उही test, उही नापजोख विधि। तुलनाका model हरू अरू प्रकाशकका हुन्; ती Gitambi का होइनन्।",
        "WER and CER: lower is better. Same test, same scoring. Baselines are other publishers' models, not Gitambi's."));
      host.appendChild(note);
    });
  }

  function renderResults(data) {
    var host = $("results");
    if (!host) return;
    var body = host.querySelector("tbody");
    body.textContent = "";
    sortModels(data.models).forEach(function (m) {
      m.results.forEach(function (r) {
        var tr = el("tr"), t = testName(r), h = headline(r), sec = secondary(r), td;
        tr.appendChild(el("td", "id", m.id));
        td = el("td"); td.appendChild(bi(t[0], t[1])); tr.appendChild(td);
        td = el("td", "nowrap"); td.appendChild(el("b", null, (h[0] ? h[0] + " " : "") + h[1])); tr.appendChild(td);
        td = el("td", "nowrap"); if (sec) td.appendChild(typeof sec === "string" ? document.createTextNode(sec) : sec); tr.appendChild(td);
        tr.appendChild(el("td", "nowrap", r.measured_at));
        tr.appendChild(el("td", "src", r.report));
        body.appendChild(tr);
      });
    });
    data.baselines.forEach(function (r) {
      var tr = el("tr", "baseline"), t = testName(r), h = headline(r), sec = secondary(r), td;
      td = el("td", "id"); td.appendChild(document.createTextNode(r.model + " "));
      var tag = el("span", "tag"); tag.appendChild(bi("तुलनाका लागि", "baseline")); td.appendChild(tag);
      tr.appendChild(td);
      td = el("td"); td.appendChild(bi(t[0], t[1])); tr.appendChild(td);
      td = el("td", "nowrap"); td.appendChild(el("b", null, (h[0] ? h[0] + " " : "") + h[1])); tr.appendChild(td);
      tr.appendChild(el("td", "nowrap", typeof sec === "string" ? sec : ""));
      tr.appendChild(el("td", "nowrap", r.measured_at));
      tr.appendChild(el("td", "src", r.report));
      body.appendChild(tr);
    });
  }

  function renderChangelog(data) {
    var host = $("changelog");
    if (!host) return;
    host.textContent = "";
    var models = data.models.slice().sort(function (a, b) { return b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id); });
    models.forEach(function (m) {
      var li = el("li");
      li.appendChild(el("time", null, m.created_at));
      var box = el("div");
      var title = el("h3");
      title.appendChild(m.untouched_base
        ? bi(m.id + " दर्ता गरियो", m.id + " registered")
        : bi(m.id + " तालिम पूरा", m.id + " trained"));
      box.appendChild(title);
      box.appendChild(badge(m));
      var p = el("p", "muted");
      p.appendChild(m.untouched_base
        ? bi("खुला आधार model " + m.base_model + " Gitambi नाममा, तालिमबिना।", "Open base model " + m.base_model + " under a Gitambi name, without training.")
        : bi(m.base_model + " बाट Gitambi ले थप तालिम दिएको।", "Fine-tuned by Gitambi from " + m.base_model + "."));
      box.appendChild(p);
      m.results.forEach(function (r) { box.appendChild(resultNode(r)); });
      li.appendChild(box);
      host.appendChild(li);
    });
  }

  function renderCredits(data) {
    if (!$("credit-data")) return;
    function cell(row, text, href, cls) {
      var td = el("td", cls);
      if (href) { var a = el("a", null, text); a.href = href; a.rel = "noopener"; td.appendChild(a); }
      else td.textContent = text || "-";
      row.appendChild(td);
    }
    data.datasets.forEach(function (d) {
      var row = el("tr");
      cell(row, d.name, d.homepage);
      cell(row, d.use, null, "nowrap");
      cell(row, d.license, d.license_url, "nowrap");
      cell(row, d.attribution);
      $("credit-data").appendChild(row);
    });
    data.models.forEach(function (m) {
      var row = el("tr");
      cell(row, m.id, null, "id");
      cell(row, m.base_model);
      cell(row, m.license_note);
      $("credit-models").appendChild(row);
    });
    $("credit-fonts").textContent = data.fonts.join(", ");
  }

  function renderDatasets(data) {
    G.all("[data-datasets]").forEach(function (host) {
      var use = host.dataset.datasets;
      host.textContent = "";
      data.datasets.filter(function (d) { return !use || d.use === use; }).forEach(function (d) {
        var li = el("li"), a = el("a", null, d.name);
        a.href = d.homepage; a.rel = "noopener";
        li.appendChild(a);
        li.appendChild(document.createTextNode(" · " + d.license));
        host.appendChild(li);
      });
    });
  }

  fetch("data/site.json", { cache: "no-cache" })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (data) {
      [renderNow, renderProducts, renderStats, renderFamily, renderCompare, renderResults, renderChangelog,
        renderCredits, renderDatasets].forEach(function (fn) {
        try { fn(data); } catch (e) { if (window.console) console.error(e); }
      });
      G.all(".data-stamp").forEach(function (node) {
        var day = data.generated_at.slice(0, 10);
        put(node, bi("जानकारी अद्यावधिक: " + day, "Information updated: " + day));
      });
    })
    .catch(function () {
      G.all(".data-error").forEach(function (node) { node.hidden = false; });
    });
})();
