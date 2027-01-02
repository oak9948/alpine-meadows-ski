// Keep useful browser errors together so they can be copied from DevTools.
(() => {
  const limit = 40;
  const entries = [];
  const seen = new WeakSet();
  const originalError = console.error.bind(console);

  function printable(value) {
    if (value instanceof Error) return value.message || value.name;
    if (typeof value === 'string') return value;
    try { return JSON.stringify(value); } catch { return String(value); }
  }

  function add(source, error, details = {}) {
    try {
      if (error && (typeof error === 'object' || typeof error === 'function')) {
        if (seen.has(error)) return;
        seen.add(error);
      }
      const isError = error instanceof Error;
      const entry = {
        time: new Date().toISOString(),
        source,
        name: isError ? error.name : undefined,
        message: printable(error),
        stack: isError ? error.stack : new Error(printable(error)).stack,
        page: location.origin + location.pathname,
        browser: navigator.userAgent,
        ...details
      };
      entries.push(entry);
      if (entries.length > limit) entries.shift();
      originalError('[Alpine diagnostics]', entry);
    } catch (captureError) {
      originalError('[Alpine diagnostics] could not record an error', captureError);
    }
  }

  addEventListener('error', event => {
    const file = event.filename ? (() => {
      try { const url = new URL(event.filename); return url.origin + url.pathname; }
      catch { return event.filename; }
    })() : undefined;
    add(event.error ? 'uncaught error' : 'resource error', event.error || event.message, {
      file,
      line: event.lineno || undefined,
      column: event.colno || undefined
    });
  });

  addEventListener('unhandledrejection', event => {
    add('unhandled promise rejection', event.reason);
  });

  // The game catches some failures and reports them with console.error, so keep those too.
  console.error = (...args) => {
    const error = args.find(value => value instanceof Error);
    add('console.error', error || args.map(printable).join(' '));
    originalError(...args);
  };

  window.alpineDiagnostics = Object.freeze({
    entries: () => entries.map(entry => ({ ...entry })),
    clear: () => { entries.length = 0; },
    copy: async () => {
      const text = JSON.stringify(entries, null, 2);
      await navigator.clipboard.writeText(text);
      return entries.length;
    }
  });
})();
