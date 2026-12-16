// Static, narrowly scoped bootstrap. The first App Router canonical URL
// update may erase a fragment selected after its initial URL snapshot but before
// hydration. Preserve only an actual festival observance on the same document.
// No storage, network, arbitrary URL rewriting or persistent history interception.
export const initialFestivalFragmentGuard = String.raw`(() => {
  const path = location.pathname.replace(/\/$/, "");
  if (path !== "/festival-calendar" && path !== "/hi/festival-calendar") return;
  const initialPath = location.pathname;
  const initialSearch = location.search;
  const original = history.replaceState;
  let active = true;
  let deadline;
  const valid = hash => /^#observance-\d{4}-\d{2}-\d{2}-[a-z0-9-]+$/.test(hash);
  function stop() {
    if (!active) return;
    active = false;
    clearTimeout(deadline);
    window.removeEventListener("naksharix:festival-fragment-hydrated", stop);
    window.removeEventListener("popstate", onPopState);
    window.removeEventListener("pagehide", stop);
    document.removeEventListener("click", onLink, true);
    // Do not clobber a later wrapper installed by Next or another owner.
    if (history.replaceState === guarded) history.replaceState = original;
  }
  // Assigning location.hash can dispatch popstate before hashchange, including
  // when a visitor selects a new observance. There is no saved fragment here:
  // a back/forward traversal to an empty/different fragment is respected by
  // the live location check. Stop only when leaving the initial route/query.
  function onPopState() {
    if (location.pathname !== initialPath || location.search !== initialSearch) stop();
  }
  function onLink(event) {
    const anchor = event.target?.closest?.("a[href]");
    if (!anchor) return;
    try {
      const href = new URL(anchor.href, location.href);
      // Respect an explicit navigation away from the current observance.
      if (href.origin !== location.origin || href.pathname !== initialPath ||
          href.search !== initialSearch || !valid(href.hash)) stop();
    } catch { stop(); }
  }
  function guarded(state, unused, url) {
    let next = url;
    if (active && state?.__NA === true && url != null &&
        location.pathname === initialPath && location.search === initialSearch &&
        valid(location.hash) && document.getElementById(location.hash.slice(1))) {
      try {
        const target = new URL(url, location.href);
        if (target.origin === location.origin && target.pathname === initialPath &&
            target.search === initialSearch && !target.hash) {
          target.hash = location.hash;
          next = target.pathname + target.search + target.hash;
        }
      } catch { /* Let the native history API validate its original input. */ }
    }
    return original.call(this, state, unused, next);
  }
  history.replaceState = guarded;
  window.addEventListener("naksharix:festival-fragment-hydrated", stop);
  window.addEventListener("popstate", onPopState);
  window.addEventListener("pagehide", stop);
  document.addEventListener("click", onLink, true);
  deadline = setTimeout(stop, 10000);
})();`;
