const sidebar = document.querySelector('.sidebar');
const backdrop = document.querySelector('.backdrop');
const menu = document.querySelector('.menu');

function closeMenu() {
  sidebar?.classList.remove('open');
  backdrop?.classList.remove('visible');
  menu?.setAttribute('aria-expanded', 'false');
}

menu?.addEventListener('click', () => {
  const open = sidebar?.classList.toggle('open');
  backdrop?.classList.toggle('visible', open);
  menu.setAttribute('aria-expanded', String(Boolean(open)));
});

backdrop?.addEventListener('click', closeMenu);
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeMenu();
});
