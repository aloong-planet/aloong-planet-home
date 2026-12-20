window.AIDaily = (() => {
  const root = document.querySelector('[data-shared-block="ai-daily"]');
  const page = root.dataset.page;
  const home = page === 'home';
  const prefs = new URLSearchParams(location.search);
  if (home && ['zh','en'].includes(prefs.get('language'))) {
    DemoDimensions.set({language:prefs.get('language')});
    history.replaceState(null,'',location.pathname+location.hash);
  }
  const state = {page};
  const pad = n => String(n).padStart(2,'0');
  const flat = issue => issue.groups.flatMap(g=>g.stories);
  const esc = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  const headline = title => esc(title).replace(/^(.+?[，？])(.+)$/, '<span class="aidp-clause">$1</span><span class="aidp-clause">$2</span>');
  function read() {
    const [,variant,day,section] = location.hash.match(/^#(A)(?:-(19|20))?(?:-([a-z]+[0-9]?))?$/) || [];
    const layout = variant || 'A';
    const issue = AIDailyIssues.find(d=>d.day.endsWith(day||'20'));
    const lang = home ? DemoDimensions.get('language') : 'zh';
    return {layout,issue,day:day||'20',section,lang,copy:AIDailyCopy[lang]};
  }
  const hash = (page,layout,day,section) => layout+(page==='edition'?'-'+day:'')+(section?'-'+section:'');
  function gallery(key,value) {
    if (window.parent!==window) parent.postMessage({type:'daily-view',key,value},'*');
  }
  function route(target,{day='20',section='',language=''}={}) {
    const h = hash(target,state.layout,day,section);
    if (target===page) return section||day!==state.day ? `href="#${h}"` : '';
    const p = `../ai-daily/prototype-${target}.html${language?'?language='+language:''}#${h}`;
    return `href="${p}" data-goto="ai-daily/${target}" data-goto-href="${p}"${language?' data-language="'+language+'"':''}`;
  }
  function archiveLink() {
    return `<a class="aidp-link" ${route('archive')} hreflang="zh-CN">${state.copy.daily.all}</a>`;
  }
  const blog = 'href="../blog/prototype-blog.html" data-goto="blog/blog" data-goto-href="../blog/prototype-blog.html"';
  const app = id => `href="../nav-menus/prototype-app-site-headers.html#${id}" data-goto="nav-menus/app-site-headers" data-goto-href="../nav-menus/prototype-app-site-headers.html#${id}"`;
  const agent = slug => `href="https://github.com/aloong-planet/${slug}" target="_blank" rel="noreferrer"`;
  function social() {
    const {nav} = state.copy;
    return `<a class="aidp-social" href="https://github.com/aloong-planet" target="_blank" rel="noreferrer">${nav.github}</a>
      <a class="aidp-social" href="https://x.com/aloong666" target="_blank" rel="noreferrer" aria-label="${nav.xLabel}">${nav.x}</a>`;
  }
  function header() {
    const {lang,copy:{nav,brand,language,works}}=state;
    const menu = (id,items) => `<div class="aidp-menu"><a ${route('home',{section:id})}>${nav[id]}</a>
      <div class="aidp-popup"><div class="aidp-panel">${items}</div></div></div>`;
    const apps=works.apps.map(([id,name,line])=>`<a ${app(id)}>${name}<span>${line}</span></a>`).join('');
    const agents=works.agents.map(([group,list])=>`<p>${group}</p>`+list.map(([name,line,slug])=>`<a ${agent(slug)}>${name}<span>${line}</span></a>`).join('')).join('');
    const languages = ['zh','en'].map(code=>{
      if (code===lang) return `<span aria-current="true" lang="${code}">${language[code]}</span>`;
      const link=home?`href="?language=${code}${location.hash}" data-language="${code}"`:route('home',{language:code,section:'daily'});
      return `<a ${link} lang="${code}" hreflang="${code}" aria-label="${code==='en'?language.enName:language.zh}">${language[code]}</a>`;
    }).join('');
    return `<header class="aidp-header" data-shared-block="ai-daily-nav">
      <a class="aidp-brand" ${route('home')}>${brand.name}<small>${esc(brand.tag)}</small></a>
      <nav class="aidp-nav" aria-label="${nav.label}">
        ${menu('apps',apps)}${menu('agents',agents)}<a ${blog}>${nav.blog}</a>
        <a ${route('archive')} hreflang="zh-CN" ${home?'':`aria-current="${page==='archive'?'page':'true'}"`}>${nav.daily}</a>
        <a ${route('home',{section:'about'})}>${nav.about}</a>
      </nav>
      <div class="aidp-end">${social()}<div class="aidp-languages" role="group" aria-label="${language.label}">${languages}</div></div>
    </header>`;
  }
  function wireMenus() {
    for (const menu of root.querySelectorAll('.aidp-menu')) {
      menu.addEventListener('mouseleave',()=>{if (!menu.contains(document.activeElement)) menu.removeAttribute('data-closed')});
      // The menu must stay open during the gap between tab and item focus.
      menu.addEventListener('focusin',()=>menu.toggleAttribute('data-keyboard',!!menu.querySelector(':focus-visible')));
      menu.addEventListener('focusout',e=>{
        if(menu.contains(e.relatedTarget))return;
        menu.removeAttribute('data-keyboard');
        if(!menu.matches(':hover'))menu.removeAttribute('data-closed');
      });
      menu.firstElementChild.addEventListener('click',()=>menu.setAttribute('data-closed',''));
    }
  }
  function jump() {
    const target=document.getElementById(hash(page,state.layout,state.day,state.section));
    if(target) target.scrollIntoView({block:'start'});
    else if (!state.section) window.scrollTo(0,0);
  }
  let view;
  function render(force=false, move=true) {
    const next=read();
    const redraw=force||next.layout!==state.layout||next.day!==state.day||next.lang!==state.lang;
    Object.assign(state,next);
    if (redraw) {
      document.documentElement.lang=state.lang==='zh'?'zh-CN':'en';
      root.dataset.layout=state.layout;
      root.innerHTML=header()+view(state);
      wireMenus();
    }
    if(move) jump();
    gallery('ai-daily/'+page,hash(page,state.layout,state.day,state.section));
    document.dispatchEvent(new Event('daily-read'));
  }
  document.addEventListener('keydown',e=>{
    if (e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||e.target.closest('input,textarea,select,[contenteditable]'))return;
    if(e.key==='Escape'){
      const panel=[...root.querySelectorAll('.aidp-popup')].find(p=>p.offsetHeight);
      if(!panel)return;
      const m=panel.parentElement;
      if(m.contains(document.activeElement))m.firstElementChild.focus();
      m.setAttribute('data-closed','');
    }
  });
  document.addEventListener('click',e=>{
    const a=e.target.closest('a');
    if(!a)return;
    if(home && a.dataset.language) {
      e.preventDefault();
      DemoDimensions.set({language:a.dataset.language});
    }
    if(a.dataset.goto) {
      e.preventDefault();
      if(a.dataset.goto.startsWith('ai-daily/')) {
        gallery(a.dataset.goto,a.dataset.gotoHref.split('#')[1]);
        if(a.dataset.language && parent!==window) parent.postMessage({type:'daily-english-home'},'*');
      }
    }
  });
  function start(fn) {
    view=fn;
    if(!location.hash)history.replaceState(null,'','#A');
    render(true);
    window.addEventListener('hashchange',()=>render());
    if(home) DemoDimensions.on('language',lang=>{
      if (lang===state.lang)return;
      const daily=root.querySelector('[data-daily-focus]');
      const visible=daily.getBoundingClientRect().top<innerHeight && daily.getBoundingClientRect().bottom>95;
      render(true,false);
      if(visible)root.querySelector('[data-daily-focus]').scrollIntoView({block:'start'});
    });
    window.addEventListener('load',()=>{if(state.section)jump()},{once:true});
  }
  return {start,route,hash,flat,pad,esc,headline,archiveLink,blog,app,agent,social,state};
})();
