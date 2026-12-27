const get = selector => document.querySelector(selector);
const root = document.documentElement;
const menu = get('#menu');
const nav = get('#navigation');
const compare = get('.compare');
const range = get('.slider input');
const dialog = get('#lightbox');
const prefersDark = matchMedia('(prefers-color-scheme: dark)');
const isEnglish = () => root.lang === 'en';

function readPreference(name) {
  try { return localStorage.getItem(`map-aesthetic:${name}`); } catch { return null; }
}
function remember(name, value) {
  try { localStorage.setItem(`map-aesthetic:${name}`, value); } catch { /* Session only. */ }
}
function icon(button, name) {
  button.querySelector('use').setAttribute('href', `assets/icons.svg#${name}`);
}

function applyTheme(theme) {
  root.dataset.theme = theme || (prefersDark.matches ? 'dark' : 'light');
  const dark = root.dataset.theme === 'dark';
  get('#theme').setAttribute('aria-pressed', String(dark));
  get('meta[name="theme-color"]').content = dark ? '#0e1d1c' : '#f8faf7';
  icon(get('#theme'), dark ? 'sun' : 'moon');
}
applyTheme(readPreference('theme'));
prefersDark.addEventListener('change', () => applyTheme(readPreference('theme')));
get('#theme').onclick = () => {
  applyTheme(root.dataset.theme === 'dark' ? 'light' : 'dark');
  remember('theme', root.dataset.theme);
};

function setMenu(open) {
  nav.classList.toggle('open', open);
  menu.setAttribute('aria-expanded', String(open));
  icon(menu, open ? 'x' : 'list');
}
menu.onclick = () => setMenu(!nav.classList.contains('open'));
document.addEventListener('click', event => {
  if (!menu.contains(event.target)) setMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && nav.classList.contains('open')) {
    setMenu(false);
    menu.focus();
  }
});
nav.addEventListener('focusout', event => {
  if (!nav.contains(event.relatedTarget) && event.relatedTarget !== menu) setMenu(false);
});
const sections = [...nav.querySelectorAll('a')];
const sectionObserver = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    sections.forEach(link => link.removeAttribute('aria-current'));
    nav.querySelector(`[href="#${entry.target.id}"]`).setAttribute('aria-current', 'location');
  }
}, {rootMargin: '-16% 0px -42% 0px'});
sections.forEach(link => sectionObserver.observe(get(link.hash)));

function updateMap() {
  const fraction = Number(range.value);
  compare.style.setProperty('--cut', `${fraction}%`);
  const width = range.clientWidth;
  const position = width * fraction / 100;
  const limit = width < 500 ? 75 : 98;
  compare.dataset.edge = position < limit ? 'start' : width - position < limit ? 'end' : '';
  range.setAttribute('aria-valuetext', isEnglish()
    ? `Before ${fraction}%, after ${100 - fraction}%`
    : `优化前 ${fraction}%，优化后 ${100 - fraction}%`);
}
range.oninput = updateMap;
new ResizeObserver(updateMap).observe(range);
const expand = get('.expand');
expand.onclick = () => {
  dialog.querySelector('.map-slot').append(compare);
  dialog.showModal();
  range.focus({preventScroll: true});
};
dialog.querySelector('button').onclick = () => dialog.close();
dialog.onclick = event => { if (event.target === dialog) dialog.close(); };
dialog.onclose = () => {
  get('.hero').append(compare);
  expand.focus({preventScroll: true});
};

const gallery = get('#gallery');
const arrows = [...document.querySelectorAll('.stepper button')];
function updateGallery() {
  arrows[0].disabled = gallery.scrollLeft < 2;
  arrows[1].disabled = gallery.scrollLeft + gallery.clientWidth >= gallery.scrollWidth - 2;
}
arrows.forEach((button, i) => {
  button.onclick = () => {
    const stride = gallery.children[1].offsetLeft - gallery.children[0].offsetLeft;
    gallery.scrollBy({left: i ? stride : -stride, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'});
  };
});
gallery.addEventListener('scroll', updateGallery, {passive: true});
new ResizeObserver(updateGallery).observe(gallery);

function toggleLanguage() {
  root.lang = isEnglish() ? 'zh-CN' : 'en';
  for (const element of document.querySelectorAll('[data-en]')) {
    const previous = element.textContent;
    element.textContent = element.dataset.en;
    element.dataset.en = previous;
  }
  for (const element of document.querySelectorAll('[data-label]')) {
    const previous = element.getAttribute('aria-label');
    element.setAttribute('aria-label', element.dataset.label);
    element.dataset.label = previous;
  }
  document.title = isEnglish() ? 'Map Aesthetic · Open-source web map design skill' : 'Map Aesthetic · 开源 Web 地图设计技能';
  get('#readme').href = `https://github.com/yeston463/map-aesthetic/blob/main/README${isEnglish() ? '' : '.zh-CN'}.md`;
  updateMap();
}
if (readPreference('language') === 'en') toggleLanguage();
get('#language').onclick = () => {
  toggleLanguage();
  remember('language', root.lang);
};

const systems = [...document.querySelectorAll('.systems button')];
function chooseSystem(windows) {
  systems[0].setAttribute('aria-pressed', String(!windows));
  systems[1].setAttribute('aria-pressed', String(windows));
  get('#folder').textContent = windows ? '%USERPROFILE%\\.agents\\skills\\' : '~/.agents/skills/';
}
systems.forEach((button, index) => { button.onclick = () => chooseSystem(index === 1); });
chooseSystem(navigator.userAgent.includes('Windows'));
let noticeTimer;
for (const button of document.querySelectorAll('.copy')) {
  button.onclick = async () => {
    const content = button.closest('.snippet').querySelector('.copy-text');
    const notice = get('.notice');
    try {
      await navigator.clipboard.writeText(content.textContent);
      notice.textContent = isEnglish() ? 'Copied' : '已复制';
      icon(button, 'check');
      setTimeout(() => icon(button, 'copy'), 1600);
    } catch {
      window.getSelection().selectAllChildren(content);
      notice.textContent = isEnglish() ? 'Text selected. Copy it manually.' : '文字已选中，请手动复制';
    }
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(() => { notice.textContent = ''; }, 2400);
  };
}
