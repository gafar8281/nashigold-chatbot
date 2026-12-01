/*
 NashiGold chat widget. Add to any page (Shopify, WordPress, custom):
   <script src="https://YOUR-SERVER/widget.js" data-api="https://YOUR-SERVER"></script>
*/
(function () {
  var script = document.currentScript;
  var API = (script && script.dataset.api) || "";
  var GOLD = "#B8860B";
  var BASE = API || (script && script.src ? script.src.replace(/\/[^\/]*$/, "") : "");
  var LOGO = BASE + "/chat-logo.png?v=2";
  var history = [];

  var css = `
  #ng-btn{position:fixed;bottom:20px;right:20px;width:84px;height:84px;padding:0;background:transparent;border:none;cursor:pointer;filter:drop-shadow(0 4px 10px rgba(0,0,0,.25));transition:transform .15s ease,bottom .25s ease;z-index:99999}
  #ng-btn:hover{transform:scale(1.06)}
  #ng-btn img{width:100%;height:100%;object-fit:contain;display:block}
  #ng-box{position:fixed;bottom:116px;right:20px;width:360px;max-width:calc(100vw - 40px);height:520px;max-height:calc(100vh - 120px);background:#fff;border-radius:16px;box-shadow:0 8px 30px rgba(0,0,0,.2);display:none;flex-direction:column;overflow:hidden;z-index:99999;transition:bottom .25s ease;font-family:system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif}
  #ng-head{background:${GOLD};color:#fff;padding:14px 16px;font-weight:600}
  #ng-head small{display:block;font-weight:400;opacity:.85}
  #ng-msgs{flex:1;overflow-y:auto;padding:12px;background:#faf8f3}
  .ng-m{margin:6px 0;padding:9px 12px;border-radius:12px;max-width:85%;line-height:1.45;font-size:14px;white-space:pre-wrap;word-wrap:break-word}
  .ng-u{background:${GOLD};color:#fff;margin-inline-start:auto}
  .ng-a{background:#fff;border:1px solid #eee;color:#222}
  .ng-a a{color:${GOLD};font-weight:600}
  #ng-form{display:flex;border-top:1px solid #eee}
  #ng-in{flex:1;border:none;padding:12px;font-size:14px;outline:none}
  #ng-send{background:none;border:none;color:${GOLD};font-weight:700;padding:0 16px;cursor:pointer}
  @media (max-width:600px){
    #ng-btn{bottom:calc(80px + env(safe-area-inset-bottom,0px));right:calc(8px + env(safe-area-inset-right,0px))}
    #ng-box{bottom:calc(176px + env(safe-area-inset-bottom,0px));right:16px;max-width:calc(100vw - 32px);max-height:calc(100vh - 200px)}
  }`;
  var style = document.createElement("style");
  style.textContent = css;
  document.head.appendChild(style);

  var btn = document.createElement("button");
  btn.id = "ng-btn"; btn.setAttribute("aria-label", "Chat");
  var logo = document.createElement("img");
  logo.onerror = function () {
    // Logo failed to load: fall back to a gold bubble with an emoji.
    btn.removeChild(logo);
    btn.textContent = "💬";
    btn.style.cssText = "width:60px;height:60px;border-radius:50%;background:" + GOLD + ";color:#fff;font-size:26px";
  };
  logo.src = LOGO; logo.alt = "Chat with NashiGold";
  btn.appendChild(logo);
  var box = document.createElement("div");
  box.id = "ng-box";
  box.innerHTML =
    '<div id="ng-head">NashiGold Assistant<small>مساعد ناشي ذهب · Ask in English or العربية</small></div>' +
    '<div id="ng-msgs"></div>' +
    '<form id="ng-form"><input id="ng-in" dir="auto" autocomplete="off" placeholder="Type a message… اكتب رسالتك"/><button id="ng-send">Send</button></form>';
  document.body.appendChild(btn);
  document.body.appendChild(box);

  // Follow the store's WhatsApp button (Salla theme: #wa-angel) up and down,
  // e.g. when it "moves up" for the payment/checkout bar. Bubble stays on the
  // opposite side; only the vertical position is copied.
  var lastGap = null;
  function syncPos() {
    var wa = document.getElementById("wa-angel") || document.querySelector(".wa-angel");
    var r = wa && wa.getBoundingClientRect();
    if (!r || r.height === 0) {
      if (lastGap !== null) {
        // Anchor gone or hidden: fall back to the CSS defaults.
        btn.style.bottom = box.style.bottom = box.style.maxHeight = "";
        lastGap = null;
      }
      return wa;
    }
    // Line up the bubble's middle with the WhatsApp icon's middle.
    var waCenter = window.innerHeight - (r.top + r.height / 2); // px from viewport bottom
    var gap = Math.max(0, Math.round(waCenter - btn.offsetHeight / 2));
    if (gap !== lastGap) {
      lastGap = gap;
      btn.style.bottom = gap + "px";
      box.style.bottom = (gap + btn.offsetHeight + 12) + "px";
      box.style.maxHeight = "calc(100vh - " + (gap + btn.offsetHeight + 24) + "px)";
    }
    return wa;
  }
  var queued = false, watched = null, attrObs = null;
  function schedule() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(function () {
      queued = false;
      var wa = syncPos();
      if (wa && wa !== watched && window.MutationObserver) {
        // Watch the WhatsApp button itself for class/style changes (move-up).
        if (attrObs) attrObs.disconnect();
        attrObs = new MutationObserver(schedule);
        attrObs.observe(wa, { attributes: true, attributeFilter: ["class", "style"] });
        wa.addEventListener("transitionend", schedule);
        watched = wa;
      }
    });
  }
  if (window.MutationObserver)
    new MutationObserver(schedule).observe(document.body, { childList: true });
  ["resize", "scroll", "orientationchange"].forEach(function (ev) {
    window.addEventListener(ev, schedule, { passive: true });
  });
  setInterval(schedule, 500); // safety net for theme changes no observer sees
  schedule();

  var msgs = box.querySelector("#ng-msgs");
  var form = box.querySelector("#ng-form");
  var input = box.querySelector("#ng-in");

  function escapeHtml(s) {
    return s.replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function render(text) {
    // Safe minimal markdown: links [text](https://...) and **bold**
    return escapeHtml(text)
      .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
      .replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>");
  }
  function add(role, text) {
    var d = document.createElement("div");
    d.className = "ng-m " + (role === "user" ? "ng-u" : "ng-a");
    d.dir = "auto";
    d.innerHTML = role === "user" ? escapeHtml(text) : render(text);
    msgs.appendChild(d);
    msgs.scrollTop = msgs.scrollHeight;
    return d;
  }

  btn.onclick = function () {
    var open = box.style.display === "flex";
    box.style.display = open ? "none" : "flex";
    if (!open && !msgs.children.length)
      add("assistant", "Welcome to NashiGold ✨ How can I help you today?\nأهلاً بك في ناشي ذهب، كيف أقدر أساعدك؟");
    if (!open) input.focus();
  };

  form.onsubmit = async function (e) {
    e.preventDefault();
    var text = input.value.trim();
    if (!text) return;
    input.value = "";
    add("user", text);
    history.push({ role: "user", content: text });
    var typing = add("assistant", "…");
    try {
      var r = await fetch(API + "/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: history.slice(-10) }),
      });
      if (!r.ok) throw new Error(r.status);
      var data = await r.json();
      typing.innerHTML = render(data.reply);
      history.push({ role: "assistant", content: data.reply });
    } catch (err) {
      typing.textContent = "Sorry, something went wrong. Please try again. عذراً، حدث خطأ.";
      history.pop();
    }
    msgs.scrollTop = msgs.scrollHeight;
  };
})();
