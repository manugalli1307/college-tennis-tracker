/* countries.js: one country per player.
   Order of trust: manual overrides (data/country_overrides.json) > ATP profile country > country on the draw sheets > hometown.
   Every source is turned into the same country names so searching and counting work. */
(function (root) {
  var CODES = {
    USA: "United States", GBR: "Great Britain", ESP: "Spain", FRA: "France", GER: "Germany", ITA: "Italy", AUS: "Australia",
    RSA: "South Africa", JPN: "Japan", CAN: "Canada", MEX: "Mexico", BRA: "Brazil", ARG: "Argentina", POL: "Poland",
    NED: "Netherlands", SWE: "Sweden", ROU: "Romania", ROM: "Romania", SLO: "Slovenia", SVN: "Slovenia", POR: "Portugal",
    NZL: "New Zealand", BEL: "Belgium", SRB: "Serbia", MAR: "Morocco", NOR: "Norway", GRE: "Greece", HUN: "Hungary",
    THA: "Thailand", SUI: "Switzerland", ISR: "Israel", COL: "Colombia", UKR: "Ukraine", TUN: "Tunisia", CRO: "Croatia",
    CZE: "Czechia", BOL: "Bolivia", IND: "India", IRL: "Ireland", DEN: "Denmark", FIN: "Finland", AUT: "Austria",
    BUL: "Bulgaria", CHI: "Chile", CHN: "China", KOR: "South Korea", TUR: "Turkey", RUS: "Russia", BLR: "Belarus",
    SVK: "Slovakia", LTU: "Lithuania", LAT: "Latvia", EST: "Estonia", CYP: "Cyprus", LUX: "Luxembourg", MNE: "Montenegro",
    MKD: "North Macedonia", BIH: "Bosnia and Herzegovina", GEO: "Georgia", KAZ: "Kazakhstan", UZB: "Uzbekistan",
    EGY: "Egypt", LBN: "Lebanon", LIB: "Lebanon", JOR: "Jordan", ZIM: "Zimbabwe", NAM: "Namibia", DOM: "Dominican Republic",
    ECU: "Ecuador", PER: "Peru", PAR: "Paraguay", URU: "Uruguay", VEN: "Venezuela", CRC: "Costa Rica", NCA: "Nicaragua",
    ESA: "El Salvador", GUA: "Guatemala", PUR: "Puerto Rico", JAM: "Jamaica", BAH: "Bahamas", BER: "Bermuda",
    ANT: "Antigua and Barbuda", SGP: "Singapore", MAS: "Malaysia", INA: "Indonesia", HKG: "Hong Kong", TPE: "Chinese Taipei",
    PHI: "Philippines", VIE: "Vietnam", MDA: "Moldova", ALB: "Albania", ISL: "Iceland", MLT: "Malta", MON: "Monaco",
    AZE: "Azerbaijan", ARM: "Armenia", SYR: "Syria", UAE: "United Arab Emirates", QAT: "Qatar", KUW: "Kuwait", BRN: "Bahrain",
    PAN: "Panama", HON: "Honduras", CUB: "Cuba", TTO: "Trinidad and Tobago", BAR: "Barbados", BDI: "Burundi", KEN: "Kenya",
    NGR: "Nigeria", GHA: "Ghana", UGA: "Uganda", ZAM: "Zambia", BOT: "Botswana", MRI: "Mauritius", ALG: "Algeria",
    SEN: "Senegal", CIV: "Ivory Coast", SRI: "Sri Lanka", PAK: "Pakistan", BAN: "Bangladesh", NEP: "Nepal", IRI: "Iran",
    IRQ: "Iraq", KSA: "Saudi Arabia", OMA: "Oman", TKM: "Turkmenistan", KGZ: "Kyrgyzstan", TJK: "Tajikistan",
    MGL: "Mongolia", LIE: "Liechtenstein", AND: "Andorra", SMR: "San Marino", KOS: "Kosovo", FIJ: "Fiji", GUM: "Guam",
    HAI: "Haiti", ISV: "US Virgin Islands", CAY: "Cayman Islands", AHO: "Netherlands Antilles", ARU: "Aruba"
  };
  var ALIAS = {
    "usa": "United States", "united states of america": "United States", "us": "United States", "u s": "United States",
    "uk": "Great Britain", "united kingdom": "Great Britain", "great britain": "Great Britain", "england": "Great Britain",
    "scotland": "Great Britain", "wales": "Great Britain", "northern ireland": "Great Britain", "berkshire": "Great Britain",
    "czech republic": "Czechia", "czechia": "Czechia", "czech": "Czechia", "rsa": "South Africa", "south africa": "South Africa",
    "dominican rep": "Dominican Republic", "dominican republic": "Dominican Republic",
    "bosnia and herzeg": "Bosnia and Herzegovina", "bosnia and herzegovina": "Bosnia and Herzegovina", "bosnia": "Bosnia and Herzegovina",
    "moldavsko": "Moldova", "moldova": "Moldova", "n mariana isl": "Northern Mariana Islands", "the netherlands": "Netherlands",
    "holland": "Netherlands", "korea": "South Korea", "republic of korea": "South Korea", "turkiye": "Turkey",
    "macedonia": "North Macedonia", "uae": "United Arab Emirates", "ivory coast": "Ivory Coast", "cote d ivoire": "Ivory Coast",
    "slovak republic": "Slovakia", "chinese taipei": "Chinese Taipei", "taiwan": "Chinese Taipei", "hong kong": "Hong Kong",
    "russian federation": "Russia", "viet nam": "Vietnam"
  };
  var KNOWN = {};
  Object.keys(CODES).forEach(function (k) { KNOWN[plain(CODES[k])] = CODES[k]; });
  [
    "Afghanistan", "Austria", "Belarus", "Belgium", "Bulgaria", "Burundi", "Cameroon", "Cuba", "Estonia", "Finland",
    "Greece", "Guatemala", "Hungary", "Iceland", "Indonesia", "Ireland", "Italy", "Kenya", "Latvia", "Lithuania", "Malaysia",
    "Mexico", "Montenegro", "Norway", "Peru", "Poland", "Portugal", "Romania", "Serbia", "Singapore", "Slovenia", "Sweden",
    "Switzerland", "Thailand", "Ukraine", "Uruguay", "Venezuela", "Zimbabwe"
  ].forEach(function (n) { KNOWN[plain(n)] = n; });

  var US_STATE = {};
  [
    "alabama", "al", "ala", "alaska", "ak", "arizona", "az", "ariz", "arkansas", "ark", "california", "ca", "calif", "colorado", "co", "colo",
    "connecticut", "ct", "conn", "delaware", "del", "florida", "fl", "fla", "ga", "hawaii", "hi", "idaho", "illinois", "il", "ill", "indiana", "ind",
    "iowa", "ia", "kansas", "ks", "kan", "kentucky", "ky", "louisiana", "maine", "maryland", "md", "massachusetts", "ma", "mass", "michigan",
    "mi", "mich", "minnesota", "mn", "minn", "mississippi", "miss", "missouri", "mo", "montana", "mt", "nebraska", "neb", "nevada", "nv", "nev",
    "new hampshire", "n h", "nh", "new jersey", "n j", "nj", "new mexico", "n m", "nm", "new york", "n y", "ny", "north carolina", "n c", "nc",
    "north dakota", "n d", "nd", "ohio", "oh", "oklahoma", "okla", "oregon", "ore", "pennsylvania", "pa", "penn", "rhode island", "r i", "ri",
    "south carolina", "s c", "sc", "south dakota", "s d", "sd", "tennessee", "tenn", "tn", "texas", "tx", "utah", "ut", "vermont", "vt",
    "virginia", "va", "washington", "wash", "wa", "west virginia", "w va", "wv", "wisconsin", "wis", "wi", "wyoming", "wyo", "wy",
    "district of columbia", "d c", "dc"
  ].forEach(function (s) { US_STATE[s] = 1; });
  var CA_PROV = {};
  ["ontario", "on", "ont", "quebec", "qc", "que", "british columbia", "b c", "bc", "alberta", "ab", "alta", "manitoba", "mb", "man",
    "saskatchewan", "sk", "sask", "nova scotia", "ns", "n s", "new brunswick", "nb", "n b", "newfoundland", "pei", "p e i"].forEach(function (s) { CA_PROV[s] = 1; });

  function plain(s) {
    return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  }

  // one raw value (code, ATP name, TE name) -> canonical country name, or ""
  function norm(raw) {
    var s = String(raw || "").split(/\s+(?:Height|Weight|Age|Born)\b/)[0].trim();
    if (!s) return "";
    var u = s.toUpperCase();
    if (/^[A-Z]{3}$/.test(u) && CODES[u]) return CODES[u];
    var p = plain(s);
    if (ALIAS[p]) return ALIAS[p];
    if (KNOWN[p]) return KNOWN[p];
    if (p.length > 3 && /^[a-z ]+$/.test(p)) return s.replace(/\s+/g, " ");   // an unfamiliar full name: keep as written
    return "";
  }

  // "Pinehurst, N.C." / "Madrid, Spain / IMG Academy" -> country
  function fromHometown(h) {
    var s = String(h || "").split("/")[0].trim();
    if (!s) return "";
    var toks = s.split(",").map(function (x) { return x.trim(); }).filter(Boolean);
    if (!toks.length) return "";
    var last = plain(toks[toks.length - 1]);
    if (toks.length > 1 && US_STATE[last]) return last === "georgia" ? "" : "United States";
    if (toks.length > 1 && CA_PROV[last]) return "Canada";
    if (last === "georgia") return toks.length > 1 ? "" : "Georgia";
    if (toks.length === 1 && US_STATE[last] && last.length > 3) return "United States";
    if (ALIAS[last]) return ALIAS[last];
    if (KNOWN[last]) return KNOWN[last];
    return "";
  }

  // players: array with id/hometown; ranks: {id:{country}}; matches: [{p1:{country,roster}}]; overrides: {id:country}
  function build(players, ranks, matches, overrides) {
    var fromMatch = {};
    (matches || []).forEach(function (m) {
      ["p1", "p2"].forEach(function (k) {
        var s = m[k];
        if (!s || !s.country || !s.roster) return;
        var c = norm(s.country);
        if (!c) return;
        s.roster.forEach(function (id) {
          var o = fromMatch[id] || (fromMatch[id] = {});
          o[c] = (o[c] || 0) + 1;
        });
      });
    });
    var out = {}, src = {};
    (players || []).forEach(function (p) {
      var id = p.id, c = "", how = "";
      if (overrides && overrides[id]) { c = norm(overrides[id]) || overrides[id]; how = "manual"; }
      if (!c && ranks && ranks[id] && ranks[id].country) { c = norm(ranks[id].country); how = "ATP"; }
      if (!c && fromMatch[id]) {
        var best = Object.keys(fromMatch[id]).sort(function (a, b) { return fromMatch[id][b] - fromMatch[id][a]; })[0];
        c = best || ""; how = "draws";
      }
      if (!c) { c = fromHometown(p.hometown); how = "hometown"; }
      if (c) { out[id] = c; src[id] = how; }
    });
    return { country: out, source: src };
  }

  var api = { norm: norm, fromHometown: fromHometown, build: build };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.CTCountry = api;
})(typeof window !== "undefined" ? window : this);
