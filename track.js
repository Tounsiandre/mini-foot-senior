/* Meta Pixel helpers + funnel events. The base pixel code is in each page <head>. */
var MF_PIXEL_ID = "1159056349928933";
function mfStd(name, params, opts){ try { if (window.fbq) { if (opts) fbq("track", name, params || {}, opts); else fbq("track", name, params || {}); } } catch(e){} }
function mfCustom(name, params){ try { if (window.fbq) fbq("trackCustom", name, params || {}); } catch(e){} }
function mfOnce(key){ try { if (sessionStorage.getItem(key)) return false; sessionStorage.setItem(key, "1"); } catch(e){} return true; }
// cookie reader (Meta _fbp / _fbc, sent with the sign-up form)
function mfCookie(n){ var m = document.cookie.match(new RegExp("(?:^|; )" + n + "=([^;]*)")); return m ? decodeURIComponent(m[1]) : ""; }
// where the visitor came from: kept 30 days in this browser, replaced when a new ad/campaign link is used
var MF_SRC_KEYS = ["utm_source","utm_medium","utm_campaign","utm_content","utm_term","utm_id","fbclid","gclid","ttclid"];
function mfSrcSave(){
  try {
    var q = new URLSearchParams(location.search), keep = [];
    MF_SRC_KEYS.forEach(function(k){ var v = q.get(k); if (v) keep.push(k + "=" + encodeURIComponent(v.slice(0, 150))); });
    var ref = "";
    try { var r = document.referrer ? new URL(document.referrer) : null; if (r && r.host !== location.host) ref = r.host; } catch(e){}
    var old = null; try { old = JSON.parse(localStorage.getItem("mfsm-src") || "null"); } catch(e){}
    var fresh = old && (Date.now() - old.t < 30 * 864e5);
    if (keep.length || (ref && !(fresh && old.q)) || !fresh) {
      localStorage.setItem("mfsm-src", JSON.stringify({q: keep.join("&"), ref: ref, land: location.pathname, t: Date.now()}));
    }
  } catch(e){}
}
function mfSrcGet(){ try { var o = JSON.parse(localStorage.getItem("mfsm-src") || "null"); if (o) return {q: o.q || "", ref: o.ref || "", land: o.land || ""}; } catch(e){} return {q: "", ref: "", land: ""}; }
mfSrcSave();
function mfRid(){ return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }

(function(){
  var page = document.body.getAttribute("data-page") || "home";

  // keep ad parameters (utm_*, fbclid) on internal links
  document.querySelectorAll("a[data-go]").forEach(function(a){ if (location.search) a.setAttribute("href", a.getAttribute("href") + location.search); });

  // every button that leads to the registration page
  document.addEventListener("click", function(e){
    var a = e.target.closest ? e.target.closest("a[data-go]") : null;
    if (a) mfCustom("CTAClick", {location: a.getAttribute("data-go"), page: page});
    var c = e.target.closest ? e.target.closest("a[data-contact]") : null;
    if (c) mfStd("Contact", {content_name: c.getAttribute("data-contact")});
  });

  if (page === "home") {
    // offer seen
    var offer = document.getElementById("offre");
    if (offer && "IntersectionObserver" in window) {
      var io = new IntersectionObserver(function(es){
        es.forEach(function(en){ if (en.isIntersecting && mfOnce("mfsm-vc-offer")) { mfStd("ViewContent", {content_name:"Pack Mini Foot Senior", content_category:"Offre", value:290, currency:"MAD"}); io.disconnect(); } });
      }, {threshold:.4});
      io.observe(offer);
    }
    // scroll depth
    var sent = {50:false, 90:false};
    window.addEventListener("scroll", function(){
      var h = document.documentElement, max = h.scrollHeight - h.clientHeight; if (max <= 0) return;
      var p = (window.pageYOffset / max) * 100;
      [50, 90].forEach(function(t){ if (!sent[t] && p >= t) { sent[t] = true; mfCustom("ScrollDepth", {percent: t}); } });
    }, {passive:true});
    // video plays
    var pv = document.getElementById("promo");
    if (pv) pv.addEventListener("play", function(){ if (mfOnce("mfsm-vp")) mfCustom("VideoPlay", {video:"promo"}); });
  }

  if (page === "reg") {
    mfStd("ViewContent", {content_name:"Inscription Mini Foot Senior", content_category:"Inscription", value:290, currency:"MAD"});
    // RegistrationStart and RegistrationSubmit are sent by register.js (the site's own form)
  }

  if (page === "thanks") {
    // registration finished on our form: same ids as the server copy sent by /api/register,
    // so Meta keeps one Lead and one CompleteRegistration. A direct visit to merci.html sends nothing.
    var rid = null; try { rid = sessionStorage.getItem("mfsm-reg-id"); sessionStorage.removeItem("mfsm-reg-id"); } catch(e){}
    if (rid && /^[a-z0-9]{6,24}$/.test(rid)) {
      mfStd("Lead", {content_name:"Inscription Mini Foot Senior", content_category:"Inscription"}, {eventID:"lead-" + rid});
      mfStd("CompleteRegistration", {content_name:"Inscription Mini Foot Senior", status:true}, {eventID:"reg-" + rid});
    }
  }

})();
