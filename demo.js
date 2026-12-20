// The home page's try-it panel: talks to the keyless /demo/* endpoints of the API set in
// config.js. Off (and saying so) when no API is configured or the demo is switched off.
(function () {
  "use strict";
  var G = window.G, el = G.el, bi = G.bi, put = G.put, $ = G.$;
  var API = G.api;
  if (!$("try")) return;

  // ----------------------------------------------------------------- tabs
  var tabs = Array.prototype.slice.call(document.querySelectorAll('[role="tab"]'));
  function selectTab(tab) {
    tabs.forEach(function (t) {
      var on = t === tab;
      t.setAttribute("aria-selected", on ? "true" : "false");
      t.tabIndex = on ? 0 : -1;
      $(t.getAttribute("aria-controls")).hidden = !on;
    });
  }
  tabs.forEach(function (tab, i) {
    tab.addEventListener("click", function () { selectTab(tab); });
    tab.addEventListener("keydown", function (e) {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      var next = tabs[(i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length];
      selectTab(next);
      next.focus();
    });
  });

  // ----------------------------------------------------------------- demo
  var ready = false;
  var controls = ["rec", "file", "speak", "chat-input", "image"].map($);
  function setDemo(on, note) {
    ready = on;
    put($("demo-note"), note);
    document.querySelector(".demo").classList.toggle("off", !on);
    controls.forEach(function (c) { c.disabled = !on; });
    document.querySelector("#chat-form button[type=submit]").disabled = !on;
    Array.prototype.forEach.call(document.querySelectorAll(".demo label.file"), function (label) {
      label.toggleAttribute("aria-disabled", !on);
    });
  }
  function problem(response) {
    return response.json().then(function (b) { return b.detail || ("HTTP " + response.status); },
      function () { return "HTTP " + response.status; }).then(function (detail) {
      if (typeof detail !== "string") detail = "HTTP " + response.status;
      if (response.status === 429) return bi("एक मिनेटमा धेरै अनुरोध भयो। केही बेरपछि फेरि प्रयास गर्नुहोस्।", "Too many requests in a minute. Try again shortly.");
      if (response.status === 503) return bi("Model अहिले तालिम वा नापजोखमा व्यस्त छ। पछि फेरि प्रयास गर्नुहोस्।", "The model is busy with training or evaluation. Try again later.");
      if (response.status === 413) return bi("सीमाभन्दा लामो भयो: " + detail, "Over the limit: " + detail);
      return bi("काम भएन: " + detail, "That did not work: " + detail);
    });
  }
  var unreachable = function () { return bi("Server सम्म पुग्न सकिएन।", "Could not reach the server."); };
  function say(node, content, isError) {
    put(node, content);
    node.classList.toggle("error", !!isError);
  }

  setDemo(false, bi("Demo को अवस्था जाँच्दै…", "Checking the demo…"));
  if (!API) {
    setDemo(false, bi("Demo अहिले जोडिएको छैन। Model हरू सार्वजनिक server मा राखेपछि यहीँबाट चलाउन मिल्नेछ।",
      "The demo is not connected yet. Once the models are on a public server you can run them right here."));
  } else {
    fetch(API + "/demo/status").then(function (r) { return r.json(); }).then(function (s) {
      if (!s.enabled) return setDemo(false, bi("Demo अहिले बन्द छ।", "The demo is switched off right now."));
      put(document.querySelector('[data-limit="audio"]'), bi("बढीमा " + s.limits.audio_s + " सेकेन्ड।", "Up to " + s.limits.audio_s + " seconds."));
      put(document.querySelector('[data-limit="chars"]'), bi("बढीमा " + s.limits.chars + " अक्षर।", "Up to " + s.limits.chars + " characters."));
      $("chat-input").maxLength = s.limits.chars;
      $("speak-text").maxLength = s.limits.chars;
      setDemo(true, s.busy
        ? bi("Model अहिले तालिम वा नापजोखमा व्यस्त छ; बोली र कुराकानी केही बेर नचल्न सक्छ।",
          "A model is busy with training or evaluation; speech and chat may not work for a while.")
        : bi("तलका चार कुरा सिधै browser बाट चलाउन मिल्छ।", "All four below run straight from your browser."));
    }).catch(function () {
      setDemo(false, bi("Demo server सम्म पुग्न सकिएन। केही बेरपछि फेरि हेर्नुहोस्।", "Could not reach the demo server. Check back shortly."));
    });
  }

  // speech to text
  var recorder = null, chunks = [];
  var recLabel = function (recording) {
    return recording ? bi("रोक्नुहोस्", "Stop") : bi("बोल्न सुरु गर्नुहोस्", "Start recording");
  };
  function transcribe(blob, name) {
    var form = new FormData();
    form.append("file", blob, name);
    say($("listen-status"), bi("सुन्दै…", "Listening…"));
    $("listen-meta").textContent = "";
    fetch(API + "/demo/transcribe", { method: "POST", body: form }).then(function (r) {
      if (!r.ok) return problem(r).then(function (m) { say($("listen-status"), m, true); });
      return r.json().then(function (out) {
        put($("listen-out"), out.text || bi("(केही सुनिएन)", "(nothing heard)"));
        say($("listen-status"), null);
        put($("listen-meta"), bi(out.model + " · " + out.duration_s + " s audio, " + out.processing_s + " s मा",
          out.model + " · " + out.duration_s + " s of audio in " + out.processing_s + " s"));
      });
    }).catch(function () { say($("listen-status"), unreachable(), true); });
  }
  $("rec").addEventListener("click", function () {
    var button = $("rec");
    if (recorder) { recorder.stop(); return; }
    if (!navigator.mediaDevices || !window.MediaRecorder) {
      return say($("listen-status"), bi("यो browser मा recording चल्दैन; audio file छान्नुहोस्।",
        "This browser cannot record; choose an audio file instead."), true);
    }
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      chunks = [];
      recorder = new MediaRecorder(stream);
      recorder.ondataavailable = function (e) { if (e.data.size) chunks.push(e.data); };
      recorder.onstop = function () {
        stream.getTracks().forEach(function (t) { t.stop(); });
        var type = recorder.mimeType || "audio/webm";
        recorder = null;
        put(button, recLabel(false));
        button.classList.remove("recording");
        transcribe(new Blob(chunks, { type: type }), "recording." + (type.indexOf("mp4") > -1 ? "m4a" : "webm"));
      };
      recorder.start();
      put(button, recLabel(true));
      button.classList.add("recording");
      say($("listen-status"), bi("Record हुँदैछ…", "Recording…"));
    }).catch(function () { say($("listen-status"), bi("Microphone को अनुमति पाइएन।", "Microphone permission was not given."), true); });
  });
  $("file").addEventListener("change", function (e) {
    var file = e.target.files[0];
    if (file) transcribe(file, file.name);
    e.target.value = "";
  });

  // image to text
  $("image").addEventListener("change", function (e) {
    var file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) return say($("read-status"), bi("तस्बिर 5 MB भन्दा ठूलो भयो।", "The image is over 5 MB."), true);
    var form = new FormData();
    form.append("file", file, file.name);
    say($("read-status"), bi("पढ्दै…", "Reading…"));
    $("read-meta").textContent = "";
    fetch(API + "/demo/ocr", { method: "POST", body: form }).then(function (r) {
      if (!r.ok) return problem(r).then(function (m) { say($("read-status"), m, true); });
      return r.json().then(function (out) {
        put($("read-out"), out.text || bi("(पाठ भेटिएन)", "(no text found)"));
        say($("read-status"), null);
        $("read-meta").textContent = out.model + " · " + out.processing_s + " s";
      });
    }).catch(function () { say($("read-status"), unreachable(), true); });
  });

  // text to speech
  var lastUrl = null;
  $("speak").addEventListener("click", function () {
    var text = $("speak-text").value.trim();
    if (!text) return say($("speak-status"), bi("पहिले केही लेख्नुहोस्।", "Type something first."), true);
    say($("speak-status"), bi("आवाज बनाउँदै…", "Making the audio…"));
    fetch(API + "/demo/speak", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: text }),
    }).then(function (r) {
      if (!r.ok) return problem(r).then(function (m) { say($("speak-status"), m, true); });
      var model = r.headers.get("X-Gitambi-Model") || "";
      return r.blob().then(function (blob) {
        if (lastUrl) URL.revokeObjectURL(lastUrl);
        lastUrl = URL.createObjectURL(blob);
        var audio = $("speak-audio");
        audio.src = lastUrl;
        audio.hidden = false;
        audio.play().catch(function () {});
        say($("speak-status"), null);
        $("speak-meta").textContent = model;
      });
    }).catch(function () { say($("speak-status"), unreachable(), true); });
  });

  // chat
  var conversation = [], answering = false;
  function bubble(role, text) {
    var node = el("div", "bubble " + (role === "user" ? "user" : "bot"), text);
    if (role !== "user") node.lang = "ne";
    $("chat-log").appendChild(node);
    $("chat-log").scrollTop = $("chat-log").scrollHeight;
    return node;
  }
  $("chat-new").addEventListener("click", function () {
    if (answering) return;
    conversation = [];
    $("chat-log").textContent = "";
    $("chat-meta").textContent = "";
  });
  $("chat-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var text = $("chat-input").value.trim();
    if (!ready || answering || !text) return;
    answering = true;
    $("chat-input").value = "";
    conversation.push({ role: "user", content: text });
    bubble("user", text);
    var node = bubble("bot", "…"), reply = "", failed = null, sources = [];
    function handle(line) {
      if (!line.trim()) return;
      var event;
      try { event = JSON.parse(line); } catch (err) { failed = "bad response"; return; }
      if (event.delta) { reply += event.delta; node.textContent = reply; }
      if (event.error) failed = event.error;
      if (event.sources) sources = event.sources;
      if (event.done) $("chat-meta").textContent = event.model + (event.tokens_per_s ? " · " + event.tokens_per_s + " tokens/s" : "") +
        (sources.length ? " · " + sources.map(function (s) { return s.title + (s.dataset === "news-ne" ? " (news)" : " (Wikipedia, CC BY-SA 4.0)"); }).join(", ") : "");
      $("chat-log").scrollTop = $("chat-log").scrollHeight;
    }
    function finish(message) {
      answering = false;
      if (message || failed || !reply.trim()) {
        conversation.pop();                      // the turn did not happen; let the visitor retry
        put(node, message || bi("उत्तर आउन सकेन: " + (failed || "खाली उत्तर"), "No answer came back: " + (failed || "empty reply")));
        node.classList.add("error");
      } else {
        conversation.push({ role: "assistant", content: reply.trim() });
      }
      $("chat-input").focus();
    }
    fetch(API + "/demo/chat", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages: conversation }),
    }).then(function (r) {
      if (!r.ok) return problem(r).then(finish);
      var reader = r.body.getReader(), decoder = new TextDecoder(), pending = "";
      function pump() {
        return reader.read().then(function (chunk) {
          if (chunk.done) { handle(pending); return finish(); }
          pending += decoder.decode(chunk.value, { stream: true });
          var lines = pending.split("\n");
          pending = lines.pop();
          lines.forEach(handle);
          return pump();
        });
      }
      return pump();
    }).catch(function () { finish(unreachable()); });
  });
})();
