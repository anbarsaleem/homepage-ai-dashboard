(function () {
  // ═══════════════════════════════════════════════════════════════════════
  // CONFIG — edit these for your setup
  // ═══════════════════════════════════════════════════════════════════════

  // OpenAI-compatible chat completions endpoint (llama.cpp, Ollama, vLLM, ...).
  // Must be reachable from the BROWSER (not the Homepage container) and must
  // allow CORS from your dashboard's origin. llama.cpp's server allows all
  // origins by default.
  var AI_URL = "http://ai-server.your-tailnet.ts.net:8020/v1/chat/completions";

  // Label shown in the corner of the Ask AI card/modal.
  var AI_MODEL_LABEL = "Local LLM";

  // System prompt sent with every question.
  var AI_SYSTEM_PROMPT = "You are a helpful assistant. Give concise, clear answers.";

  // Search bars, by position — must match the order of the three `search`
  // widgets in widgets.yaml. Empty input opens the home URL instead.
  var SEARCH_URLS = [
    "https://www.google.com/search?q=",
    "https://www.youtube.com/results?search_query=",
    "https://www.amazon.com/s?k="
  ];
  var HOME_URLS = [
    "https://www.google.com",
    "https://www.youtube.com",
    "https://www.amazon.com"
  ];

  // ═══════════════════════════════════════════════════════════════════════
  // Implementation below — no edits needed for a standard setup
  // ═══════════════════════════════════════════════════════════════════════

  // ── Search bar icon customization ──
  var googleSvg =
    '<svg stroke="currentColor" fill="currentColor" stroke-width="0" role="img" viewBox="0 0 24 24" ' +
    'class="text-white w-3 h-3" height="1em" width="1em" xmlns="http://www.w3.org/2000/svg">' +
    '<path d="M12.48 10.92v3.28h7.84c-.24 1.84-.853 3.187-1.787 4.133-1.147 1.147-2.933 2.4-6.053 ' +
    '2.4-4.827 0-8.6-3.893-8.6-8.72s3.773-8.72 8.6-8.72c2.6 0 4.507 1.027 5.907 2.347l2.307-2.307' +
    'C18.747 1.44 16.133 0 12.48 0 5.867 0 .307 5.387.307 12s5.56 12 12.173 12c3.573 0 6.267-1.173 ' +
    '8.373-3.36 2.16-2.16 2.84-5.213 2.84-7.667 0-.76-.053-1.467-.173-2.053H12.48z"/></svg>';

  var ytSvg =
    '<svg viewBox="0 0 24 18" class="text-white w-3 h-3" height="1em" width="1em" xmlns="http://www.w3.org/2000/svg">' +
    '<rect rx="3" width="24" height="18" fill="currentColor" opacity="0.35"/>' +
    '<path d="M10 4v10l7-5z" fill="currentColor"/></svg>';

  var amzSvg =
    '<svg viewBox="0 0 24 24" class="text-white w-3 h-3" height="1em" width="1em" xmlns="http://www.w3.org/2000/svg" ' +
    'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
    '<circle cx="9" cy="21" r="1" fill="currentColor" stroke="none"/>' +
    '<circle cx="20" cy="21" r="1" fill="currentColor" stroke="none"/>' +
    '<path d="M1 1h4l2.68 13.39a2 2 0 002 1.61h9.72a2 2 0 002-1.61L23 6H6"/></svg>';

  function doSearch(index) {
    var forms = document.querySelectorAll("#information-widgets-right form.information-widget-search");
    var input = forms[index] && forms[index].querySelector("input");
    if (!input) return;
    var q = input.value.trim();
    if (!q) {
      window.open(HOME_URLS[index], "_blank");
      return;
    }
    window.open(SEARCH_URLS[index] + encodeURIComponent(q), "_blank");
    input.value = "";
  }

  function customizeSearchBars() {
    var forms = document.querySelectorAll("#information-widgets-right form.information-widget-search");
    if (forms.length < 3) {
      setTimeout(customizeSearchBars, 300);
      return;
    }
    if (forms[1].dataset.customized) return;

    var labels = ["Search Google...", "Search YouTube...", "Search Amazon..."];
    var icons = [googleSvg, ytSvg, amzSvg];

    forms.forEach(function (form, i) {
      var input = form.querySelector("input[role='combobox']");
      if (input) input.setAttribute("placeholder", labels[i]);

      var oldBtn = form.querySelector("button[id^='headlessui-listbox-button']");
      if (oldBtn) {
        var newBtn = document.createElement("button");
        newBtn.type = "button";
        newBtn.className = oldBtn.className;
        newBtn.innerHTML = icons[i];
        newBtn.removeAttribute("disabled");
        newBtn.style.cursor = "pointer";
        newBtn.setAttribute("aria-label", "Search");

        (function (idx) {
          newBtn.addEventListener("click", function (e) {
            e.preventDefault();
            e.stopPropagation();
            doSearch(idx);
          });
        })(i);

        oldBtn.parentNode.replaceChild(newBtn, oldBtn);
      }
    });

    forms[1].dataset.customized = "true";
    forms[2].dataset.customized = "true";
  }

  // ── Markdown library loader ──
  // Exact versions with Subresource Integrity hashes: the browser refuses to
  // run either file if the CDN ever serves different bytes. When upgrading,
  // recompute with:
  //   curl -s <url> | openssl dgst -sha384 -binary | base64
  var MARKDOWN_SCRIPTS = [
    {
      src: "https://cdn.jsdelivr.net/npm/marked@15.0.12/marked.min.js",
      integrity: "sha384-948ahk4ZmxYVYOc+rxN1H2gM1EJ2Duhp7uHtZ4WSLkV4Vtx5MUqnV+l7u9B+jFv+"
    },
    {
      src: "https://cdn.jsdelivr.net/npm/dompurify@3.5.1/dist/purify.min.js",
      integrity: "sha384-0wW2WsM7JTc/TTsxe+kNSzU+dvZH64ADzDeTAofsegjyZ0zHFqR13c2PNlRYidAV"
    }
  ];
  var markedReady = false;

  function loadScript(spec, done) {
    var s = document.createElement("script");
    s.src = spec.src;
    s.integrity = spec.integrity;
    s.crossOrigin = "anonymous";
    s.onload = done;
    s.onerror = done;
    document.head.appendChild(s);
  }

  function loadMarked(cb) {
    var pending = MARKDOWN_SCRIPTS.length;
    MARKDOWN_SCRIPTS.forEach(function (spec) {
      loadScript(spec, function () {
        if (--pending > 0) return;
        // Markdown rendering is only enabled when the sanitizer loaded too;
        // otherwise replies fall back to escaped plain text.
        if (window.marked && window.DOMPurify) {
          window.marked.setOptions({ breaks: true, gfm: true });
          markedReady = true;
        }
        cb();
      });
    });
  }

  function renderMarkdown(text) {
    if (markedReady) {
      // marked does not sanitize: strip scripts, event handlers and
      // javascript: URLs from model output before it reaches innerHTML.
      return window.DOMPurify.sanitize(window.marked.parse(text));
    }
    var escaped = text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    return "<p>" + escaped.replace(/\n/g, "<br>") + "</p>";
  }

  // ── Shared AI state ──
  var aiContainer, aiInput, aiBtn;
  var isMobile = window.matchMedia("(max-width: 768px)").matches;

  function stripThinking(raw) {
    var cleaned = raw.replace(/<think>[\s\S]*?<\/think>\n*/g, "");
    var open = cleaned.indexOf("<think>");
    if (open !== -1) cleaned = cleaned.substring(0, open);
    return cleaned.trim();
  }

  var AI_INNER_HTML =
    '<div class="ai-header">' +
      '<svg width="16" height="16" viewBox="0 0 24 24" fill="#22d3ee" xmlns="http://www.w3.org/2000/svg">' +
      '<path d="M12 0L14.4 8.4L23 12L14.4 15.6L12 24L9.6 15.6L1 12L9.6 8.4Z"/>' +
      '</svg>' +
      '<span class="ai-title">Ask AI</span>' +
      '<span class="ai-model-label">' + AI_MODEL_LABEL + '</span>' +
    '</div>' +
    '<div class="ai-input-row">' +
      '<input type="text" placeholder="Ask anything..." />' +
      '<button type="button" class="ai-send">Ask</button>' +
    '</div>';

  // ── AI Modal (desktop only) ──
  var overlay, isOpen = false;

  function createAIModal() {
    if (document.getElementById("ai-modal-overlay")) return;

    overlay = document.createElement("div");
    overlay.id = "ai-modal-overlay";

    var modal = document.createElement("div");
    modal.id = "ai-modal";
    modal.innerHTML = AI_INNER_HTML +
      '<div class="ai-header" style="position:absolute;top:1.25rem;right:1.5rem;margin:0">' +
      '</div>';

    // Add close button into the first header
    var closeBtn = document.createElement("button");
    closeBtn.className = "ai-close";
    closeBtn.type = "button";
    closeBtn.setAttribute("aria-label", "Close");
    closeBtn.innerHTML = "&times;";
    modal.querySelector(".ai-header").appendChild(closeBtn);

    // Remove the extra header we added
    modal.removeChild(modal.querySelectorAll(".ai-header")[1]);

    overlay.appendChild(modal);
    document.body.appendChild(overlay);

    aiContainer = modal;
    aiInput = modal.querySelector(".ai-input-row input");
    aiBtn = modal.querySelector(".ai-send");

    overlay.addEventListener("click", function (e) {
      if (e.target === overlay) closeModal();
    });

    closeBtn.addEventListener("click", closeModal);
    aiBtn.addEventListener("click", sendQuery);
    aiInput.addEventListener("keydown", function (e) {
      if (e.key === "Enter") sendQuery();
      if (e.key === "Escape") closeModal();
    });
  }

  function openModal() {
    if (!overlay) return;
    isOpen = true;
    overlay.classList.add("visible");
    setTimeout(function () { aiInput.focus(); }, 50);
  }

  function closeModal() {
    if (!overlay) return;
    isOpen = false;
    overlay.classList.remove("visible");
  }

  // ── AI Inline Card (mobile only) ──
  function createInlineCard() {
    if (document.getElementById("ai-inline-card")) return;

    var card = document.createElement("div");
    card.id = "ai-inline-card";
    card.innerHTML = AI_INNER_HTML;

    // Apply styles inline to avoid CSS cache issues on iOS Safari standalone
    card.style.cssText = "margin:0.75rem auto;width:100%;background:rgba(18,18,18,0.9);" +
      "border:1px solid rgba(255,255,255,0.1);border-radius:0.75rem;padding:1rem;box-sizing:border-box";

    var header = card.querySelector(".ai-header");
    header.style.cssText = "display:flex;align-items:center;gap:0.5rem;margin-bottom:0.75rem";

    var title = card.querySelector(".ai-title");
    title.style.cssText = "color:#22d3ee;font-size:0.85rem;font-weight:600;letter-spacing:0.02em";

    var modelLabel = card.querySelector(".ai-model-label");
    modelLabel.style.cssText = "margin-left:auto;font-size:0.65rem;color:rgba(255,255,255,0.25);" +
      "font-weight:400;font-family:monospace";

    var inputRow = card.querySelector(".ai-input-row");
    inputRow.style.cssText = "display:flex;flex-direction:column;gap:0.5rem";

    var input = card.querySelector(".ai-input-row input");
    input.style.cssText = "flex:1;padding:0.65rem 1rem;background:#0a0a0a;border:1px solid #222;" +
      "border-radius:0.5rem;color:#e5e5e5;font-size:16px;outline:none;-webkit-appearance:none";

    var sendBtn = card.querySelector(".ai-send");
    sendBtn.style.cssText = "-webkit-appearance:none;width:100%;padding:0.75rem;background:#22d3ee;" +
      "border:none;border-radius:0.5rem;color:#0a0a0a;font-weight:600;font-size:0.85rem;" +
      "cursor:pointer;-webkit-tap-highlight-color:transparent";

    var widgets = document.getElementById("information-widgets");
    if (widgets && widgets.parentNode) {
      widgets.parentNode.insertBefore(card, widgets.nextSibling);
    } else {
      var container = document.querySelector("#inner_wrapper .container");
      if (container) container.insertBefore(card, container.firstChild);
    }

    aiContainer = card;
    aiInput = input;
    aiBtn = sendBtn;

    aiBtn.addEventListener("click", sendQuery);
    aiInput.addEventListener("keydown", function (e) {
      if (e.key === "Enter") sendQuery();
    });
  }

  // ── Shared query function ──
  function sendQuery() {
    var query = aiInput.value.trim();
    if (!query) return;

    aiBtn.disabled = true;
    aiBtn.textContent = "...";
    aiInput.value = "";

    var oldResp = aiContainer.querySelector(".ai-response");
    if (oldResp) oldResp.remove();

    var resp = document.createElement("div");
    resp.className = "ai-response";
    resp.innerHTML = '<span class="ai-thinking">Thinking...</span>';
    aiContainer.appendChild(resp);

    var rawText = "";

    fetch(AI_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        messages: [
          { role: "system", content: AI_SYSTEM_PROMPT },
          { role: "user", content: query }
        ],
        stream: true,
        max_tokens: 1024
      })
    })
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        var reader = res.body.getReader();
        var decoder = new TextDecoder();

        function read() {
          return reader.read().then(function (result) {
            if (result.done) {
              var display = stripThinking(rawText);
              if (display) {
                resp.innerHTML = '<div class="ai-md">' + renderMarkdown(display) + '</div>';
              }
              aiBtn.disabled = false;
              aiBtn.textContent = "Ask";
              return;
            }

            var chunk = decoder.decode(result.value, { stream: true });
            var lines = chunk.split("\n");

            lines.forEach(function (line) {
              line = line.trim();
              if (line.startsWith("data: ") && line !== "data: [DONE]") {
                try {
                  var data = JSON.parse(line.slice(6));
                  var delta = data.choices[0].delta;
                  if (delta && delta.content) {
                    rawText += delta.content;
                    var display = stripThinking(rawText);
                    if (display) {
                      resp.innerHTML =
                        '<div class="ai-md">' + renderMarkdown(display) + '</div>' +
                        '<span class="ai-cursor"></span>';
                      resp.scrollTop = resp.scrollHeight;
                    }
                  }
                } catch (e) {}
              }
            });

            return read();
          });
        }

        return read();
      })
      .catch(function (err) {
        resp.innerHTML = "";
        resp.textContent = "Could not reach AI: " + err.message;
        resp.style.color = "#f87171";
        aiBtn.disabled = false;
        aiBtn.textContent = "Ask";
      });
  }

  // ── FAB (desktop only) ──
  function createFAB() {
    var fab = document.createElement("button");
    fab.id = "ai-hotkey-hint";
    fab.type = "button";
    fab.setAttribute("aria-label", "Ask AI");
    fab.innerHTML =
      '<svg width="14" height="14" viewBox="0 0 24 24" fill="#22d3ee" xmlns="http://www.w3.org/2000/svg">' +
      '<path d="M12 0L14.4 8.4L23 12L14.4 15.6L12 24L9.6 15.6L1 12L9.6 8.4Z"/>' +
      '</svg>' +
      '<span>Ask AI</span>' +
      '<kbd>/</kbd>';

    fab.addEventListener("click", function (e) {
      e.preventDefault();
      e.stopPropagation();
      openModal();
    });

    document.body.appendChild(fab);
  }

  // ── Keyboard handler (desktop only) ──
  function setupHotkey() {
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && isOpen) {
        e.preventDefault();
        closeModal();
        return;
      }

      if (e.key === "/" && !isOpen) {
        var tag = document.activeElement.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
        if (document.activeElement.isContentEditable) return;
        e.preventDefault();
        openModal();
      }
    });
  }

  // ── Init ──
  function init() {
    customizeSearchBars();
    loadMarked(function () {
      if (isMobile) {
        createInlineCard();
      } else {
        createAIModal();
        createFAB();
        setupHotkey();
      }
    });

    var target = document.getElementById("information-widgets");
    if (target) {
      new MutationObserver(function () {
        customizeSearchBars();
      }).observe(target, { childList: true, subtree: true });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    setTimeout(init, 200);
  }
})();
