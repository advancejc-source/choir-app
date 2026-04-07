// router.js — hash-based routing

const routes = {};

export function registerRoute(hash, handler) {
  routes[hash] = handler;
}

export function navigate(hash) {
  window.location.hash = hash;
}

export function currentRoute() {
  return window.location.hash || '#/';
}

function matchRoute(hash) {
  // Exact match first
  if (routes[hash]) return { handler: routes[hash], params: {} };

  // Pattern match (e.g., #/conductor/song/:id)
  for (const pattern of Object.keys(routes)) {
    const patternParts = pattern.split('/');
    const hashParts = hash.split('/');

    if (patternParts.length !== hashParts.length) continue;

    const params = {};
    let matched = true;

    for (let i = 0; i < patternParts.length; i++) {
      if (patternParts[i].startsWith(':')) {
        params[patternParts[i].slice(1)] = hashParts[i];
      } else if (patternParts[i] !== hashParts[i]) {
        matched = false;
        break;
      }
    }

    if (matched) return { handler: routes[pattern], params };
  }

  return null;
}

export function handleRoute() {
  const hash = currentRoute();

  // Hide all pages
  document.querySelectorAll('.page').forEach((p) => {
    p.classList.remove('page--active');
  });

  const match = matchRoute(hash);
  if (match) {
    match.handler(match.params);
  } else {
    // Fallback to home
    navigate('#/');
  }
}

export function initRouter() {
  window.addEventListener('hashchange', handleRoute);
  handleRoute();
}
