window.AIDailyCopy = {
  zh: {
    brand:{name:'aloong planet',tag:'Build & Share'},
    nav:{label:'主要',apps:'Apps',agents:'Agents',blog:'Blog',daily:'AI 日报',about:'About',github:'GitHub',x:'X',xLabel:'在 X 上关注 @aloong666'},
    language:{label:'语言',zh:'中文',en:'EN',enName:'EN English'},
    daily:{
      name:'AI 日报', issue:n=>'第 '+n+' 期', count:n=>n+' 条要闻',
      full:'阅读本期',all:'全部日报',latest:'最新一期',more:'本期还有',home:'返回首页',
      back:'返回日报列表',prev:'上一期',next:'下一期',contents:'本期目录',note:'观察',source:'来源',
      generated:'AI 根据公开报道整理',closing:'接下来关注',top:'回到顶部',
    },
    works:{
      apps:[
        ['transfer','Transfer','Mac 和 Windows 之间传文件，像聊天一样随手一发就到。同一个 Wi-Fi 下打开即连，多大的文件都能传，数据只在局域网里走。'],
        ['agentshed','Agentshed','Claude Code、Codex 等 agent 装了什么、烧了多少 token，打开 Agentshed 一眼看清，旧会话按提问一跳直达。'],
        ['justsnap','随译','全网响应最快的截图工具，按下快捷键瞬间进入选区。框住哪里，你选的视觉模型就直接读图，文字或对照译文边生成边出现。']
      ],
      agents:[
        ['Skills',[
          ['skillshed','让 coding agent 像靠谱的资深工程师一样干活。先问清需求、写好 spec，再测试先行地实现，交来的 PR 已经过独立审查。','skillshed'],
          ['media-studio','把一篇文章变成一支讲解视频，配音用的是你自己的声音，在本机生成，字幕和各平台封面也一并做好。','media-studio']
        ]],
        ['Plugins',[
          ['cc-session-pool','让 Claude Code 连轴转。会话自己压缩上下文、醒来接着干，不用你守着。一个调度会话还能指挥一池 worker 同时开工。','claudecode-session-dispatcher']
        ]]
      ]
    }
  },
  en: {
    brand:{name:'aloong planet',tag:'Build & Share'},
    nav:{label:'Main',apps:'Apps',agents:'Agents',blog:'Blog',daily:'AI Daily',about:'About',github:'GitHub',x:'X',xLabel:'Follow @aloong666 on X'},
    language:{label:'Language',zh:'中文',en:'EN',enName:'EN English'},
    daily:{
      name:'AI Daily',issue:n=>'Issue '+n,count:n=>n+' stories',
      full:'Read in Chinese',all:'All issues in Chinese',latest:'Latest issue',more:'Also in this issue',home:'Back to home',
      back:'Back to AI Daily',prev:'Previous issue',next:'Next issue',contents:'In this issue',note:'Analysis',source:'Source',
      generated:'Compiled by AI from public reporting',closing:'What to watch',top:'Back to top',
    },
    works:{
      apps:[
        ['transfer','Transfer','Send files between Mac and Windows as easily as a chat message. On the same Wi-Fi it connects as soon as it opens, takes files of any size, and your data never leaves the local network.'],
        ['agentshed','Agentshed','See at a glance what Claude Code, Codex and other agents have installed and how many tokens they burn, and jump straight to an old session by what you asked in it.'],
        ['justsnap','JustSnap','The fastest screenshot tool around. Press the shortcut and start selecting at once. Whatever you frame, the vision model you chose reads the image directly, and the text or a side-by-side translation appears as it is generated.']
      ],
      agents:[
        ['Skills',[
          ['skillshed','Makes your coding agent work like a dependable senior engineer. It pins down the requirements and writes the spec, then implements test-first and hands over a PR that has already had an independent review.','skillshed'],
          ['media-studio','Turns an article into an explainer video narrated in your own voice, generated on your own machine, with subtitles and a cover for each platform made along the way.','media-studio']
        ]],
        ['Plugins',[
          ['cc-session-pool','Keeps Claude Code working around the clock. Sessions compact their own context and wake up to carry on, without you watching over them. One dispatcher session can also run a whole pool of workers at once.','claudecode-session-dispatcher']
        ]]
      ]
    }
  }
};
