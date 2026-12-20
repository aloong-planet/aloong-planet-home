window.PROTOTYPE_APP={name:'Aloong Planet',icon:'../../apps/home/public/favicon.png'};window.PROTOTYPES=[{module:'homepage',type:'ui',id:'home',name:'首页',path:'homepage/prototype-home.html'},{module:'blog',type:'ui',id:'blog',name:'Blog 列表',path:'blog/prototype-blog.html'},{module:'blog',type:'ui',id:'post',name:'文章页',path:'blog/prototype-post.html'},{module:'blog',type:'ui',id:'post-width',name:'文章页 · 宽度规范',path:'blog/prototype-post-width.html'},{module:'not-found',type:'ui',id:'not-found',name:'404 页',path:'not-found/prototype-not-found.html'},{module:'nav-menus',type:'ui',id:'app-site-headers',name:'官网页头 · 回主页面包屑',path:'nav-menus/prototype-app-site-headers.html'}];

for (const [id, name] of [['home','Homepage'], ['archive','AI Daily archive'], ['edition','Daily edition']]) {
  window.PROTOTYPES.push({module:'ai-daily', type:'ui', id, name, path:'ai-daily/prototype-' + id + '.html'});
}

// The gallery routes by page. Keep the selected day and reading position in the URL too.
if (location.pathname.endsWith('/index.html')) {
  const pages = window.PROTOTYPES.filter(p => p.module === 'ai-daily');
  const read = () => new URLSearchParams(location.search).get('daily');
  const valid = value => typeof value === 'string' && /^A(-(19|20))?(-[a-z]{1,10}[0-9]?)?$/.test(value);
  const point = (key, value) => {
    for (const p of pages) {
      p.path = 'ai-daily/prototype-' + p.id + '.html#' + (key === 'ai-daily/' + p.id ? value : value[0]);
    }
  };
  let incoming = null;
  function restoreDaily() {
    if (incoming === location.hash) return;
    if (valid(read())) point(location.hash.slice(1), read());
  }
  restoreDaily();
  addEventListener('popstate', restoreDaily);
  addEventListener('hashchange', () => { incoming = null; });
  addEventListener('message', e => {
    if (e.source !== document.querySelector('#stage iframe')?.contentWindow) return;
    const msg = e.data;
    if (msg?.type === 'daily-english-home' && location.hash.startsWith('#ai-daily/')) {
      window.DemoDimensions.set({language:'en'});
      return;
    }
    if (msg?.type !== 'daily-view' || !valid(msg.value) || !pages.some(p => msg.key === 'ai-daily/' + p.id)) return;
    if (location.hash !== '#' + msg.key) incoming = '#' + msg.key;
    point(msg.key, msg.value);
    if (location.hash === '#' + msg.key && read() !== msg.value) {
      const url = new URL(location.href);
      url.searchParams.set('daily', msg.value);
      history.replaceState(null, '', url);
    }
  });
}
