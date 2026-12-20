// Anchors work on their own. Mark the section currently below the pinned site header.
const directory = document.querySelector('.ap-daily-toc');
if (directory) {
  const links = [...directory.querySelectorAll('a')];
  const sections = links.map(link => document.getElementById(link.hash.slice(1)));
  const mark = () => {
    const top = (document.querySelector('[data-site-navigation]')?.getBoundingClientRect().bottom ?? 0) + 55;
    let current = 0;
    sections.forEach((section,i) => {
      if (section && section.getBoundingClientRect().top <= top) current = i;
    });
    if (scrollY + innerHeight >= document.documentElement.scrollHeight - 2) current = links.length - 1;
    links.forEach((link,i) => {
      if (i === current) link.setAttribute('aria-current','location');
      else link.removeAttribute('aria-current');
    });
  };
  mark();
  addEventListener('scroll',mark,{passive:true});
  addEventListener('resize',mark);
}
