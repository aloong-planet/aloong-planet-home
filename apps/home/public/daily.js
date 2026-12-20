// Anchors work on their own. Mark the section currently below the pinned site header.
const directory = document.querySelector('.ap-daily-toc');
if (directory) {
  const links = [...directory.querySelectorAll('a')];
  const sections = links.map(link => document.getElementById(link.hash.slice(1)));
  const mark = () => {
    const header = document.querySelector('[data-site-navigation]')?.getBoundingClientRect().bottom ?? 0;
    let current = 0;
    sections.forEach((section,i) => {
      if (section && section.getBoundingClientRect().top <= header + 55) current = i;
    });
    // Multiple anchors can share the last scroll position. Respect the visible fragment there.
    if (scrollY + innerHeight >= document.documentElement.scrollHeight - 2) {
      const target = document.querySelector(':target');
      const index = sections.findIndex(section => section?.contains(target));
      if (index >= 0 && target && target.getBoundingClientRect().top >= header - 1) current = index;
      else if (scrollY > 0) current = links.length - 1;
    }
    links.forEach((link,i) => {
      if (i === current) link.setAttribute('aria-current','location');
      else link.removeAttribute('aria-current');
    });
  };
  mark();
  addEventListener('scroll',mark,{passive:true});
  addEventListener('resize',mark);
  addEventListener('hashchange',mark);
}
