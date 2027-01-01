/* Andrey PW — portfolio behaviour.
   Vanilla, no dependencies. Everything here is an enhancement: with JS
   disabled the site still renders and reads correctly. */

(function () {
  'use strict';

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var root = document.documentElement;

  var $$ = function (sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); };

  /* ---------- theme toggle (the initial theme is set by a tiny inline script in <head>) ---------- */

  var themeBtn = document.getElementById('themeToggle');
  var themeMeta = document.querySelector('meta[name="theme-color"]');

  var applyTheme = function (theme, save) {
    root.setAttribute('data-theme', theme);
    if (themeBtn) {
      themeBtn.setAttribute('aria-label', theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
    }
    if (themeMeta) themeMeta.setAttribute('content', theme === 'dark' ? '#0c0d0f' : '#fbfaf8');
    if (save) {
      try { localStorage.setItem('theme', theme); } catch (e) { /* private mode: just don't remember it */ }
    }
  };

  applyTheme(root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light', false);
  if (themeBtn) {
    themeBtn.addEventListener('click', function () {
      applyTheme(root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark', true);
    });
  }

  /* ---------- scroll progress bar ---------- */

  var bar = document.createElement('div');
  bar.className = 'progress';
  bar.setAttribute('aria-hidden', 'true');
  document.body.appendChild(bar);

  /* ---------- headings: wrap each word so it can rise out of a mask ---------- */

  var splitWords = function (node, state, inherited) {
    Array.prototype.slice.call(node.childNodes).forEach(function (child) {
      if (child.nodeType === 3) {
        var frag = document.createDocumentFragment();
        child.textContent.split(/(\s+)/).forEach(function (part) {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
          var outer = document.createElement('span');
          var inner = document.createElement('span');
          outer.className = 'w';
          inner.className = 'w__i' + (inherited ? ' ' + inherited : '');
          inner.style.setProperty('--w', state.n++);
          inner.textContent = part;
          outer.appendChild(inner);
          frag.appendChild(outer);
        });
        child.parentNode.replaceChild(frag, child);
      } else if (child.nodeType === 1 && child.tagName !== 'BR') {
        splitWords(child, state, child.classList.contains('grad-text') ? 'grad-text' : inherited);
      }
    });
  };

  var headings = $$('h1, h2');
  headings.forEach(function (h) {
    // The split spans would otherwise be read word by word; one label keeps it whole.
    h.setAttribute('aria-label', h.textContent.replace(/\s+/g, ' ').trim());
    splitWords(h, { n: 0 }, '');
    h.classList.add('has-words');
  });

  /* ---------- count-up ---------- */

  var countUp = function (el) {
    var to = parseFloat(el.getAttribute('data-count'));
    var from = parseFloat(el.getAttribute('data-from') || '0');
    var suffix = el.getAttribute('data-suffix') || '';
    var start = null;
    var duration = 1600;

    var tick = function (t) {
      if (start === null) start = t;
      var p = Math.min((t - start) / duration, 1);
      var eased = 1 - Math.pow(1 - p, 4);
      el.textContent = Math.round(from + (to - from) * eased) + suffix;
      if (p < 1) requestAnimationFrame(tick);
    };

    el.textContent = from + suffix;
    requestAnimationFrame(tick);
  };

  /* ---------- scroll-linked: nav, progress bar, parallax, timeline rail ---------- */

  var nav = document.getElementById('nav');
  var parallax = $$('[data-parallax]');
  var timeline = document.querySelector('[data-timeline]');
  var featured = document.querySelector('[data-featured]');
  var featuredFrames = featured ? $$('.featured__frame') : [];
  var featuredCount = featured ? featured.querySelector('.featured__count') : null;
  var queued = false;

  var update = function () {
    queued = false;
    var y = window.scrollY;
    var vh = window.innerHeight;

    if (nav) nav.classList.toggle('is-scrolled', y > 8);

    var max = root.scrollHeight - vh;
    bar.style.transform = 'scaleX(' + (max > 0 ? Math.min(y / max, 1) : 0) + ')';

    if (reduceMotion) return;

    parallax.forEach(function (img) {
      var r = img.parentElement.getBoundingClientRect();
      if (r.bottom < 0 || r.top > vh) return;
      // -1 .. 1 as the frame travels from below the fold to above it
      var p = (r.top + r.height / 2 - vh / 2) / vh;
      img.style.translate = '0 ' + (-p * r.height * 0.05).toFixed(1) + 'px';
    });

    if (featured) {
      var f = featured.getBoundingClientRect();
      var span = f.height - vh;
      if (f.bottom > 0 && f.top < vh && span > 0) {
        // a short hold at each end so the first and last frames are readable
        var raw = Math.max(0, Math.min(1, -f.top / span));
        var t01 = Math.max(0, Math.min(1, (raw - 0.06) / 0.88));
        var pos = t01 * (featuredFrames.length - 1);
        featuredFrames.forEach(function (frame, i) {
          if (i === 0) return;
          var r = Math.max(0, Math.min(1, pos - (i - 1)));
          frame.style.setProperty('--r', r.toFixed(3));
        });
        if (featuredCount) {
          featuredCount.textContent = '0' + (Math.round(pos) + 1) + ' / 0' + featuredFrames.length;
        }
      }
    }

    if (timeline) {
      var t = timeline.getBoundingClientRect();
      var progress = (vh * 0.62 - t.top) / t.height;
      timeline.style.setProperty('--p', Math.max(0, Math.min(1, progress)).toFixed(3));
    }
  };

  var requestUpdate = function () {
    if (queued) return;
    queued = true;
    requestAnimationFrame(update);
  };

  update();
  window.addEventListener('scroll', requestUpdate, { passive: true });
  window.addEventListener('resize', requestUpdate);

  /* ---------- before / after slider ---------- */

  var ba = document.querySelector('[data-ba]');
  if (ba) {
    var baRange = ba.querySelector('.ba__range');
    var touched = false;
    var setPos = function (v) { ba.style.setProperty('--pos', v + '%'); };

    baRange.addEventListener('input', function () { touched = true; setPos(baRange.value); });
    baRange.addEventListener('pointerdown', function () { touched = true; });

    // Once, when it first scrolls into view, nudge the divider left and back so
    // it is obvious the card can be dragged. Skipped if the visitor got there first.
    if (!reduceMotion && 'IntersectionObserver' in window) {
      var hint = new IntersectionObserver(function (entries) {
        if (!entries[0].isIntersecting) return;
        hint.disconnect();
        var start = null;
        var sweep = function (now) {
          if (touched) return;
          if (start === null) start = now;
          var p = Math.min((now - start) / 1500, 1);
          setPos((50 - 28 * Math.sin(Math.PI * p) * (1 - p * 0.2)).toFixed(1));
          if (p < 1) requestAnimationFrame(sweep); else setPos(50);
        };
        setTimeout(function () { requestAnimationFrame(sweep); }, 700);
      }, { threshold: 0.7 });
      hint.observe(ba);
    }
  }

  /* ---------- cursor light on cards, magnetic buttons ---------- */

  if (finePointer && !reduceMotion) {
    $$('[data-spot]').forEach(function (el) {
      el.addEventListener('pointermove', function (e) {
        var r = el.getBoundingClientRect();
        el.style.setProperty('--mx', (e.clientX - r.left) + 'px');
        el.style.setProperty('--my', (e.clientY - r.top) + 'px');
      });
    });

    $$('.hero__actions .btn, .cta .btn').forEach(function (btn) {
      btn.addEventListener('pointermove', function (e) {
        var r = btn.getBoundingClientRect();
        var x = (e.clientX - r.left - r.width / 2) * 0.2;
        var y = (e.clientY - r.top - r.height / 2) * 0.35;
        btn.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
      });
      btn.addEventListener('pointerleave', function () { btn.style.transform = ''; });
    });
  }

  /* ---------- nav: mobile panel ---------- */

  var toggle = document.getElementById('navToggle');
  var panel = document.getElementById('navPanel');

  if (toggle && panel) {
    var setOpen = function (open) {
      toggle.setAttribute('aria-expanded', String(open));
      panel.classList.toggle('is-open', open);
    };

    toggle.addEventListener('click', function () {
      setOpen(toggle.getAttribute('aria-expanded') !== 'true');
    });

    // Close on navigation, on Escape, and when growing past the breakpoint.
    panel.addEventListener('click', function (e) {
      if (e.target.closest('a')) setOpen(false);
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
        setOpen(false);
        toggle.focus();
      }
    });

    window.matchMedia('(min-width: 768px)').addEventListener('change', function (m) {
      if (m.matches) setOpen(false);
    });
  }

  /* ---------- reveal on scroll ---------- */

  var counters = $$('[data-count]');

  // A .reveal--clip frame starts fully clipped, which IntersectionObserver reads
  // as "not visible" — it would never fire. Watch its parent and reveal the
  // frame from there.
  var revealables = $$('.reveal, .has-words, .job, .shot').map(function (el) {
    return el.classList.contains('reveal--clip') ? el.parentElement : el;
  });

  var reveal = function (el) {
    el.classList.add('is-in');
    Array.prototype.forEach.call(el.querySelectorAll(':scope > .reveal--clip'), function (c) {
      c.classList.add('is-in');
    });
    if (el.hasAttribute('data-count')) countUp(el);
  };

  if (reduceMotion || !('IntersectionObserver' in window)) {
    revealables.forEach(reveal);
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        reveal(entry.target);
        io.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.06 });

    revealables.concat(counters).forEach(function (el) { io.observe(el); });
  }

  /* ==================== contact form ====================================

     CONFIGURE HERE. Two delivery modes; pick one with CONTACT_MODE.

     'mailto'   — opens the visitor's own mail app with the fields already
                  filled in. No signup, no third party ever sees the message.
                  Costs: your address has to live in this file (see the note on
                  MAIL_USER), the visitor has to press send themselves, and if
                  they have no mail handler configured nothing happens and you
                  never find out they tried.

     'endpoint' — posts to a form service (FormSubmit / Web3Forms / Formspree)
                  set in the <form action> in contact.html. Your address stays
                  with the service, delivery is reliable and logged.

     Both modes show an inline result and neither leaves the page.
     ===================================================================== */

  var CONTACT_MODE = 'mailto';

  /* Address for 'mailto' mode, split into two halves. A plain scraper reading
     the source for `something@something` finds no match. Be clear-eyed about
     what that buys: it stops naive text crawlers only. A scraper that runs
     JavaScript reassembles this as easily as the browser does, so treat the
     address as semi-public once this ships. */
  var MAIL_USER = 'apw521';     // the part before the @
  var MAIL_HOST = 'gmail.com';  // the part after the @

  var LINKEDIN = 'https://www.linkedin.com/in/andreypw/';

  var form = document.querySelector('form[data-contact]');
  if (form) {
    var status = form.querySelector('[data-form-status]');
    var submit = form.querySelector('button[type="submit"]');
    var submitLabel = submit ? submit.innerHTML : '';
    var usingMailto = CONTACT_MODE === 'mailto';

    var linkedInLink =
      '<a class="link" href="' + LINKEDIN + '" target="_blank" rel="noopener">LinkedIn</a>';

    // Neither mode is usable while its placeholder is still in place.
    var configured = usingMailto
      ? MAIL_USER !== 'YOUR_ADDRESS' && MAIL_HOST !== 'YOUR_DOMAIN'
      : !/YOUR_FORM_ID|YOUR_ALIAS|^$/.test(form.getAttribute('action') || '');

    // The address is put together here, so it stays out of the page source.
    var fallback = form.querySelector('[data-mail-fallback]');
    if (fallback && usingMailto && configured) {
      var address = MAIL_USER + '@' + MAIL_HOST;
      var mail = fallback.querySelector('a');
      mail.href = 'mailto:' + address;
      mail.textContent = address;
      fallback.hidden = false;
    }

    var say = function (message, state) {
      status.hidden = false;
      status.innerHTML = message;
      status.classList.remove('is-ok', 'is-err');
      if (state) status.classList.add(state);
    };

    var busy = function (isBusy) {
      if (!submit) return;
      submit.disabled = isBusy;
      submit.innerHTML = isBusy ? 'Sending…' : submitLabel;
    };

    var field = function (name) {
      var el = form.elements[name];
      return el ? el.value.trim() : '';
    };

    /* Hand the message to the visitor's mail app. Windows and some browsers cap
       the length of a URL they will hand to a mail handler, and a silently
       truncated message is worse than a clear refusal — so check first. */
    var openMailApp = function () {
      var name = field('name');
      var subject = field('subject') || 'Portfolio enquiry from ' + name;
      var body =
        field('message') + '\r\n\r\n--\r\n' + name + '\r\n' + field('email');

      var url =
        'mailto:' + MAIL_USER + '@' + MAIL_HOST +
        '?subject=' + encodeURIComponent(subject) +
        '&body=' + encodeURIComponent(body);

      if (url.length > 1900) {
        say(
          'That message is a little too long to hand to an email app without ' +
            'being cut off. Please trim it, or send it to me on ' + linkedInLink + '.',
          'is-err'
        );
        return;
      }

      window.location.href = url;

      // mailto: can fail with no error at all, so never claim it was sent.
      say(
        'Your email app should be opening with this message ready — press send ' +
          'there and it\'s on its way. Nothing happened? Reach me on ' + linkedInLink + '.',
        'is-ok'
      );
    };

    var postToEndpoint = function () {
      busy(true);

      fetch(form.action, {
        method: 'POST',
        body: new FormData(form),
        headers: { Accept: 'application/json' }
      })
        .then(function (res) {
          if (!res.ok) throw new Error(res.status);
          form.reset();
          say('Thanks — your message is on its way. I\'ll get back to you soon.', 'is-ok');
        })
        .catch(function () {
          say(
            'Something went wrong sending that. Please try again, or reach me on ' +
              linkedInLink + '.',
            'is-err'
          );
        })
        .then(function () { busy(false); });
    };

    form.addEventListener('submit', function (e) {
      e.preventDefault();

      if (!configured) {
        say(
          'This form isn\'t connected yet. Please reach me on ' + linkedInLink +
            ' in the meantime.',
          'is-err'
        );
        return;
      }

      if (usingMailto) openMailApp();
      else postToEndpoint();
    });

    /* In mailto mode a native submit would POST to the placeholder action if JS
       failed to load, so remove it and let the fallback note carry the load. */
    if (usingMailto) form.removeAttribute('action');
  }

  /* ---------- lightbox (gallery page only) ---------- */

  var shots = Array.prototype.slice.call(document.querySelectorAll('.shot'));
  var lb = document.getElementById('lightbox');
  if (!shots.length || !lb) return;

  var lbImg = lb.querySelector('.lightbox__stage img');
  var lbCount = lb.querySelector('.lightbox__count');
  var btnPrev = lb.querySelector('[data-lb="prev"]');
  var btnNext = lb.querySelector('[data-lb="next"]');
  var btnClose = lb.querySelector('[data-lb="close"]');
  var index = 0;
  var lastFocused = null;

  var show = function (i) {
    index = (i + shots.length) % shots.length;
    var thumb = shots[index].querySelector('img');
    // data-full carries the 1800px variant; fall back to the thumb's own src.
    // Fade the new frame in once it has actually loaded, not before.
    lbImg.classList.remove('is-in');
    lbImg.onload = function () { lbImg.classList.add('is-in'); };
    lbImg.src = shots[index].getAttribute('data-full') || thumb.currentSrc || thumb.src;
    if (lbImg.complete) lbImg.classList.add('is-in');
    lbImg.alt = thumb.alt;
    lbCount.textContent = (index + 1) + ' / ' + shots.length;
  };

  var open = function (i) {
    lastFocused = document.activeElement;
    // the viewer irises open from the middle of the frame that was clicked
    var box = shots[i].getBoundingClientRect();
    lb.style.setProperty('--ox', Math.round(box.left + box.width / 2) + 'px');
    lb.style.setProperty('--oy', Math.round(box.top + box.height / 2) + 'px');
    show(i);
    lb.classList.add('is-open');
    lb.removeAttribute('aria-hidden');
    document.body.classList.add('lb-open');
    // The overlay is visibility:hidden until the class lands, and a hidden
    // subtree cannot take focus — wait one frame before reaching for it.
    requestAnimationFrame(function () { btnClose.focus(); });
  };

  var close = function () {
    lb.classList.remove('is-open');
    lb.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('lb-open');
    if (lastFocused) lastFocused.focus();
  };

  shots.forEach(function (shot, i) {
    shot.addEventListener('click', function () { open(i); });
  });

  btnPrev.addEventListener('click', function () { show(index - 1); });
  btnNext.addEventListener('click', function () { show(index + 1); });
  btnClose.addEventListener('click', close);

  // Click the backdrop (but not the image or the controls) to dismiss.
  lb.addEventListener('click', function (e) {
    if (e.target === lb || e.target.classList.contains('lightbox__stage')) close();
  });

  document.addEventListener('keydown', function (e) {
    if (!lb.classList.contains('is-open')) return;
    if (e.key === 'Escape') { close(); }
    else if (e.key === 'ArrowLeft') { show(index - 1); }
    else if (e.key === 'ArrowRight') { show(index + 1); }
    else if (e.key === 'Tab') {
      // Keep focus inside the overlay while it is open.
      var focusables = [btnClose, btnPrev, btnNext];
      var pos = focusables.indexOf(document.activeElement);
      e.preventDefault();
      var next = e.shiftKey ? pos - 1 : pos + 1;
      focusables[(next + focusables.length) % focusables.length].focus();
    }
  });
})();

/* Keyboard focus never waits for the scroll reveal. */
document.addEventListener('focusin', function (e) {
  var r = e.target.closest && e.target.closest('.reveal');
  if (r) r.classList.remove('reveal');
});
