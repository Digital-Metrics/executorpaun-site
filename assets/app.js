/* BEJ Păun — progressively enhanced static site and standalone preview.
   No analytics, cookies, localStorage, external APIs or form submissions. */
(() => {
  'use strict';
  const preview = window.PAUN_PREVIEW === true;
  const pages = window.PAUN_PAGES || {};
  const main = document.getElementById('main');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let currentPage = document.body.dataset.page || '';
  let lawFilter = 'all';
  let messageText = '';
  let toastTimer;
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const normalize = text => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const routeParts = value => {
    const [path, ...rest] = (value || '').replace(/^\/+|\/+$/g, '').split('#');
    return { path: path.replace(/\/+$/g, ''), anchor: rest.join('#') };
  };

  function toast(text) {
    const box = $('#toast');
    if (!box) return;
    box.textContent = text;
    box.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => box.classList.remove('show'), 3600);
  }

  async function copyText(text, success = 'Textul a fost copiat.') {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        const area = document.createElement('textarea');
        area.value = text;
        area.style.cssText = 'position:fixed;left:-10000px;top:0';
        area.setAttribute('aria-label', 'Text de copiat');
        document.body.appendChild(area);
        area.select();
        const ok = document.execCommand('copy');
        area.remove();
        if (!ok) throw new Error('Clipboard unavailable');
      }
      toast(success);
    } catch (_) {
      toast('Copierea nu a reușit. Selectați și copiați textul manual.');
    }
  }

  function closeMenu(returnFocus = false) {
    const toggle = $('.menu-toggle');
    const nav = $('#mobile-nav');
    if (!toggle || !nav) return;
    nav.hidden = true;
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-label', 'Deschide meniul');
    document.body.classList.remove('menu-open');
    if (returnFocus) toggle.focus();
  }

  function setActiveNavigation() {
    $$('.nav-link, .nav-sub-link').forEach(a => {
      const path = (a.dataset.route || '').split('#')[0];
      const active = path === currentPage || (path === 'servicii' && !a.classList.contains('nav-sub-link') && currentPage.startsWith('servicii/'));
      if (active) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
  }

  function updatePreviewLinks(root = document) {
    if (!preview) return;
    $$('a[data-route]', root).forEach(a => {
      const value = a.getAttribute('data-route') || '';
      a.setAttribute('href', '#/' + value);
    });
  }

  function scrollToContent(anchor, smooth = false) {
    requestAnimationFrame(() => {
      if (anchor && document.getElementById(anchor)) {
        document.getElementById(anchor).scrollIntoView({behavior: smooth && !reducedMotion ? 'smooth' : 'instant', block: 'start'});
      } else {
        window.scrollTo({top: 0, behavior: 'instant'});
      }
    });
  }

  function renderRoute(initial = false) {
    const hash = window.location.hash;
    if (!hash.startsWith('#/')) return;
    let value;
    try { value = decodeURIComponent(hash.slice(2)); }
    catch (_) { value = ''; }
    const { path, anchor } = routeParts(value);
    const same = path === currentPage && !initial;
    currentPage = path;
    document.body.dataset.page = path;
    if (!same) {
      const page = pages[path];
      if (page) {
        main.innerHTML = page.body;
        document.title = page.title;
        $('meta[name="description"]').setAttribute('content', page.description);
      } else {
        main.innerHTML = '<section class="page-404"><h1>404</h1><h2>Pagina nu a fost găsită.</h2><p>Reveniți la pagina de început pentru a continua.</p><a class="button button-dark" data-route="" href="#/">Înapoi la început</a></section>';
        document.title = 'Pagina nu a fost găsită | BEJ Păun';
      }
      lawFilter = 'all';
      messageText = '';
      updatePreviewLinks(main);
      main.classList.remove('route-enter');
      void main.offsetWidth;
      main.classList.add('route-enter');
      if (!initial) {
        const h1 = $('h1', main);
        if (h1) { h1.tabIndex = -1; h1.focus({preventScroll:true}); }
      }
    }
    setActiveNavigation();
    closeMenu();
    scrollToContent(anchor, same);
  }

  function filterLaws() {
    const term = normalize($('#law-search')?.value || '');
    const rows = $$('.law-row');
    let count = 0;
    rows.forEach(row => {
      const matchesCategory = lawFilter === 'all' || row.dataset.category === lawFilter;
      const matchesTerm = !term || normalize(row.dataset.search || '').includes(term);
      row.hidden = !(matchesCategory && matchesTerm);
      if (!row.hidden) count++;
    });
    const result = $('#law-count');
    if (result) result.textContent = count + (count === 1 ? ' act normativ' : ' acte normative');
    if ($('#law-empty')) $('#law-empty').hidden = count !== 0;
  }

  function updateChecklist() {
    const fields = $$('.checklist input[type="checkbox"]');
    const count = fields.filter(input => input.checked).length;
    const box = $('#checklist-count');
    if (box) box.textContent = `${count} din ${fields.length} documente verificate`;
  }

  function downloadChecklist() {
    if (window.PAUN_CHECKLIST) {
      const blob = new Blob(['\uFEFF' + window.PAUN_CHECKLIST], {type:'text/plain;charset=utf-8'});
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = 'lista-documente-bej-paun.txt';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
    } else {
      const a = document.createElement('a');
      const base = document.body.dataset.assetBase || 'assets/';
      a.href = base + 'lista-documente.txt';
      a.download = 'lista-documente-bej-paun.txt';
      document.body.appendChild(a); a.click(); a.remove();
    }
  }

  function validateForm(form) {
    let firstInvalid = null;
    const setError = (id, message) => {
      const field = $('#' + id, form);
      const target = field.closest('.field')?.querySelector('.field-error');
      field.setAttribute('aria-invalid', message ? 'true' : 'false');
      if (target) {
        target.textContent = message;
        target.id = id + '-error';
        if (message) field.setAttribute('aria-describedby', target.id);
        else field.removeAttribute('aria-describedby');
      }
      if (message && !firstInvalid) firstInvalid = field;
    };
    setError('name', $('#name', form).value.trim().length < 2 ? 'Introduceți numele (minimum 2 caractere).' : '');
    const email = $('#email', form);
    setError('email', !email.value.trim() || !email.validity.valid ? 'Introduceți o adresă de e-mail validă.' : '');
    const message = $('#message', form);
    setError('message', message.value.trim().length < 15 ? 'Descrieți solicitarea în cel puțin 15 caractere.' : '');
    const privacy = $('#privacy', form);
    privacy.setAttribute('aria-invalid', privacy.checked ? 'false' : 'true');
    if (!privacy.checked && !firstInvalid) firstInvalid = privacy;
    const error = $('#form-error');
    if (!privacy.checked) error.textContent = 'Citiți informarea și bifați confirmarea de mai sus.';
    else if (firstInvalid) error.textContent = 'Verificați câmpurile marcate înainte de a continua.';
    else error.textContent = '';
    if (firstInvalid) { firstInvalid.focus(); return false; }
    return true;
  }

  document.addEventListener('click', event => {
    const target = event.target instanceof Element ? event.target : event.target.parentElement;
    if (!target) return;
    const caret = target.closest('.nav-caret');
    if (caret) {
      const item = caret.closest('.nav-item');
      const open = item.classList.toggle('open');
      caret.setAttribute('aria-expanded', open ? 'true' : 'false');
      return;
    }
    $$('.nav-item.open').forEach(item => { if (!item.contains(target)) { item.classList.remove('open'); $('.nav-caret', item).setAttribute('aria-expanded', 'false'); } });
    const toggle = target.closest('.menu-toggle');
    if (toggle) {
      const expanded = toggle.getAttribute('aria-expanded') === 'true';
      if (expanded) closeMenu();
      else {
        $('#mobile-nav').hidden = false;
        toggle.setAttribute('aria-expanded', 'true');
        toggle.setAttribute('aria-label', 'Închide meniul');
        document.body.classList.add('menu-open');
      }
      return;
    }
    if (document.body.classList.contains('menu-open') && !target.closest('.site-header')) closeMenu();
    const a = target.closest('a');
    if (a && !event.ctrlKey && !event.metaKey && !event.shiftKey && event.button === 0) {
      if (a.hasAttribute('data-route')) {
        closeMenu();
        if (preview) {
          event.preventDefault();
          const hash = '#/' + (a.getAttribute('data-route') || '');
          if (window.location.hash === hash) renderRoute();
          else window.location.hash = hash;
        }
        return;
      }
      const href = a.getAttribute('href') || '';
      if (href === '#top') { event.preventDefault(); window.scrollTo({top:0, behavior: reducedMotion ? 'instant' : 'smooth'}); return; }
      if (preview && href.startsWith('#') && !href.startsWith('#/')) {
        event.preventDefault();
        const anchor = href.slice(1);
        if (anchor === 'main') { main.tabIndex = -1; main.focus({preventScroll:true}); }
        const hash = '#/' + currentPage + '#' + anchor;
        if (window.location.hash === hash) scrollToContent(anchor, true);
        else window.location.hash = hash;
        return;
      }
    }
    const copy = target.closest('[data-copy]');
    if (copy) { copyText(copy.dataset.copy, copy.dataset.copy.startsWith('RO26') ? 'IBAN-ul a fost copiat.' : 'Adresa de e-mail a fost copiată.'); return; }
    if (target.closest('[data-print]')) { window.print(); return; }
    if (target.closest('[data-download-checklist]')) { downloadChecklist(); return; }
    if (target.closest('[data-reset-checklist]')) {
      $$('.checklist input[type="checkbox"]').forEach(input => {input.checked = false;}); updateChecklist(); return;
    }
    const filter = target.closest('[data-filter]');
    if (filter) {
      lawFilter = filter.dataset.filter;
      $$('.filter').forEach(b => { const on = b === filter; b.classList.toggle('active', on); b.setAttribute('aria-pressed', String(on)); });
      filterLaws(); return;
    }
    if (target.closest('[data-reset-search]')) {
      lawFilter = 'all';
      if ($('#law-search')) $('#law-search').value = '';
      $$('.filter').forEach(b => {const on = b.dataset.filter === 'all';b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));});
      filterLaws(); return;
    }
    if (target.closest('#copy-message')) { copyText(messageText, 'Mesajul a fost copiat.'); return; }
    if (target.closest('#edit-message')) {
      $('#email-result').hidden = true; $('#contact-form').hidden = false; $('#name').focus();
    }
  });
  document.addEventListener('input', event => { if (event.target.id === 'law-search') filterLaws(); });
  document.addEventListener('change', event => { if (event.target.matches('.checklist input')) updateChecklist(); });
  document.addEventListener('keydown', event => { if (event.key === 'Escape') { closeMenu(true); $$('.nav-item.open').forEach(item => { item.classList.remove('open'); $('.nav-caret', item).setAttribute('aria-expanded', 'false'); }); } });
  window.addEventListener('resize', () => { if (window.innerWidth > 1000) closeMenu(); });
  document.addEventListener('submit', event => {
    if (event.target.id !== 'contact-form') return;
    event.preventDefault();
    const form = event.target;
    if (!validateForm(form)) return;
    const data = new FormData(form);
    const get = key => String(data.get(key) || '').trim();
    const subject = get('topic') + (get('case') ? ' — dosar ' + get('case') : '');
    const body = 'Bună ziua,\n\n' + get('message') + '\n\nNume: ' + get('name') + '\nE-mail: ' + get('email') + (get('phone') ? '\nTelefon: ' + get('phone') : '') + (get('case') ? '\nDosar: ' + get('case') : '') + '\n\nVă mulțumesc.';
    messageText = 'Către: office@executorpaun.ro\nSubiect: ' + subject + '\n\n' + body;
    $('#open-email').setAttribute('href', 'mailto:office@executorpaun.ro?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body));
    form.hidden = true;
    const result = $('#email-result');
    result.hidden = false;
    result.tabIndex = -1;
    result.focus({preventScroll:true});
    result.scrollIntoView({behavior:reducedMotion ? 'instant' : 'smooth', block:'center'});
  });

  updatePreviewLinks();
  setActiveNavigation();
  if (preview) {
    window.addEventListener('hashchange', () => renderRoute());
    if (window.location.hash.startsWith('#/')) renderRoute(true);
    else {
      history.replaceState(null, '', '#/');
      currentPage = '';
      setActiveNavigation();
    }
  }
})();
