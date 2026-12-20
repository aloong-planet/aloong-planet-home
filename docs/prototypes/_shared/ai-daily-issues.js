// Local editorial samples. Each day has one issue. Only article copy and public attribution travel with it.
window.AIDailyIssues = [
  {
    "day": "2026-12-20",
    "n": 2,
    "intro": "Anthropic 以防范危险模型扩散为由，限制下一代 Opus 参与预训练研究。开发者担心，潜在竞争对手由此掌握了研究工具的使用权。美国空管员则向国会举报，称 AI 系统上线过于仓促。一边担心限制过多，一边担心部署过快，两场争议都在追问谁有权判断风险。",
    "closing": "接下来要看 Anthropic 如何处理预训练研究的误拦，以及美国联邦航空管理局会否回应空管员举报，公布系统建议与专家判断冲突时的处置办法。",
    "groups": [
      {
        "label": "安全与治理",
        "stories": [
          {
            "headline": "下一代 Opus 将限制哪些研究？",
            "text": "Anthropic 限制下一代 Opus 参与预训练研究，遭多名开发者质疑借安全之名打压竞争对手。AI 工程师 Tejas Kumar 统计了 X、Hacker News 和 Reddit 上的 374 条回应，其中 291 条反对，只有 8 条支持。Anthropic 联合创始人 Sam McCandlish 称，相关研究可能让模型用更少的芯片完成同样的工作，加快危险模型扩散。他承认系统可能误拦大模型训练相关工作，用户收到拦截通知后可改用旧模型继续研究。",
            "note": "依赖 Claude 研发新模型的团队仍能使用旧版本，但能否用上最新工具，将取决于一家潜在竞争对手划定的研究边界。",
            "source": "TechCrunch",
            "href": "https://techcrunch.com/2026/12/19/is-anthropic-restricting-ai-research-for-safety-or-to-kneecap-its-competitors/"
          },
          {
            "headline": "美国空管员向国会举报，称 AI 系统仓促上线增加风险",
            "text": "美国联邦航空管理局（FAA）空管员迈克尔·雷金特向国会举报称，AI 工具 SMART 仓促上线，让一线空管员感到“困惑和沮丧”。据举报材料，今年秋季，SMART 多次给出与当地专家相冲突的建议。雷金特的律师称，他认可系统的潜在价值，但目前的部署方式增加了空管员的工作量，也给乘客带来更大风险。据《纽约时报》报道，FAA 局长布赖恩·贝德福德正推动由 AI 承担部分空管职责，包括监管高空飞行的飞机。",
            "note": "当系统建议与当地专家判断冲突时，空管员还得花时间核对分歧，这部分额外工作直接影响 AI 能否减轻值班负担。",
            "source": "TechCrunch",
            "href": "https://techcrunch.com/2026/12/19/faa-whistleblower-says-ai-rollout-is-leaving-air-traffic-controllers-confused-and-frustrated/"
          }
        ]
      },
      {
        "label": "行业动向",
        "stories": [
          {
            "headline": "The Verge 年度回顾称 AI 能力提升伴随公众反弹加剧",
            "text": "The Verge 主编尼莱·帕特尔与资深 AI 记者海登·菲尔德在年度回顾中指出，2026 年，AI 产品从聊天机器人走向智能体，模型能力大幅提升，公众对行业的不满也在加深。两人列举了几处争议焦点，包括数据中心建设、行业里的巨额资金，以及科技公司高管接连现身白宫。过去一年，主攻企业市场的 Anthropic 成为上市公司，英伟达首席执行官黄仁勋成为国会听证会的焦点。新一届由民主党掌控的国会已承诺追究科技行业的责任。",
            "note": "数据中心建设和科技高管与白宫的关系都进入公众视野，国会换届后，头部 AI 公司可能面临更多政治审查。",
            "source": "The Verge",
            "href": "https://www.theverge.com/podcast/1059120/ai-backlash-2026-anthropic-openai-jensen-huang-nvidia-year-end-review"
          },
          {
            "headline": "Epic 高管称 AI 可助小团队三四个月做出开放世界游戏",
            "text": "Epic Games 首席运营官丹尼尔·沃格尔认为，借助 AI，一支由顶尖开发者组成的小团队有望在三到四个月内推出一款大型单人开放世界游戏。前提是团队已有明确的设计方案、可用的基础设施和试玩人员。他认为，《侠盗猎车手 6》的功能可以逐一拆解，AI 都能胜任，人来把握方向、审美和取舍。The Verge 娱乐编辑安德鲁·韦布斯特质疑这一推断。他认为，原作的魅力在于设计师预判玩家的种种尝试，为探索埋下惊喜，目前没有证据表明 AI 能在极少人工参与下复现这些细节。",
            "note": "三到四个月的估算把设计方案和基础设施列为前提，能否缩短从创意构思到反复试玩打磨的周期，仍缺少实证。",
            "source": "The Verge",
            "href": "https://www.theverge.com/entertainment/1059453/gta-6-ai-epic-games"
          }
        ]
      },
      {
        "label": "开发实践与观察",
        "stories": [
          {
            "headline": "Datasette 官网用 Claude Code 制作视频转录页",
            "text": "西蒙·威利森在 Datasette 2026 年圣诞倒数日历第 19 期介绍了项目官网的搭建方式。官网本身运行在 Datasette 之上，新推出的倒数日历也用同一套工具构建。威利森还展示了如何借助 MacWhisper 和 Claude Code 制作视频转录页面。围绕网站的具体实现，他列出了两份可供对照的材料，一份介绍 Baked Data 架构模式，另一份是官网的源代码仓库。",
            "note": "视频转录只是内容发布的一环，威利森把编程助手也用在页面制作上，展示了从语音转写到网页发布之间的工程工作。",
            "source": "Simon Willison",
            "href": "https://simonwillison.net/2026/Dec/19/datasette-io/"
          },
          {
            "headline": "塞格沃夫斯基称 AI 峰会与会者评价因用途而分化",
            "text": "马切伊·塞格沃夫斯基在 AI 峰会见闻中写道，与会者对 AI 的评价有一道明显分界，取决于他们是否在工作中用过编程助手。按他的观察，凡是借助 AI 写过代码或整理过数据的人，都确信这项技术会带来重大改变。只用 AI 做过文字交流的人则持不同看法，尤其是人文和社会科学领域的与会者，更倾向于批评 AI 被过度吹捧，靠大规模侵犯版权换来质量低劣的学生习作。西蒙·威利森在博客中摘录了这段观察。",
            "note": "编程助手用户看重代码和数据处理的实际效果，人文学者追问版权与写作质量，双方衡量 AI 价值的尺度相差甚远。",
            "source": "Simon Willison",
            "href": "https://simonwillison.net/2026/Dec/19/maciej-ceglowski/"
          }
        ]
      },
      {
        "label": "消费科技",
        "stories": [
          {
            "headline": "The Verge 年末推荐清单收录 Skydive",
            "text": "The Verge 编辑戴维·皮尔斯在今年最后一期《Installer》中将 ChatGPT 语音控制功能 Skydive 列入推荐清单。第 156 期还谈及 AI 智能体的新思路。皮尔斯把 AI 电脑和米拉·穆拉蒂的相关报道列为本周读物，也分享了自己用 Crossfade 把 Xteink 阅读器改作 MP3 播放器的经历。同期影视推荐包括《沙丘》第三部和《复仇者联盟：毁灭之日》。",
            "note": "Skydive 进入消费科技编辑的年末清单，说明语音操控电脑已吸引尝鲜者，日常使用频率和操作可靠性仍无数据可考。",
            "source": "The Verge",
            "href": "https://www.theverge.com/tech/1059462/best-things-installer-2026"
          }
        ]
      }
    ],
    "title": "Anthropic 限制预训练研究，开发者质疑竞争公平性",
    "summary": "Anthropic 担心更高效的训练方法会加快高风险模型扩散。开发者则担心，研究工具的使用边界将由自己的竞争对手决定。"
  },
  {
    "day": "2026-12-19",
    "n": 1,
    "intro": "研究员把实验交给 Codex 后，还能说清它做过哪些关键决策吗？OpenAI 的一项内部测试给出了一组数据。另一边，Anthropic 准备限制下一代 Opus 参与预训练研究，同时出资邀请科学家验证 Claude 提出的生物学猜想。",
    "closing": "接下来要看 Anthropic 如何界定并执行预训练研究限制，以及 Claude 提出的数万条生物学猜想中，有多少能通过实验验证。",
    "groups": [
      {
        "label": "科研与安全",
        "stories": [
          {
            "headline": "OpenAI 研究员辨认 Codex 关键决策的正确率为 51%",
            "text": "OpenAI 测试了内部研究人员对 Codex 实验设计决策的了解程度。研究人员回顾近期一次使用记录，回答有关智能体实际做法的选择题。对他们自己认定最需要做对的决策，答题正确率为 51%，随机猜测的正确率为 33%。剔除批量工作流后，从 4 月到 11 月，Codex 所做的研究设计决策数量增至原来的 16 倍，同期使用流量增至 8 倍。",
            "note": "Codex 做决策的频率上升后，研究人员即使知道哪些选择最关键，也未必说得清它实际选了什么。",
            "source": "OpenAI",
            "href": "https://openai.com/index/human-oversight-of-ai-research"
          },
          {
            "headline": "Anthropic 将限制下一代 Opus 参与预训练研究",
            "text": "Anthropic 将禁止使用下一代 Opus 模型开展预训练研究，并放慢 Claude 在大语言模型研发方面的能力提升速度。公司负责模型扩展安全的 Sam McCandlish 介绍了这两项安排。前一项针对下一代 Opus 的具体用途，后一项涉及 Claude 在大模型研发领域的能力演进。公司尚未披露具体的减速幅度和执行期限。",
            "note": "限制模型参与预训练研究，会直接影响研发团队能把哪些工作交给下一代 Opus。",
            "source": "Anthropic",
            "href": "https://www.anthropic.com/news/expanding-safeguards-ai-research"
          },
          {
            "headline": "Anthropic 拟出资最高 1 亿美元验证生物学猜想",
            "text": "Anthropic 计划提供最高 1 亿美元的科研资助，邀请科学家通过现实实验检验 Claude 智能体提出的生物学猜想。据 The Verge 报道，Anthropic 称这些智能体已提出数万条可能带来生物学发现的猜想。这个数字统计的是待验证的猜想，究竟有多少能得到实验支持，仍需科学家逐项检验。",
            "note": "数万条猜想摆在面前，如何筛选出值得投入实验经费和研究时间的课题，将影响这笔资助的产出。",
            "source": "The Verge",
            "href": "https://www.theverge.com/ai-artificial-intelligence/1059029/anthropic-claude-conjectures-biology-hypotheses"
          }
        ]
      },
      {
        "label": "产品与研究",
        "stories": [
          {
            "headline": "OpenAI 将 Skydive 语音控制带到 Windows",
            "text": "OpenAI 宣布，Windows 版 ChatGPT 桌面应用已支持 Skydive，用户可以通过语音控制电脑。本周早些时候，OpenAI 刚在 macOS 上推出这项功能。Skydive 最初仅面向 ChatGPT Pro 订阅用户开放，OpenAI 此次也将使用范围扩大到价格更低的订阅方案，但这项安排可能只在一段时间内有效。",
            "note": "Windows 用户已能使用 Skydive，低价订阅能否长期保留这项功能，将决定用户持续使用它的门槛。",
            "source": "The Verge",
            "href": "https://www.theverge.com/ai-artificial-intelligence/1059712/openai-chatgpt-skydive-windows-voice-control"
          },
          {
            "headline": "谷歌发布 2026 年研究回顾，涵盖 Gemini 与自研硬件",
            "text": "谷歌发布 2026 年度研究回顾，梳理 Gemini 系列模型、定制硬件和科学研究工具的进展。谷歌列举的应用包括帮助研究人员加快医学研究、改善社区灾害预警，以及为日常工作提供更安全的工具。年度回顾还汇总了谷歌年内公开的开放模型、研究论文和安全更新，由谷歌及 Google DeepMind 的三位高管共同署名。",
            "note": "医学研究和灾害预警各有评价标准，判断模型进展的实际价值，还要看研究周期缩短了多少、预警能提前多久。",
            "source": "Google",
            "href": "https://blog.google/innovation-and-ai/technology/ai/2026-google-year-in-review/"
          }
        ]
      }
    ],
    "title": "Codex 做了哪些关键决策？研究员只答对了 51% 的问题",
    "summary": "在一项内部测试中，研究员回看自己交给 Codex 的任务。即使是他们认为最重要的决策，也只答对了约一半。"
  }
];
