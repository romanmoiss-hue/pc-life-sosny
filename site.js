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
  // Visitors always review and confirm the draft on GitHub themselves.
  const form = $('#review-form');
  const message = $('#message');
  const status = $('#status');
  const types = {
    review: ['Отзыв', 'Впечатления от игры', 'На что вы потратили первый день в игре?'],
    bug: ['Ошибка', 'Что пошло не так?', 'Что вы делали, чего ожидали и что произошло? Укажите версию Windows и видеокарту, если знаете.'],
    idea: ['Идея', 'Что хочется добавить?', 'Что изменило бы ваш день в Соснах?']
  };
  const chosen = () => types[form.elements.namedItem('type').value] || types.review;
  const syncForm = () => {
    const [, label, hint] = chosen();
    $('#message-label').textContent = label;
    message.placeholder = hint;
    message.setCustomValidity('');
    $('#counter').textContent = message.value.length + ' / ' + message.maxLength;
    status.textContent = '';
  };
  form.hidden = false;
  form.addEventListener('input', syncForm);
  window.addEventListener('pageshow', syncForm);
  syncForm();
  $('[data-bug]').addEventListener('click', () => {
    $('input[value="bug"]', form).checked = true;
    syncForm();
    message.focus({ preventScroll: true });
  });
  $('#copy-review').addEventListener('click', async () => {
    if (!message.value.trim()) { message.focus(); return; }
    try {
      await navigator.clipboard.writeText(message.value);
      status.textContent = 'Текст скопирован.';
    } catch {
      message.focus();
      message.select();
      status.textContent = 'Текст выделен. Выберите «Копировать» или нажмите Ctrl+C.';
    }
  });
  form.addEventListener('submit', ev => {
    ev.preventDefault();
    const text = message.value.trim();
    if (!text) {
      message.setCustomValidity('Напишите пару слов об игре.');
      message.reportValidity();
      return;
    }
    const page = new URL(form.action);
    if (page.origin !== 'https://github.com') {
      status.textContent = 'Предпросмотр. Отправка появится после публикации сайта. Текст можно скопировать.';
      return;
    }
    const firstLine = text.split(/\r?\n/)[0].replace(/\s+/g,' ');
    const chars = Array.from(firstLine);
    const heading = chars.slice(0, 60).join('') + (chars.length > 60 ? '…' : '');
    page.searchParams.set('title', chosen()[0] + ' · ' + heading);
    page.searchParams.set('body', 'PC Life — Сосны · Демо 0.68.0\n\n' + text);
    const link = document.createElement('a');
    link.href = page.href;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = 'Открыть черновик на GitHub';
    status.replaceChildren(link, document.createTextNode('. Подтвердите публикацию там. Если после входа поле пустое, вернитесь сюда и скопируйте текст.'));
    link.click();
  });
})();
