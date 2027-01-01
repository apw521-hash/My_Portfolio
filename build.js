/*
 * Packages a deploy folder into dist/.
 *
 * Rather than an exclude list (which silently ships whatever you forget to
 * exclude), this walks the three HTML pages, collects every local reference
 * they actually make — src, href, srcset, data-full — and copies only those.
 * Anything the site does not ask for cannot end up published.
 *
 *   node build.js
 *
 * Then deploy dist/ (see README).
 */

const fs = require('fs');
const path = require('path');

const root = __dirname;
const out = path.join(root, 'dist');

// Add any new page here, or it will not be deployed. Listed explicitly rather
// than globbed so old files like apw.html can never sneak into a release.
const pages = ['index.html', 'behind_lens.html', 'contact.html', 'gatepass.html', 'reporting.html', 'apps.html'];

/* ---------- collect every local reference ---------- */

const wanted = new Set(pages);

for (const page of pages) {
  const html = fs.readFileSync(path.join(root, page), 'utf8');
  const refs = new Set();

  for (const m of html.matchAll(/(?:src|href)="([^"]+)"/g)) refs.add(m[1]);
  for (const m of html.matchAll(/data-full="([^"]+)"/g)) refs.add(m[1]);
  for (const m of html.matchAll(/srcset="([^"]+)"/g)) {
    m[1].split(',').forEach((p) => refs.add(p.trim().split(/\s+/)[0]));
  }

  for (const ref of refs) {
    if (!ref || /^(https?:|mailto:|data:|#)/.test(ref)) continue;
    // drop #section and ?query so "index.html#work" resolves to the file
    wanted.add(ref.replace(/^\.\//, '').split(/[#?]/)[0]);
  }
}

/* ---------- copy ---------- */

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

let bytes = 0;
const missing = [];

for (const ref of [...wanted].sort()) {
  const from = path.join(root, ref);
  if (!fs.existsSync(from)) {
    missing.push(ref);
    continue;
  }
  const to = path.join(out, ref);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
  bytes += fs.statSync(from).size;
}

/* ---------- version CSS and JS ---------- */

// Browsers keep CSS and JS for an hour, so a new page could load an old file.
// A content hash in the URL changes only when the file does.
for (const page of fs.readdirSync(out).filter((f) => f.endsWith('.html'))) {
  const file = path.join(out, page);
  const html = fs.readFileSync(file, 'utf8').replace(
    /\b(href|src)="(assets\/(?:css|js)\/[^"?#]+)"/g,
    (match, attr, ref) => {
      const source = path.join(out, ref);
      if (!fs.existsSync(source)) return match;
      const hash = require('crypto').createHash('sha256').update(fs.readFileSync(source)).digest('hex');
      return `${attr}="${ref}?v=${hash.slice(0, 8)}"`;
    }
  );
  fs.writeFileSync(file, html);
}

/* ---------- Cloudflare Pages headers ---------- */

fs.writeFileSync(
  path.join(out, '_headers'),
  `# Cloudflare Pages response headers.

/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  X-Frame-Options: SAMEORIGIN
  Permissions-Policy: geolocation=(), microphone=(), camera=()

# Photos are content-addressed by filename and never change in place.
/assets/images/*
  Cache-Control: public, max-age=31536000, immutable

# CSS and JS filenames are NOT versioned, so keep the browser window short —
# otherwise an edit could take a year to reach someone who already visited.
/assets/css/*
  Cache-Control: public, max-age=3600, must-revalidate

/assets/js/*
  Cache-Control: public, max-age=3600, must-revalidate
`
);

/* ---------- report ---------- */

const count = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).reduce(
    (n, e) => n + (e.isDirectory() ? count(path.join(dir, e.name)) : 1),
    0
  );

console.log(`dist/  ${count(out)} files  ${(bytes / 1024 / 1024).toFixed(1)} MB`);
if (missing.length) {
  console.log('\nMISSING (referenced but not on disk):');
  missing.forEach((m) => console.log('  ' + m));
  process.exitCode = 1;
} else {
  console.log('every referenced file resolved');
}
