/* Mini Foot Senior — page d'accueil v2 : défilement fluide (Lenis), scroll piloté (GSAP ScrollTrigger),
   texte cinétique (SplitText), trajet du ballon (MotionPath), terrain WebGL. Tout est libre et gratuit. */
(function(){
  var html = document.documentElement, $ = function(id){ return document.getElementById(id); };
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var G = window.gsap, ST = window.ScrollTrigger;
  var on = !!(G && ST && !reduce);
  html.classList.add(on ? "fx" : "fx-off");
  var fine = window.matchMedia && matchMedia("(hover:hover) and (pointer:fine)").matches;
  var isMobile = function(){ return innerWidth <= 760; };
  // téléphones et tablettes : version légère (pas de WebGL, pas d'épinglage, défilement natif)
  var lite = !!(window.matchMedia && matchMedia("(max-width: 900px), (pointer: coarse)").matches);
  html.classList.add(lite || !on ? "lite" : "full");
  var rtl = function(){ return html.dir === "rtl"; };
  var tx = function(k){ try { return T[lang][k] || ""; } catch(e){ return ""; } };

  /* ---------- toujours actifs (même sans animation) ---------- */
  // lightbox des photos
  var gal = $("gal"), lb = $("lb"), lbi = $("lbi");
  if (gal && lb) {
    var imgs = [].slice.call(gal.querySelectorAll("img")), cur = 0;
    var show = function(i){ cur = (i + imgs.length) % imgs.length; lbi.src = imgs[cur].currentSrc || imgs[cur].src; lbi.alt = imgs[cur].alt; };
    var open = function(i){ show(i); lb.classList.add("open"); lb.setAttribute("aria-hidden","false"); if (lenis) lenis.stop(); $("lbx").focus(); };
    var close = function(){ lb.classList.remove("open"); lb.setAttribute("aria-hidden","true"); if (lenis && !document.body.classList.contains("gate-open")) lenis.start(); };
    imgs.forEach(function(im, i){ im.parentNode.addEventListener("click", function(){ open(i); }); });
    $("lbx").addEventListener("click", close);
    $("lbp").addEventListener("click", function(){ show(cur + (rtl() ? 1 : -1)); });
    $("lbn").addEventListener("click", function(){ show(cur + (rtl() ? -1 : 1)); });
    lb.addEventListener("click", function(e){ if (e.target === lb) close(); });
    var sx = null;
    lb.addEventListener("touchstart", function(e){ sx = e.touches[0].clientX; }, {passive:true});
    lb.addEventListener("touchend", function(e){ if (sx === null) return; var dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 50) show(cur + (dx < 0 ? 1 : -1)); sx = null; });
    document.addEventListener("keydown", function(e){
      if (!lb.classList.contains("open")) return;
      if (e.key === "Escape") close();
      if (e.key === "ArrowRight") show(cur + (rtl() ? -1 : 1));
      if (e.key === "ArrowLeft") show(cur + (rtl() ? 1 : -1));
    });
  }

  // vidéo : boucle muette d'ambiance + lecteur avec le son (garde l'événement VideoPlay sur #promo)
  var hv = $("hvid"), pv = $("promo"), vm = $("vmodal");
  if (hv && "IntersectionObserver" in window) {
    new IntersectionObserver(function(es){ es.forEach(function(en){
      if (en.isIntersecting && !reduce && !lite) { var p = hv.play(); if (p && p.catch) p.catch(function(){}); } else hv.pause();
    }); }, {threshold:.25}).observe(hv);
  }
  if (pv && vm) {
    var vclose = function(){ pv.pause(); vm.classList.remove("open"); vm.setAttribute("aria-hidden","true"); if (lenis) lenis.start(); };
    $("playbtn").addEventListener("click", function(){
      vm.classList.add("open"); vm.setAttribute("aria-hidden","false"); if (lenis) lenis.stop();
      pv.currentTime = 0; var p = pv.play(); if (p && p.catch) p.catch(function(){});
    });
    $("vmx").addEventListener("click", vclose);
    vm.addEventListener("click", function(e){ if (e.target === vm) vclose(); });
    document.addEventListener("keydown", function(e){ if (e.key === "Escape" && vm.classList.contains("open")) vclose(); });
  }

  // FAQ : une seule ouverte à la fois, hauteur animée si possible
  document.querySelectorAll(".faq details").forEach(function(d){
    var s = d.querySelector("summary"), a = d.querySelector(".ans");
    s.addEventListener("click", function(e){
      if (!on) return;
      e.preventDefault();
      if (d.open) {
        G.to(a, {height:0, duration:.45, ease:"power3.inOut", onComplete:function(){ d.open = false; a.style.height = ""; }});
      } else {
        document.querySelectorAll(".faq details[open]").forEach(function(o){ if (o !== d) { var oa = o.querySelector(".ans"); G.to(oa, {height:0, duration:.4, ease:"power3.inOut", onComplete:function(){ o.open = false; oa.style.height = ""; }}); } });
        d.open = true;
        G.fromTo(a, {height:0}, {height:"auto", duration:.55, ease:"power3.out", onComplete:function(){ if (ST) ST.refresh(); }});
      }
    });
  });

  // barre d'appel mobile
  var mcta = document.querySelector(".mcta");

  // en-tête : fond, masquage au défilement, barre de progression
  var hdr = $("hdr"), prog = $("prog"), lastY = 0;
  function onScroll(){
    var y = window.pageYOffset || 0, max = html.scrollHeight - innerHeight;
    hdr.classList.toggle("solid", y > 30);
    var hideIt = y > lastY && y > 260;
    if (!document.body.classList.contains("gate-open")) hdr.classList.toggle("hide", hideIt);
    lastY = y;
    if (prog && max > 0) prog.style.transform = "scaleX(" + Math.min(1, y / max) + ")";
    if (mcta) { var hero = $("hero"); var past = hero && y > hero.offsetHeight * .8; var nearEnd = y > max - 700; mcta.classList.toggle("show", !!past && !nearEnd); }
  }
  window.addEventListener("scroll", onScroll, {passive:true});
  onScroll();

  if (!on) {
    // sans animation : compteurs posés, mots lisibles
    var pr = $("price"); if (pr) pr.textContent = "290";
    html.classList.add("intro-done");
    return;
  }

  /* ---------- animations ---------- */
  G.registerPlugin(ST);
  if (window.SplitText) G.registerPlugin(SplitText);
  if (window.MotionPathPlugin) G.registerPlugin(MotionPathPlugin);
  ST.config({ignoreMobileResize:true});

  // Lenis : défilement fluide synchronisé avec GSAP
  var lenis = null;
  if (window.Lenis && !lite) {
    lenis = new Lenis({lerp:.1, smoothWheel:true});
    lenis.on("scroll", ST.update);
    G.ticker.add(function(t){ lenis.raf(t * 1000); });
    G.ticker.lagSmoothing(0);
    if (document.body.classList.contains("gate-open")) {
      lenis.stop();
      var lmo = new MutationObserver(function(){ if (html.classList.contains("city-ok")) { lmo.disconnect(); lenis.start(); hdr.classList.remove("hide"); } });
      lmo.observe(html, {attributes:true, attributeFilter:["class"]});
    }
    document.querySelectorAll('a[href^="#"]').forEach(function(a){
      a.addEventListener("click", function(e){
        var id = a.getAttribute("href"); var t = id === "#top" ? 0 : document.querySelector(id);
        if (t === null) return; e.preventDefault();
        lenis.scrollTo(t, {offset: id === "#top" ? 0 : -10, duration:1.4});
      });
    });
  }

  // tranche de la médaille 3D : 44 facettes
  var edge = $("edge");
  function buildEdge(){
    if (!edge || lite) return;
    var st = $("coin").parentNode, d = st.offsetWidth, r = d / 2, n = 44, w = Math.PI * d / n + 1, h = "";
    for (var i = 0; i < n; i++) h += '<i style="width:' + w.toFixed(1) + 'px;margin-left:' + (-w/2).toFixed(1) + 'px;margin-top:calc(var(--t)/-2);transform:rotateZ(' + (i * 360 / n) + 'deg) translateY(' + (-r + .5).toFixed(1) + 'px) rotateX(90deg)"></i>';
    edge.innerHTML = h;
  }
  buildEdge();

  // curseur
  var cEl = $("cur"), cT = $("curt");
  if (fine && cEl) {
    G.set(cEl, {x:innerWidth/2, y:innerHeight/2});
    var qx = G.quickTo(cEl, "x", {duration:.35, ease:"power3"}), qy = G.quickTo(cEl, "y", {duration:.35, ease:"power3"});
    window.addEventListener("mousemove", function(e){ qx(e.clientX); qy(e.clientY); });
    document.addEventListener("mouseover", function(e){
      var t = e.target.closest ? e.target.closest("[data-cur],a,button,summary") : null;
      var k = t && t.getAttribute("data-cur");
      cEl.classList.toggle("big", !!k); cEl.classList.toggle("hov", !!t && !k);
      if (k) cT.textContent = tx("cur_" + k);
      var dk = e.target.closest ? e.target.closest(".dark,.vsec,#loader") : null;
      cEl.classList.toggle("ondark", !!dk);
    });
    // boutons magnétiques
    document.querySelectorAll(".mag").forEach(function(b){
      var bx = G.quickTo(b, "x", {duration:.5, ease:"power3"}), by = G.quickTo(b, "y", {duration:.5, ease:"power3"});
      b.addEventListener("mousemove", function(e){ var r = b.getBoundingClientRect(); bx((e.clientX - r.left - r.width/2) * .35); by((e.clientY - r.top - r.height/2) * .45); });
      b.addEventListener("mouseleave", function(){ G.to(b, {x:0, y:0, duration:.9, ease:"elastic.out(1,.35)"}); });
    });
  }

  /* ---------- terrain WebGL du haut de page ---------- */
  var glState = {m:[.7,.5], tm:[.7,.5], s:0, run:false};
  (function(){
    var cv = $("gl"); if (!cv || lite) return;
    var gl = cv.getContext("webgl", {antialias:false, alpha:false, powerPreference:"low-power"});
    if (!gl) return;
    var vs = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
    var fs = [
      "#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif",
      "uniform vec2 R;uniform float t;uniform vec2 M;uniform float S;uniform vec2 C;",
      "float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}",
      "float n(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),u.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),u.x),u.y);}",
      "float ln(float d,float w){return 1.-smoothstep(w,w+2./R.y,abs(d));}",
      "void main(){",
      " float A=R.x/R.y;",
      " vec2 uv=(gl_FragCoord.xy-.5*R)/R.y;",
      " vec2 mp=(M-.5)*vec2(A,1.);",
      " vec2 d=uv-mp;float dl=length(d);",
      " uv-=d*.32*exp(-dl*dl*10.);",
      " uv.y-=S*.35;",
      " uv+=.012*vec2(n(uv*2.5+t*.15),n(uv*2.5-t*.12+4.));",
      " vec3 Y=vec3(1.,.788,.027);vec3 col=Y;",
      " float st=step(.5,fract((uv.x-C.x)*2.2+.25));col*=1.-.045*st;",
      " vec2 q=uv-C;",
      " float L=ln(length(q)-.34,.004)+ln(q.x,.004)*step(abs(q.y),.62)+(1.-smoothstep(.016,.02,length(q)));",
      " L+=ln(abs(q.y)-.62,.004)*step(abs(q.x),A);",
      " col=mix(col,vec3(.043),clamp(L,0.,1.)*.2);",
      " vec2 s1=vec2(-A*.55,.75);vec2 v1=uv-s1;float a1=atan(v1.x,-v1.y);",
      " float e1=(a1-.55-.12*sin(t*.4))/.09;float b1=exp(-e1*e1)*(1.-smoothstep(.1,1.8,length(v1)));",
      " vec2 s2=vec2(A*.55,.75);vec2 v2=uv-s2;float a2=atan(v2.x,-v2.y);",
      " float e2=(a2+.6+.1*sin(t*.33+1.))/.08;float b2=exp(-e2*e2)*(1.-smoothstep(.1,1.8,length(v2)));",
      " col=mix(col,vec3(1.,.97,.82),(b1+b2)*.38);",
      " col+=vec3(1.,1.,.85)*.13*exp(-dl*dl*7.);",
      " col=mix(col,vec3(1.,.62,0.),(1.-smoothstep(-.7,.1,uv.y+S*.35))*.32);",
      " col+=(h(gl_FragCoord.xy+fract(t))-.5)*.035;",
      " gl_FragColor=vec4(col,1.);",
      "}"].join("\n");
    function sh(type, src){ var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null; }
    var a = sh(gl.VERTEX_SHADER, vs), b = sh(gl.FRAGMENT_SHADER, fs); if (!a || !b) return;
    var pg = gl.createProgram(); gl.attachShader(pg, a); gl.attachShader(pg, b); gl.linkProgram(pg);
    if (!gl.getProgramParameter(pg, gl.LINK_STATUS)) return;
    gl.useProgram(pg);
    var buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]), gl.STATIC_DRAW);
    var lp = gl.getAttribLocation(pg, "p"); gl.enableVertexAttribArray(lp); gl.vertexAttribPointer(lp, 2, gl.FLOAT, false, 0, 0);
    var uR = gl.getUniformLocation(pg, "R"), ut = gl.getUniformLocation(pg, "t"), uM = gl.getUniformLocation(pg, "M"), uS = gl.getUniformLocation(pg, "S"), uC = gl.getUniformLocation(pg, "C");
    function size(){
      var q = isMobile() ? .55 : Math.min(window.devicePixelRatio || 1, 1.25);
      cv.width = Math.round(cv.clientWidth * q); cv.height = Math.round(cv.clientHeight * q);
      gl.viewport(0, 0, cv.width, cv.height);
    }
    size(); window.addEventListener("resize", size);
    if (fine) window.addEventListener("mousemove", function(e){ glState.tm = [e.clientX / innerWidth, 1 - e.clientY / innerHeight]; });
    new IntersectionObserver(function(es){ glState.run = es[0].isIntersecting; }).observe(cv);
    var t0 = performance.now();
    G.ticker.add(function(){
      if (!glState.run) return;
      var t = (performance.now() - t0) / 1000;
      if (!fine) glState.tm = [.5 + .28 * Math.sin(t * .5), .55 + .18 * Math.cos(t * .37)];
      glState.m[0] += (glState.tm[0] - glState.m[0]) * .06; glState.m[1] += (glState.tm[1] - glState.m[1]) * .06;
      var A = cv.width / cv.height, wide = A > 1.1;
      gl.uniform2f(uR, cv.width, cv.height); gl.uniform1f(ut, t); gl.uniform2f(uM, glState.m[0], glState.m[1]);
      gl.uniform1f(uS, glState.s);
      gl.uniform2f(uC, wide ? A * (rtl() ? -.24 : .24) : 0, wide ? 0 : .22);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    });
    cv.classList.add("on");
  })();

  /* ---------- chargement + ouverture ---------- */
  function loader(done){
    var L = $("loader");
    if (!L || html.classList.contains("seen")) { if (L) L.remove(); done(); return; }
    try { sessionStorage.setItem("mfsm-seen", "1"); } catch(e){}
    var o = {v:0}, n = $("ldn"), b = $("ldb");
    G.timeline({onComplete:function(){ L.remove(); done(); }})
      .from(".ld-lion", {scale:0, rotation:-120, duration:.8, ease:"back.out(1.6)"})
      .to(o, {v:100, duration:1.3, ease:"power2.inOut", onUpdate:function(){ n.textContent = Math.round(o.v); b.style.transform = "scaleX(" + o.v / 100 + ")"; }}, "<.1")
      .to(L, {clipPath:"inset(0 0 100% 0)", duration:.9, ease:"expo.inOut"}, "+=.15");
  }
  function whenOpen(fn){
    if (!$("city") || html.classList.contains("city-ok")) { fn(); return; }
    var mo = new MutationObserver(function(){ if (html.classList.contains("city-ok")) { mo.disconnect(); setTimeout(function(){ ST.refresh(); fn(); }, 250); } });
    mo.observe(html, {attributes:true, attributeFilter:["class"]});
  }

  function safe(fn){ try { fn(); } catch(e){ if (window.console) console.warn("MFS anim", e); } }
  var introDone = false, ctx = null, splits = [];
  function split(el, type){
    if (!window.SplitText || !el) return null;
    var s = new SplitText(el, {type:type, mask:type, wordsClass:"w", charsClass:"c"});
    splits.push(s); return s;
  }

  function intro(){
    if (introDone) return;
    var ar = lang === "ar", tl = G.timeline({defaults:{ease:"expo.out"}, onComplete:function(){ introDone = true; html.classList.add("intro-done"); if (sA) sA.revert(); if (sB) sB.revert(); }});
    G.set([".hero .htxt", ".coin-stage"], {opacity:1});
    var sA = window.SplitText ? new SplitText(".h1a", {type:ar ? "words" : "words,chars", mask:ar ? "words" : "chars"}) : null;
    var sB = window.SplitText ? new SplitText(".h1b", {type:ar ? "words" : "words,chars", mask:ar ? "words" : "chars"}) : null;
    if (sA) tl.from(ar ? sA.words : sA.chars, {yPercent:110, duration:1, stagger:ar ? .08 : .018}, 0);
    if (sB) tl.from(ar ? sB.words : sB.chars, {yPercent:115, rotate:ar ? 0 : 6, duration:1.2, stagger:ar ? .1 : .03}, .15);
    tl.from(".kicker", {y:-20, autoAlpha:0, duration:.8}, .1)
      .from([".lead", ".hero .cta-row .btn", ".ages"], {y:30, autoAlpha:0, duration:1, stagger:.08}, .5)
      .from(".coin-spin", {rotationY:-900, scale:.3, autoAlpha:0, duration:2.2, ease:"expo.out"}, .2)
      .from(".coin-shadow", {scale:0, autoAlpha:0, duration:1.4}, .6)
      .from(".scroll-hint", {autoAlpha:0, y:20, duration:.8}, 1.2);
  }

  /* ---------- tout ce qui dépend du texte (refait à chaque changement de langue) ---------- */
  function build(){
    ctx = G.context(function(){
      var R = rtl(), m = isMobile();
      if (introDone) G.set([".hero .htxt", ".coin-stage"], {opacity:1});

      // en-tête inversé sur les parties noires
      document.querySelectorAll(".dark,.vsec,.strip").forEach(function(sec){
        ST.create({trigger:sec, start:"top 40px", end:"bottom 40px", refreshPriority:-1, onToggle:function(self){ hdr.classList.toggle("on-dark", self.isActive); prog.classList.toggle("on-dark", self.isActive); }});
      });

      // haut de page : sortie au défilement + rotation de la médaille
      if (!lite) G.timeline({scrollTrigger:{trigger:"#hero", start:"top top", end:"bottom top", scrub:true, onUpdate:function(s){ glState.s = s.progress; }}})
        .fromTo(".htxt", {yPercent:0, opacity:1}, {yPercent:-18, opacity:.25, ease:"none", immediateRender:false}, 0)
        .to(".coin", {rotationY:R ? -540 : 540, ease:"none"}, 0)
        .to(".coin-stage", {yPercent:30, scale:.85, ease:"none"}, 0)
        .to(".scroll-hint", {opacity:0, ease:"none", duration:.2}, 0);
      // médaille : suit la souris, flotte au repos
      var stg = document.querySelector(".coin-stage");
      G.set(stg, {transformPerspective:1100});
      G.to(stg, {y:-14, duration:2.2, ease:"sine.inOut", yoyo:true, repeat:-1});
      if (fine) {
        var rx = G.quickTo(stg, "rotationX", {duration:.8, ease:"power3"}), ry = G.quickTo(stg, "rotationY", {duration:.8, ease:"power3"});
        var mm = function(e){ ry((e.clientX / innerWidth - .5) * 50); rx(-(e.clientY / innerHeight - .5) * 36); };
        window.addEventListener("mousemove", mm);
        return function(){ window.removeEventListener("mousemove", mm); };
      } else {
        G.fromTo(stg, {rotationY:-25}, {rotationY:25, duration:3.2, ease:"sine.inOut", yoyo:true, repeat:-1});
      }
    });

    ctx.add(function(){
      var R = rtl(), m = isMobile();

      // titres de section : mots qui montent
      safe(function(){
      document.querySelectorAll("h2.sp").forEach(function(h){
        var s = split(h, "words"); if (!s) return;
        G.from(s.words, {yPercent:110, duration:1.1, ease:"expo.out", stagger:.06, scrollTrigger:{trigger:h, start:"top 88%"}});
      });
      G.utils.toArray(".eyebrow").forEach(function(e){
        if (e.closest(".hero")) return;
        G.from(e, {x:R ? 40 : -40, autoAlpha:0, duration:.9, ease:"expo.out", scrollTrigger:{trigger:e, start:"top 90%"}});
      });

      });
      // bande des chiffres
      safe(function(){
      document.querySelectorAll(".strip [data-count]").forEach(function(el){
        var o = {v:0}, end = +el.getAttribute("data-count");
        G.to(o, {v:end, duration:1.4, ease:"power2.out", onUpdate:function(){ el.textContent = Math.round(o.v); }, scrollTrigger:{trigger:el, start:"top 90%"}});
      });
      G.from(".strip .s", {y:40, autoAlpha:0, stagger:.1, duration:.9, ease:"expo.out", scrollTrigger:{trigger:".strip", start:"top 90%"}});

      });
      // pack : défilement horizontal épinglé
      safe(function(){
      if (lite) {
        G.utils.toArray("#htrack .hp").forEach(function(p){ G.from(p, {y:50, autoAlpha:0, duration:.9, ease:"power3.out", scrollTrigger:{trigger:p, start:"top 88%", once:true}}); });
        return;
      }
      var track = $("htrack"), sec = $("pack");
      var dist = function(){ return Math.max(0, track.scrollWidth - innerWidth); };
      var htl = G.timeline({scrollTrigger:{trigger:sec, start:"top top", end:function(){ return "+=" + dist(); }, pin:true, refreshPriority:3, scrub:1, invalidateOnRefresh:true, anticipatePin:1,
        onUpdate:function(s){ $("hbar").style.transform = "scaleX(" + s.progress + ")"; }}});
      htl.to(track, {x:function(){ return (R ? 1 : -1) * dist(); }, ease:"none"}, 0);
      htl.fromTo(".hp-img img", {xPercent:R ? 8 : -8}, {xPercent:R ? -8 : 8, ease:"none"}, 0);
      htl.fromTo(".hp-k,.hp-w,.hp-y", {rotate:R ? -2.5 : 2.5}, {rotate:0, ease:"none", stagger:.05}, 0);

      });
      // pour qui : 30–65 qui se pose
      safe(function(){
      if (lite) {
        G.timeline({scrollTrigger:{trigger:"#whopin", start:"top 75%", once:true}})
          .from("#agebig", {scale:.6, autoAlpha:0, duration:1, ease:"back.out(1.6)"})
          .from(".age-sm", {y:20, autoAlpha:0, duration:.7, ease:"power3.out"}, .4);
        G.from("#wp", {y:30, autoAlpha:0, duration:.9, ease:"power3.out", scrollTrigger:{trigger:"#wp", start:"top 88%", once:true}});
        G.from(".who-body li", {y:30, autoAlpha:0, stagger:.1, duration:.7, ease:"power3.out", scrollTrigger:{trigger:".who-body ul", start:"top 88%", once:true}});
        return;
      }
      G.timeline({scrollTrigger:{trigger:"#whopin", start:"top top", end:"+=110%", pin:true, scrub:1, refreshPriority:2}})
        .from("#agebig .ag:first-child", {xPercent:-140, ease:"power2.out"}, 0)
        .from("#agebig .ag:last-child", {xPercent:140, ease:"power2.out"}, 0)
        .from("#agebig .dash", {scaleX:0, rotate:-90, ease:"power2.out"}, 0)
        .from("#agebig", {scale:1.6, ease:"none"}, 0)
        .from(".age-sm", {autoAlpha:0, y:40, letterSpacing:"1em"}, .5);
      var wp = split($("wp"), "words");
      if (wp) G.to(wp.words, {opacity:1, stagger:.1, ease:"none", scrollTrigger:{trigger:"#wp", start:"top 80%", end:"bottom 45%", scrub:true}});
      G.from(".who-body li", {x:R ? -60 : 60, autoAlpha:0, stagger:.12, duration:1, ease:"expo.out", scrollTrigger:{trigger:".who-body ul", start:"top 85%"}});

      });
      // vidéo : le cadre s'ouvre en plein écran
      safe(function(){
      if (lite) { G.from(".vcap > *", {y:30, autoAlpha:0, stagger:.08, duration:.8, ease:"power3.out", scrollTrigger:{trigger:"#vframe", start:"top 70%", once:true}}); return; }
      G.timeline({scrollTrigger:{trigger:"#video", start:"top top", end:"+=120%", pin:true, scrub:1, refreshPriority:1}})
        .fromTo("#vframe", {clipPath:m ? "inset(16% 5% 16% 5% round 26px)" : "inset(12% 9% 12% 9% round 40px)"}, {clipPath:"inset(0% 0% 0% 0% round 0px)", ease:"power2.inOut"}, 0)
        .fromTo("#hvid", {scale:1.3}, {scale:1, ease:"power2.inOut"}, 0)
        .from(".vcap > *", {y:60, autoAlpha:0, stagger:.08, ease:"power2.out"}, .45);

      });
      // photos : colonnes en parallaxe + images qui se dévoilent
      safe(function(){
      if (lite) { ST.batch(".pcols button", {start:"top 94%", once:true, onEnter:function(b){ G.fromTo(b, {y:40, autoAlpha:0}, {y:0, autoAlpha:1, duration:.8, ease:"power3.out", stagger:.08}); }}); return; }
      document.querySelectorAll(".pcol").forEach(function(c){
        var sp = +c.getAttribute("data-speed") * (m ? .5 : 1);
        G.to(c, {yPercent:sp, ease:"none", scrollTrigger:{trigger:"#gal", start:"top bottom", end:"bottom top", scrub:true}});
      });
      ST.batch(".pcols button", {start:"top 92%", onEnter:function(b){ G.fromTo(b, {clipPath:"inset(100% 0% 0% 0% round 18px)"}, {clipPath:"inset(0% 0% 0% 0% round 18px)", duration:1.2, ease:"expo.out", stagger:.1}); G.fromTo(b.map(function(x){ return x.querySelector("img"); }), {scale:1.35}, {scale:1, duration:1.6, ease:"expo.out", stagger:.1}); }});

      });
      // offre : le ticket bascule et le prix compte jusqu'à 290
      safe(function(){
      var price = $("price"), po = {v:0};
      G.timeline({scrollTrigger:{trigger:"#ticket", start:"top 82%"}})
        .from("#ticket", lite ? {y:60, autoAlpha:0, duration:.9, ease:"power3.out"} : {rotationX:-75, y:140, autoAlpha:0, transformOrigin:"50% 100%", duration:1.4, ease:"expo.out"})
        .to(po, {v:290, duration:1.6, ease:"power3.out", onUpdate:function(){ price.textContent = Math.round(po.v); }}, .2)
        .from("#ticket li", {x:R ? -40 : 40, autoAlpha:0, stagger:.1, duration:.8, ease:"expo.out"}, .4)
        .from("#ticket .r .btn", {scale:.6, autoAlpha:0, duration:.9, ease:"back.out(2)"}, .8);

      });
      // étapes : le ballon suit le tracé
      safe(function(){
      if (!lite && !m && window.MotionPathPlugin && $("route")) {
        var path = $("route"), Lp = path.getTotalLength();
        G.set(path, {strokeDasharray:Lp, strokeDashoffset:Lp});
        var stl = G.timeline({scrollTrigger:{trigger:"#steps", start:"top 70%", end:"bottom 60%", scrub:1}});
        stl.to(path, {strokeDashoffset:0, ease:"none"}, 0)
           .to("#dball", {motionPath:{path:path, align:path, alignOrigin:[.5,.5]}, rotation:720, ease:"none"}, 0);
      }
      document.querySelectorAll("#steps .step").forEach(function(s, i){
        var left = (i % 2 === 0) !== R;
        G.from(s, lite ? {y:40, autoAlpha:0, duration:.8, ease:"power3.out", scrollTrigger:{trigger:s, start:"top 88%", once:true}} : {x:left ? -90 : 90, autoAlpha:0, rotate:left ? -4 : 4, duration:1.1, ease:"expo.out", scrollTrigger:{trigger:s, start:"top 85%"}});
        G.from(s.querySelector(".num"), {scale:0, rotate:-180, duration:1, ease:"back.out(2)", scrollTrigger:{trigger:s, start:"top 80%"}});
      });

      });
      // FAQ
      safe(function(){
      G.from(".faq details", {y:50, autoAlpha:0, stagger:.08, duration:.9, ease:"expo.out", scrollTrigger:{trigger:".faq", start:"top 85%"}});

      });
      // contact : grand texte qui défile, penché par la vitesse
      safe(function(){
      var mg = $("mega");
      if (mg) {
        var words = (T[lang].marq || []).slice(), one = words.map(function(w){ return "<span>" + w + "</span>"; }).join("");
        mg.innerHTML = one + one;
        var loop = G.to(mg, {xPercent:R ? 50 : -50, duration:m ? 22 : 34, ease:"none", repeat:-1});
        if (lite) return;
        var sk = G.quickTo(mg, "skewX", {duration:.5, ease:"power3"});
        ST.create({trigger:".contact", start:"top bottom", end:"bottom top", onUpdate:function(s){
          var v = s.getVelocity(); sk(G.utils.clamp(-14, 14, v / -120));
          G.to(loop, {timeScale:1 + Math.min(4, Math.abs(v) / 600), duration:.3, overwrite:true});
          G.to(loop, {timeScale:1, duration:1.2, delay:.3});
        }});
      }
      G.from(".ctacard", {y:80, rotate:R ? 3 : -3, autoAlpha:0, duration:1.2, ease:"expo.out", scrollTrigger:{trigger:".cgrid", start:"top 85%"}});
      G.from(".ibox", {y:50, autoAlpha:0, stagger:.08, duration:1, ease:"expo.out", scrollTrigger:{trigger:".info", start:"top 88%"}});
      G.from(".ct-lion", {rotation:-200, scale:0, duration:1.4, ease:"back.out(1.6)", scrollTrigger:{trigger:".ctacard", start:"top 80%"}});
      });
    });

    // ticket : reflet qui suit la souris
    var tk = $("ticket");
    if (fine && tk && !tk._t) {
      tk._t = 1;
      var trx = G.quickTo(tk, "rotationY", {duration:.6, ease:"power3"}), tr2 = G.quickTo(tk, "rotationX", {duration:.6, ease:"power3"});
      tk.addEventListener("mousemove", function(e){ var r = tk.getBoundingClientRect(), px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
        trx((px - .5) * 12); tr2(-(py - .5) * 10); tk.style.setProperty("--gx", px * 100 + "%"); tk.style.setProperty("--gy", py * 100 + "%"); });
      tk.addEventListener("mouseleave", function(){ trx(0); tr2(0); });
    }
    ST.refresh();
  }

  /* ---------- branchement sur la langue ---------- */
  var started = false, _apply = window.apply;
  window.apply = function(l){
    if (ctx) { ctx.revert(); splits.forEach(function(s){ s.revert(); }); splits = []; ctx = null; }
    _apply(l);
    if (!started) {
      started = true;
      loader(function(){ whenOpen(intro); });
    }
    build();
  };

  window.addEventListener("load", function(){ ST.refresh(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function(){ ST.refresh(); });
  var rw = innerWidth;
  window.addEventListener("resize", function(){ if (Math.abs(innerWidth - rw) > 40) { rw = innerWidth; buildEdge(); } });
})();
