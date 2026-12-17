/* Optional accounts (Supabase). Lets people sign in with an email and password so the players and teams
   they follow sync across devices, and choose whether to get emails. Off when no keys are set in config.js.
   The key used here is Supabase's public (publishable) key; row-level security keeps each person's rows private. */
(function () {
  "use strict";
  var cfg = window.CT_CONFIG || {};
  var KIND = { p: "player", t: "team" }, BACK = { player: "p", team: "t" };
  var A = window.CTAccount = { enabled: !!(cfg.supabaseUrl && cfg.supabaseKey), user: null, prefs: null, ready: false, onChange: function () {}, recovery: false };
  var sb = null, waiting = [];

  function localGet() {
    try { var f = JSON.parse(localStorage.getItem("ctot-follows") || "{}"); return { p: f.p || [], t: f.t || [] }; }
    catch (e) { return { p: [], t: [] }; }
  }
  function localSet(f) { try { localStorage.setItem("ctot-follows", JSON.stringify(f)); } catch (e) { /* private mode */ } }

  function load(src, cb) {
    var s = document.createElement("script");
    s.src = src; s.async = true; s.onload = cb; s.onerror = function () { A.enabled = false; A.ready = true; A.onChange(); };
    document.head.appendChild(s);
  }

  // Merge what is saved on the account with what this browser already has, and save the union both ways.
  function sync() {
    if (!sb || !A.user) return Promise.resolve();
    return sb.from("follows").select("kind,item").then(function (r) {
      if (r.error) return;
      var local = localGet(), server = { p: [], t: [] }, add = [];
      (r.data || []).forEach(function (row) { var k = BACK[row.kind]; if (k && server[k].indexOf(row.item) < 0) server[k].push(row.item); });
      ["p", "t"].forEach(function (k) {
        local[k].forEach(function (id) { if (server[k].indexOf(id) < 0) { add.push({ user_id: A.user.id, kind: KIND[k], item: id }); server[k].push(id); } });
      });
      localSet(server);
      if (add.length) return sb.from("follows").insert(add);
    }).then(function () {
      return sb.from("email_prefs").select("weekly,alerts").maybeSingle().then(function (r) {
        if (r && r.data) { A.prefs = r.data; return; }
        // first sign-in: apply the email choice made on the sign-up form
        var want = !!(A.user.user_metadata && A.user.user_metadata.wants_emails);
        A.prefs = { weekly: want, alerts: want };
        return sb.from("email_prefs").upsert({ user_id: A.user.id, weekly: want, alerts: want, updated_at: new Date().toISOString() });
      });
    });
  }

  function setUser(session) {
    var u = session && session.user ? session.user : null;
    var changed = (u && u.id) !== (A.user && A.user.id);
    A.user = u;
    if (!u) { A.prefs = null; A.ready = true; A.onChange(); return; }
    if (!changed && A.ready) return;
    sync().then(function () { A.ready = true; A.onChange(true); });
  }

  A.init = function (cb) {
    if (cb) A.onChange = cb;
    if (!A.enabled) { A.ready = true; return; }
    load("vendor/supabase.js?v=2.120.1", function () {
      try {
        sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey, { auth: { flowType: "pkce", persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
      } catch (e) { A.enabled = false; A.ready = true; A.onChange(); return; }
      sb.auth.onAuthStateChange(function (ev, session) {
        if (ev === "PASSWORD_RECOVERY") A.recovery = true;
        setTimeout(function () { setUser(session); }, 0);
      });
      sb.auth.getSession().then(function (r) { setUser(r.data && r.data.session); });
      // tidy the address bar after the email link brings people back
      if (/[?&]code=/.test(location.search)) { try { history.replaceState(null, "", location.pathname + (location.hash || "#/account")); } catch (e) { /* ignore */ } }
    });
  };

  function msg(error) {
    if (!error) return "";
    var m = String(error.message || error);
    if (/invalid login/i.test(m)) return "That email and password don't match, or the email isn't confirmed yet.";
    if (/already registered|already been registered/i.test(m)) return "There's already an account with that email. Try signing in.";
    if (/password/i.test(m) && /6|short|weak/i.test(m)) return "Please use a password with at least 8 characters.";
    if (/rate|too many|seconds/i.test(m)) return "Too many tries. Please wait a minute and try again.";
    return m;
  }
  A.signUp = function (email, password, wantEmails) {
    return sb.auth.signUp({ email: email, password: password, options: { emailRedirectTo: location.origin + "/#/account", data: { wants_emails: !!wantEmails } } })
      .then(function (r) {
        if (r.error) return { error: msg(r.error) };
        // an existing confirmed address comes back with no identities
        if (r.data && r.data.user && r.data.user.identities && !r.data.user.identities.length) return { error: "There's already an account with that email. Try signing in." };
        return { confirm: !r.data.session };
      });
  };
  A.signIn = function (email, password) {
    return sb.auth.signInWithPassword({ email: email, password: password }).then(function (r) {
      return r.error ? { error: msg(r.error) } : {};
    });
  };
  A.signOut = function () { return sb.auth.signOut(); };
  A.reset = function (email) {
    return sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + "/#/account" }).then(function (r) { return r.error ? { error: msg(r.error) } : {}; });
  };
  A.newPassword = function (password) {
    return sb.auth.updateUser({ password: password }).then(function (r) { if (!r.error) A.recovery = false; return r.error ? { error: msg(r.error) } : {}; });
  };
  A.setPrefs = function (p) {
    if (!sb || !A.user) return Promise.resolve();
    var row = { user_id: A.user.id, weekly: !!p.weekly, alerts: !!p.alerts, updated_at: new Date().toISOString() };
    return sb.from("email_prefs").upsert(row).then(function (r) { if (!r.error) A.prefs = { weekly: row.weekly, alerts: row.alerts }; return r; });
  };
  // keep the account in step when someone follows or unfollows
  A.setFollow = function (kind, id, on) {
    if (!sb || !A.user) return;
    if (on) sb.from("follows").insert({ user_id: A.user.id, kind: KIND[kind], item: id }).then(function () {});
    else sb.from("follows").delete().eq("kind", KIND[kind]).eq("item", id).then(function () {});
  };
})();
