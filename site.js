'use strict';
(() => {
  const $ = (selector, root = document) => root.querySelector(selector);
  const all = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const motion = () => matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';
  const menu = $('#menu');
  const menuButton = $('.menu-button');
  const setMenu = open => {
    menuButton.setAttribute('aria-expanded', String(open));
    menu.classList.toggle('open', open);
  };
  menuButton.hidden = false;
  menuButton.addEventListener('click', () => setMenu(!menu.classList.contains('open')));
  document.addEventListener('click', ev => {
    if (!menuButton.contains(ev.target)) setMenu(false);
  });
  document.addEventListener('keydown', ev => {
    if (ev.key === 'Escape' && menu.classList.contains('open')) {
      setMenu(false);
      menuButton.focus();
    }
  });
  const cat = $('.ginger');
  cat.hidden = false;
  let call, replies = 0;
  cat.addEventListener('click', () => {
    const words = ['Мр-р-р!', 'Я в кадре?', 'А рыба где?', 'Чат, привет!'];
    $('span', cat).textContent = words[replies++ % words.length];
    cat.classList.add('call');
    clearTimeout(call);
    call = setTimeout(() => cat.classList.remove('call'), 2300);
  });

  // One strip of genuine frames serves both the gallery and the daily timeline.
  const strip = $('.strip');
  const pictures = all('.shot', strip);
  const arrows = all('[data-direction]');
  const progress = $('.progress span');
  function track() {
    const max = strip.scrollWidth - strip.clientWidth;
    const pos = Math.min(max, Math.max(0, strip.scrollLeft));
    arrows[0].disabled = pos < 1;
    arrows[1].disabled = max - pos < 1;
    $('.gallery-controls').hidden = max < 1;
    progress.style.width = (100 * strip.clientWidth / strip.scrollWidth) + '%';
    progress.style.transform = 'translateX(' + (100 * pos / strip.clientWidth) + '%)';
  }
  strip.addEventListener('scroll', track, { passive: true });
  window.addEventListener('resize', track, { passive: true });
  track();
  for (const button of arrows) {
    button.addEventListener('click', () => {
      const delta = pictures[1].offsetLeft - pictures[0].offsetLeft;
      const count = Math.max(1, Math.floor((strip.clientWidth + 3) / delta));
      strip.scrollBy({ left: delta * count * Number(button.dataset.direction), behavior: motion() });
    });
  }
  const story = $('.story-image');
  const times = all('[data-image]');
  times.forEach(detail => detail.addEventListener('toggle', () => {
    if (!detail.open) return;
    const frame = pictures.find(pic => pic.getAttribute('href') === detail.dataset.image + '.webp');
    if (!frame) return;
    for (const other of times) if (detail !== other) other.open = false;
    story.href = frame.href;
    const img = $('img', story);
    img.alt = $('img', frame).alt;
    img.src = frame.href;
    story.setAttribute('aria-label', 'Открыть крупно — ' + frame.dataset.title);
  }));

  const media = $('#media');
  const photo = $('#photo');
  const still = $('#still');
  const film = $('#film');
  const video = $('video', film);
  let frameNumber = 0;
  const frameAt = index => {
    frameNumber = (index + pictures.length) % pictures.length;
    const picture = pictures[frameNumber];
    photo.alt = $('img', picture).alt;
    photo.src = picture.href;
    $('#caption').textContent = picture.dataset.title + '  ·  ' + (frameNumber + 1) + ' / ' + pictures.length;
  };
  if (typeof media.showModal === 'function') {
    all('.zoom, .watch').forEach(item => item.addEventListener('click', ev => {
      if (ev.ctrlKey || ev.metaKey || ev.altKey || ev.shiftKey) return;
      ev.preventDefault();
      const movie = item.classList.contains('watch');
      film.hidden = !movie;
      still.hidden = movie;
      if (!movie) frameAt(pictures.findIndex(pic => pic.href === item.href));
      media.setAttribute('aria-label', movie ? 'Трейлер демоверсии' : 'Скриншоты из игры');
      media.showModal();
      if (movie) {
        video.volume = 0.55;
        video.src = item.href;
        video.play().catch(() => { /* Keep native playback controls available. */ });
      }
    }));
    all('[data-step]', media).forEach(btn => btn.addEventListener('click', () => frameAt(frameNumber + Number(btn.dataset.step))));
    media.addEventListener('keydown', ev => {
      if (still.hidden || !['ArrowRight','ArrowLeft'].includes(ev.key)) return;
      ev.preventDefault();
      frameAt(frameNumber + (ev.key === 'ArrowRight' ? 1 : -1));
    });
    let start;
    photo.addEventListener('touchstart', ev => { start = ev.touches.length === 1 ? ev.touches[0] : null; }, { passive: true });
    photo.addEventListener('touchend', ev => {
      if (!start) return;
      const dx = ev.changedTouches[0].clientX - start.clientX;
      const dy = ev.changedTouches[0].clientY - start.clientY;
      if (Math.abs(dx) > Math.max(48, Math.abs(dy) * 1.5)) frameAt(frameNumber + (dx > 0 ? -1 : 1));
      start = null;
    }, { passive: true });
    $('.close', media).addEventListener('click', () => media.close());
    media.addEventListener('click', ev => { if (ev.target === media) media.close(); });
    media.addEventListener('close', () => {
      if (!video.hasAttribute('src')) return;
      video.pause();
      video.removeAttribute('src');
      video.load();
    });
  }

  const share = $('.share');
  const canonical = $('link[rel=canonical]');
  if (canonical) {
    share.hidden = false;
    share.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(canonical.href);
        $('span', share).textContent = 'Ссылка скопирована';
      } catch {
        window.prompt('Скопируйте адрес сайта для ПК', canonical.href);
      }
    });
  }
  // Count the game ZIP across public releases. The download link always works independently.
  const online = ['http:', 'https:'].includes(location.protocol);
  const stats = $('.downloads[data-releases]');
  const download = $('a.download');
  if (online && stats && download) {
    const archive = decodeURIComponent(new URL(download.href).pathname.split('/').pop());
    const key = 'demo-count:' + stats.dataset.releases + '/' + archive;
    const label = $('#download-count');
    const source = stats.title;
    const pollEvery = 120000;
    let lastTotal;
    // Reserve the row while GitHub responds so neither action button moves under the pointer.
    stats.setAttribute('aria-busy', 'true');
    stats.hidden = false;
    const show = (total, stale = false) => {
      lastTotal = total;
      const form = new Intl.PluralRules('ru').select(total);
      const word = {one:'скачивание', few:'скачивания', many:'скачиваний'}[form];
      const text = total.toLocaleString('ru-RU') + (stale ? '+' : '') + ' ' + word;
      // Avoid announcing the same number again to screen readers on every poll.
      if (label.textContent !== text) label.textContent = text;
      const checkedAt = new Date().toLocaleTimeString('ru-RU', {hour:'2-digit', minute:'2-digit'});
      stats.title = stale ? 'Последние доступные данные. ' + source
        : source + '. Проверено в ' + checkedAt + '. Автообновление раз в 2 минуты.';
      stats.hidden = false;
      stats.removeAttribute('aria-busy');
    };
    let active = false;
    let nextAllowed = 0;
    async function refreshDownloads() {
      if (active || document.hidden || Date.now() < nextAllowed) return;
      active = true;
      nextAllowed = Date.now() + 60000;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 9000);
      try {
        const totals = new Map();
        const url = new URL(stats.dataset.releases);
        url.searchParams.set('per_page', '100');
        for (let page = 1; ; page++) {
          if (page > 1) url.searchParams.set('page', String(page));
          const response = await fetch(url, {
            signal:controller.signal, credentials:'omit', cache:'no-store', referrerPolicy:'no-referrer', redirect:'error'
          });
          if (response.status === 403 || response.status === 429) {
            const retry = Number(response.headers.get('Retry-After')) || 0;
            const reset = response.headers.get('X-RateLimit-Remaining') === '0'
              ? Number(response.headers.get('X-RateLimit-Reset')) || 0 : 0;
            nextAllowed = Math.max(Date.now() + Math.max(pollEvery, retry * 1000), reset * 1000);
          }
          if (!response.ok) throw new Error('Release statistics unavailable');
          const releases = await response.json();
          for (const release of releases) {
            if (release.draft) continue;
            for (const asset of release.assets) {
              if (asset.name !== archive || asset.state !== 'uploaded') continue;
              if (!Number.isSafeInteger(asset.id) || !Number.isSafeInteger(asset.download_count) || asset.download_count < 0) throw new Error('Invalid count');
              totals.set(asset.id, asset.download_count);
            }
          }
          if (releases.length < 100) break;
        }
        if (!totals.size) throw new Error('Missing demo archive');
        const total = [...totals.values()].reduce((sum, n) => sum + n, 0);
        show(total);
        try { localStorage.setItem(key, String(total)); } catch { /* Storage is optional. */ }
      } catch {
        // A missing response is not a zero. Keep a verified lower bound if one is available.
        if (lastTotal === undefined) {
          try {
            const saved = localStorage.getItem(key);
            if (saved !== null && /^\d+$/.test(saved) && Number.isSafeInteger(Number(saved))) lastTotal = Number(saved);
          } catch { /* Storage is optional. */ }
        }
        if (lastTotal !== undefined) show(lastTotal, true);
        else stats.hidden = true;
      } finally {
        clearTimeout(timeout);
        active = false;
      }
    }
    // Only poll while visible. Returning from the back/forward cache must not add another timer.
    let polling;
    function syncDownloads() {
      clearInterval(polling);
      if (document.hidden) return;
      refreshDownloads();
      polling = setInterval(refreshDownloads, pollEvery);
    }
    syncDownloads();
    document.addEventListener('visibilitychange', syncDownloads);
    window.addEventListener('pageshow', event => { if (event.persisted) syncDownloads(); });
    window.addEventListener('online', refreshDownloads);
    // Recheck with GitHub after a download, never increment locally on click.
    let recheck;
    download.addEventListener('click', () => {
      clearTimeout(recheck);
      recheck = setTimeout(refreshDownloads, 65000);
    });
  }
  // Anonymous guestbook. Only plain text is rendered and no site credentials are sent.
  const form = $('#review-form');
  const message = $('#message');
  const nickname = $('#nickname');
  const status = $('#status');
  const send = $('.send', form);
  const copy = $('#copy-review');
  const feed = $('#feed');
  const feedStatus = $('#feed-status');
  const moreButton = $('#more-feed');
  const reload = $('#refresh-feed');
  const types = {
    review: ['Отзыв', 'Впечатления от игры', 'На что вы потратили первый день в игре?'],
    bug: ['Ошибка', 'Что пошло не так?', 'Что вы делали, чего ожидали и что произошло? Укажите версию Windows и видеокарту, если знаете.'],
    idea: ['Идея', 'Что хочется добавить?', 'Что изменило бы ваш день в Соснах?']
  };
  const errors = {
    invalid: 'Напишите от 2 до 500 знаков. Добавьте хотя бы одну букву или цифру, используйте не больше 14 строк.',
    nickname: 'Выберите другой ник или оставьте поле пустым. Подойдут буквы, цифры, пробелы, точка, дефис и подчёркивание.',
    abuse: 'Пожалуйста, уберите мат и оскорбления из текста или ника. Критика игры приветствуется.',
    private: 'Уберите ссылки и контакты из текста и ника. Комментарии открыты для всех.',
    spam: 'Уберите рекламу, разметку и длинные повторы.',
    rate: 'Слишком частая отправка. Подождите хотя бы 30 секунд. За час можно оставить до шести комментариев.',
    duplicate: 'Такой комментарий уже отправлен за последние сутки. Повторно отправлять его не нужно.',
    origin: 'Откройте сайт игры и попробуйте ещё раз.',
    later: 'Подтверждение не получено. Проверьте ленту или попробуйте ещё раз. Текст остался в форме.'
  };
  const setNote = (el, text, kind = '') => {
    el.dataset.kind = kind;
    el.textContent = text;
  };
  const kind = () => form.elements.namedItem('type').value;
  const syncForm = () => {
    const [, label, hint] = types[kind()] || types.review;
    $('#message-label').textContent = label;
    message.placeholder = hint;
    message.setCustomValidity('');
    $('#counter').textContent = message.value.length + ' / ' + message.maxLength;
    setNote(status, '');
  };
  let localKey;
  function visitor() {
    if (localKey) return localKey;
    // The random key stays in this tab, solely to throttle repeated submissions.
    const key = 'sosny-guest-v1';
    try { localKey = sessionStorage.getItem(key); } catch { /* Optional storage */ }
    if (!/^[a-f0-9]{32}$/.test(localKey || '')) {
      const bytes = crypto.getRandomValues(new Uint8Array(16));
      localKey = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
      try { sessionStorage.setItem(key, localKey); } catch { /* Use the in-memory key */ }
    }
    return localKey;
  }
  async function request(cursor, data) {
    const url = new URL(form.dataset.api);
    if (cursor) url.searchParams.set('before', String(cursor));
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch(url, {
        credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer',
        signal: controller.signal, redirect: 'error',
        ...(data ? {method: 'POST', headers: {'Content-Type': 'text/plain;charset=utf-8'}, body: JSON.stringify(data)} : {})
      });
      const value = await response.json();
      if (!response.ok) throw new Error(value.error || 'later');
      return value;
    } finally { clearTimeout(timeout); }
  }
  const dates = new Intl.DateTimeFormat('ru-RU', {day:'numeric', month:'short', year:'numeric'});
  function renderComment(row) {
    const item = document.createElement('li');
    const meta = document.createElement('div');
    meta.className = 'comment-meta';
    const name = document.createElement('bdi');
    name.textContent = row.name || 'Аноним';
    const label = document.createElement('span');
    const category = Object.hasOwn(types, row.kind) ? row.kind : 'review';
    label.className = category;
    label.textContent = types[category][0];
    const date = document.createElement('time');
    const when = new Date(row.created);
    date.dateTime = when.toISOString();
    date.textContent = dates.format(when);
    meta.append(name, label, date);
    const text = document.createElement('p');
    text.dir = 'auto';
    text.textContent = row.message;
    item.append(meta, text);
    return item;
  }
  let cursor = null, sequence = 0;
  async function fetchFeed(more = false) {
    if (!online) return;
    const ticket = ++sequence;
    const page = more ? cursor : null;
    moreButton.disabled = reload.disabled = true;
    feed.setAttribute('aria-busy', 'true');
    setNote(feedStatus, feed.childElementCount ? '' : 'Загружаем комментарии…');
    try {
      const result = await request(page);
      if (ticket !== sequence) return;
      if (!Array.isArray(result.items)) throw new Error();
      const nodes = result.items.map(renderComment);
      if (page) feed.append(...nodes);
      else feed.replaceChildren(...nodes);
      cursor = Number.isSafeInteger(result.more) ? result.more : null;
      moreButton.hidden = cursor === null;
      setNote(feedStatus, feed.childElementCount ? '' : 'Здесь пока тихо. Каким был ваш первый день в Соснах?');
      if (page && nodes.length) {
        nodes[0].tabIndex = -1;
        nodes[0].focus({preventScroll: true});
        nodes[0].scrollIntoView({behavior: motion(), block: 'nearest'});
      }
    } catch {
      if (ticket === sequence) setNote(feedStatus, 'Не удалось загрузить комментарии. Нажмите «Обновить», чтобы попробовать снова.', 'error');
    } finally {
      if (ticket === sequence) {
        feed.removeAttribute('aria-busy');
        moreButton.disabled = reload.disabled = false;
      }
    }
  }
  form.addEventListener('input', syncForm);
  window.addEventListener('pageshow', event => { if (event.persisted) { syncForm(); fetchFeed(); } });
  $('[data-bug]').addEventListener('click', () => {
    if (send.disabled) return;
    $('input[value="bug"]', form).checked = true;
    syncForm();
    message.focus({preventScroll:true});
  });
  copy.addEventListener('click', async () => {
    if (!message.value.trim()) { message.focus(); return; }
    try {
      await navigator.clipboard.writeText(message.value);
      setNote(status, 'Текст скопирован.');
    } catch {
      message.focus();
      message.select();
      setNote(status, 'Текст выделен. Выберите «Копировать» или нажмите Ctrl+C.');
    }
  });
  form.addEventListener('submit', async ev => {
    ev.preventDefault();
    if (!online || send.disabled) return;
    const text = message.value.trim();
    if (text.length < 2 || !/[\p{L}\p{N}]/u.test(text)) {
      message.setCustomValidity('Напишите пару слов об игре.');
      message.reportValidity();
      return;
    }
    const category = kind();
    const fields = [send, copy, message, nickname, $('.type-picker', form)];
    fields.forEach(x => x.disabled = true);
    $('span', send).textContent = 'Отправляем…';
    setNote(status, '');
    try {
      const result = await request(null, {kind: category, name: nickname.value.trim(), message:text,
        website:$('#website').value, visitor:visitor()});
      if (result.ok !== true || !['review', 'public'].includes(result.state)) throw new Error('later');
      message.value = '';
      syncForm();
      if (result.state === 'public') {
        setNote(status, 'Спасибо! Комментарий опубликован. ');
        const link = document.createElement('a');
        link.href = '#comments';
        link.textContent = 'Перейти к комментариям';
        status.append(link);
        fetchFeed();
      } else {
        setNote(status, 'Спасибо! Сообщение отправлено автору на проверку. Оно появится в ленте после одобрения.');
      }
    } catch (err) {
      setNote(status, Object.hasOwn(errors, err.message) ? errors[err.message] : errors.later, 'error');
    } finally {
      fields.forEach(x => x.disabled = false);
      $('span', send).textContent = 'Оставить комментарий';
    }
  });
  syncForm();
  form.hidden = false;
  if (online) {
    reload.hidden = false;
    reload.addEventListener('click', () => fetchFeed());
    moreButton.addEventListener('click', () => fetchFeed(true));
    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(records => {
        if (records.some(item => item.isIntersecting)) {
          observer.disconnect();
          fetchFeed();
        }
      }, {rootMargin:'700px'});
      observer.observe($('#review'));
    } else fetchFeed();
  } else {
    send.hidden = true;
    const site = canonical ? canonical.href : 'https://romanmoiss-hue.github.io/pc-life-sosny/';
    const open = document.createElement('a');
    open.href = site + '#review';
    open.className = 'button send';
    open.textContent = 'Написать на сайте игры';
    $('.submit-row', form).prepend(open);
    setNote(feedStatus, 'Откройте сайт игры, чтобы прочитать комментарии и оставить свой.');
  }
})();
