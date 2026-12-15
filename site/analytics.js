/* Counts page views with GoatCounter (no cookies, no personal data) once CT_CONFIG.goatcounter is set.
   The site changes pages with the # in the address, so each page change is counted by hand. */
(function () {
  var code = (window.CT_CONFIG || {}).goatcounter;
  if (!code) return;
  window.goatcounter = { no_onload: true };
  var ready = false, waiting = false;
  window.ctTrack = function () {
    if (!ready) { waiting = true; return; }
    window.goatcounter.count({ path: (location.hash.replace(/^#/, "") || "/"), title: document.title });
  };
  var s = document.createElement("script");
  s.async = true;
  s.src = "https://gc.zgo.at/count.js";
  s.setAttribute("data-goatcounter", "https://" + code + ".goatcounter.com/count");
  s.onload = function () { ready = true; if (waiting) window.ctTrack(); };
  document.head.appendChild(s);
})();
