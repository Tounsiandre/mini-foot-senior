/* Mini Foot Senior — sign-up form (replaces Jotform). Saves to /api/register, then goes to merci.html. */
(function(){
  var f = document.getElementById("regf"); if (!f) return;
  var msg = document.getElementById("rfMsg"), btn = document.getElementById("rfBtn");
  var t = function(k){ return (window.T && T[lang] && T[lang][k]) || k; };
  var show = function(k){ msg.hidden = !k; msg.textContent = k ? t(k) : ""; };
  var started = false;
  f.addEventListener("focusin", function(){ if (!started && window.mfOnce && mfOnce("mfsm-reg-start")) { started = true; if (window.mfCustom) mfCustom("RegistrationStart", {}); } });
  // Moroccan mobile only: 10 digits 05/06/07..., or +212 / 00212 followed by 9 digits (spaces and dashes ignored)
  var phoneOk = function(v){
    var d = String(v || "").replace(/[\s.\-()]/g, ""); if (d.charAt(0) === "+") d = d.slice(1); else if (d.slice(0,2) === "00") d = d.slice(2);
    return /^0[5-7]\d{8}$/.test(d) || /^212[5-7]\d{8}$/.test(d);
  };
  var ph = f.elements.phone, phErr = document.getElementById("rfPhErr");
  var phCheck = function(force){
    var v = ph.value.trim(), ok = phoneOk(v);
    if (ok || (!v && !force)) { ph.removeAttribute("aria-invalid"); phErr.hidden = true; phErr.textContent = ""; return ok; }
    ph.setAttribute("aria-invalid", "true"); phErr.textContent = t("rf_e_phone"); phErr.hidden = false; return false;
  };
  ph.addEventListener("blur", function(){ phCheck(false); });
  ph.addEventListener("input", function(){ if (ph.getAttribute("aria-invalid")) phCheck(false); });
  f.addEventListener("submit", function(e){
    e.preventDefault(); show("");
    var d = new FormData(f), name = String(d.get("name") || "").trim();
    [].forEach.call(f.querySelectorAll("[aria-invalid]"), function(el){ el.removeAttribute("aria-invalid"); });
    var bad = function(n, k){ var el = f.elements[n]; if (el && el.setAttribute) { el.setAttribute("aria-invalid", "true"); el.focus(); } show(k); };
    if (name.length < 3) return bad("name", "rf_e_name");
    if (!d.get("age")) return bad("age", "rf_e_age");
    if (!phCheck(true)) { ph.focus(); return; }
    if (!d.get("offer")) return show("rf_e_offer");
    var id = window.mfRid ? mfRid() : (Date.now().toString(36) + Math.random().toString(36).slice(2, 8));
    var fbc = (window.mfCookie && mfCookie("_fbc")) || "", q = new URLSearchParams(location.search).get("fbclid");
    if (!fbc && q) fbc = "fb.1." + Date.now() + "." + q;
    btn.disabled = true; btn.textContent = t("rf_sending");
    fetch("/api/register", {method:"POST", credentials:"same-origin", headers:{"Content-Type":"application/json"},
      body: JSON.stringify({name:name, age:d.get("age"), phone:d.get("phone"), offer:d.get("offer"), website:d.get("website"),
        event_id:id, lang:lang, url:location.href.split("#")[0], src:(window.mfSrcGet ? mfSrcGet() : null), fbp:(window.mfCookie && mfCookie("_fbp")) || "", fbc:fbc})})
    .then(function(r){ return r.json().catch(function(){ return {}; }).then(function(j){ j.s = r.status; return j; }); })
    .then(function(j){
      if (j.ok) {
        try { sessionStorage.setItem("mfsm-reg-id", id); } catch(e){}
        if (window.mfCustom) mfCustom("RegistrationSubmit", {});
        location.href = "merci.html" + location.search; return;
      }
      btn.disabled = false; btn.textContent = t("rf_send");
      if (j.error === "invalid" && j.fields && j.fields.length) return bad(j.fields[0], "rf_e_" + j.fields[0]);
      show(j.error === "too_many" ? "rf_e_many" : "rf_e_server");
    })
    .catch(function(){ btn.disabled = false; btn.textContent = t("rf_send"); show("rf_e_server"); });
  });
})();
