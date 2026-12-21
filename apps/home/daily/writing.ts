import {checkDraftFields,InvalidIssue,object} from './issue.ts';
import {copy,type plan,type RequestDraft,type Ranges} from './editor.ts';
import {enrich,type ReadArticle} from './reporting.ts';

type Events=Awaited<ReturnType<typeof plan>>;
export async function research(events:Events,read:ReadArticle) {
  const originals=await enrich(events.flatMap(event=>event.items),read);
  return events.map(({topic,items},index)=>{
    const sources=originals.splice(0,items.length).map(({title,source,time,excerpt,article})=>({
      source,title,published:new Date(time).toISOString(),excerpt,article
    }));
    const brief=!sources.some(s=>Math.max(s.excerpt.length,s.article.length)>=350);
    return {ref:index+1,topic,sources,brief};
  });
}
type Reports=Awaited<ReturnType<typeof research>>;

const write=[
  '逐条撰写已入选的要闻。输出一个对象，唯一字段 stories，对应每条 report 各写一个对象，按输入顺序，不得跳过、合并或交叉引用。每项只能含 ref、headline、headlineEn、text、note 五个字段。不要返回输入的 topic、brief 或 sources。',
  'ref: 原样复制该条的整数 ref，续批也不要从 1 重新编号。',
  'headline: 中文硬新闻标题，18–26 字。保留主体、动作、限定和结果。外籍人物优先使用通行中文译名。用最准确的具体名称，别写「某个问题」「重大突破」。只写一个现实动作，表达完整，不要对比两件事。保留否定和限定词，不可为了压短句子而丢失宾语。',
  'headlineEn: Faithful concise English headline. Keep attribution and uncertainty.',
  'text: 事实段。首句给出主体与具体变化。接下来说清产品名、机制、数字、消息来源和适用条件。提到旧闻只为解释今天的新进展。不要复述标题凑字，不要加入评价。',
  'brief=false 时每条事实段必须写够 150–240 个字符，目标 190 字，写四到五句自然连贯的中文，完整保留专有名词和关键细节，切勿随条数增加缩短篇幅。使用简体中文常用译名，保留产品原名，英文与汉字间留一个空格。只写与事件直接相关的信息，省去其它作品、个人履历和新闻回顾。外文人名和机构优先使用中文译名，不要逐字翻译。每个事实只写一遍，别把当事方的观点当成结论。“似乎”照译为“似乎”，绝不推断某方未表态或确认。不得把“使用了”扩大成“只使用了”。删去重述的句子，改用原文其他信息，别为凑字数重复。同一条新闻只写一次同样的引语。',
  'brief=true 表示只有短摘录，只写 60–100 字快讯，注明素材没有交代的条件，不猜测。',
  'note: 另写一句 45–75 个字符的编辑观察，目标 60 字，点明某个具体机制如何改变成本、验证门槛、竞争或产品选择，前半句给出事实前提，后半句推导对具体角色的取舍或尚未满足的条件，避免泛泛展望或无依据断言。全句只用一个句号，不能复述谁说了什么，不能把可能性写成既定后果。不要在开头加“观察”。结论具体到流程、数据或谁需做什么，禁止“仍待明确”等万能句，避免分号和生硬的翻译腔。不要替当事人、监管方或评审机构承诺什么。涉及提案或未决结果请使用条件句，能直接说明的实际影响优先。',
  '每个汉字、数字、英文字母、空格、标点均算一个字符。每条独立计数。'
].join('\n');

export async function writeStories(request:RequestDraft,reports:Reports,day:string) {
  async function batch(part:Reports) {
    const limits=(i:number):Ranges=>({headline:[14,26],headlineEn:[1,240],text:part[i].brief?[60,100]:[150,240],note:[45,75]});
    return request(write,{day,reports:part},3800,draft=>{
      checkDraftFields(draft,'response',['stories']);
      if (!Array.isArray(draft.stories)||draft.stories.length!==part.length) throw new InvalidIssue('stories','count');
      return draft.stories.map((value,index)=>{
        const {ref,topic}=part[index],range=limits(index);
        const field='stories['+(ref-1)+']';
        const s=object(value,field);
        checkDraftFields(s,field,['ref','headline','headlineEn','text','note']);
        if (s.ref!==ref) throw new InvalidIssue(field+'.ref','reference');
        return {ref,topic,headline:copy(s.headline,field+'.headline',...range.headline),
          headlineEn:copy(s.headlineEn,field+'.headlineEn',1,240,'en'),
          text:copy(s.text,field+'.text',...range.text),
          note:copy(s.note,field+'.note',...range.note)};
      });
    },limits);
  }
  if (reports.length<=4) return batch(reports);
  const mid=Math.ceil(reports.length/2);
  const results=await Promise.allSettled([batch(reports.slice(0,mid)),batch(reports.slice(mid))]);
  return results.flatMap(result=>{
    if (result.status==='rejected') throw result.reason;
    return result.value;
  });
}

type Stories=Awaited<ReturnType<typeof writeStories>>;

const finish=[
  '依据已经按阅读顺序编好的要闻包装当期日报。直接写事实与可核查的差异。严格输出以下 JSON 字段，禁止输出 stories。',
  'title: 18–30 字，只写第 01 条。可用原文的数字和具体机制帮助读者理解这条新闻。保留消息归属与不确定性。禁止拼接第二条或加日报前缀。',
  'titleEn: English title for the first story only, preserve attribution and qualifiers.',
  'summary: 55–105 字，首页摘要。多条时必须用 2–3 个短句分别概括第 01 和 02 条。用自然的口语化书面表达，保留消息归属。',
  'summaryEn: Concise English version of summary for the English homepage, at most 65 words. Use full sentences and avoid semicolons.',
  'intro: 80–150 字，30 秒导读，先写第 01 条的机制和界限，再写 02 或 03 条的对照，提供首页摘要之外的信息。使用自然中文，不要直译。',
  'closing: 35–90 字，只列 1–2 个具体待验证的问题或下一步程序，用“是否”追问具体问题，没有明确日程时不要预设某天必然发生、某项行动已被列入计划或某方将通过验证。不要在结尾解释写作意图。',
  'question: 16–30 字，针对头条最关键的未决问题，写一个具体的追问，带问号。',
  'topics: 3–4 个不重复的关键词组成的数组，每个 2–10 个字符，围绕不同新闻，不要都围绕同一条新闻。',
  'stat: 仅当有突出且有出处的关键数字时，输出对象 value (1–8 个字符，原文数字，保留单位符号) 和 label (10–24 字中文说明，带主语)。没有则为 null。'
].join('\n');

// A lexical check catches obvious omissions. It cannot establish factual agreement.
function sharesTopic(text:string,headline:string) {
  const source=headline.toLowerCase();
  const words=text.toLowerCase().match(/[a-z][a-z0-9]{1,}/gu)??[];
  return words.some(w=>w!=='ai' && source.includes(w)) ||
    Array.from(text.matchAll(/(?=([\p{Script=Han}]{2}))/gu)).some(m=>source.includes(m[1]));
}

function hasFigure(text:string,value:string) {
  const figures=text.match(/[$¥€]?\d+(?:[.:,]\d+)*[%xBMK]?/g);
  return figures?.includes(value);
}

export function packageIssue(request:RequestDraft,stories:Stories,reports:Reports,day:string) {
  const many=stories.length>4;
  const range:Ranges={title:[18,32],summary:[many?55:50,115],intro:[many?80:70,150],closing:[35,90],question:[16,30]};
  return request(finish,{day,stories},1500,d=>{
    checkDraftFields(d,'response',['title','titleEn','summary','summaryEn','intro','closing','topics','question','stat']);
    const intro={
      title:copy(d.title,'title',...range.title),titleEn:copy(d.titleEn,'titleEn',1,200,'en'),
      summary:copy(d.summary,'summary',...range.summary),summaryEn:copy(d.summaryEn,'summaryEn',1,560,'en'),
      intro:copy(d.intro,'intro',...range.intro),closing:copy(d.closing,'closing',...range.closing)
    };
    if (!sharesTopic(intro.title,stories[0].headline)) throw new InvalidIssue('title','order');
    if (stories.slice(0,2).some(s=>!sharesTopic(intro.summary,s.headline))) throw new InvalidIssue('summary','order');
    const question=copy(d.question,'question',...range.question);
    if (!Array.isArray(d.topics)||d.topics.length<3||d.topics.length>4) throw new InvalidIssue('topics','count');
    const topics=d.topics.map(t=>copy(t,'topics',2,10,'any'));
    if (new Set(topics).size!==topics.length) throw new InvalidIssue('topics','duplicate');
    let stat=null;
    if (d.stat!=null) {
      const raw=object(d.stat,'stat');
      checkDraftFields(raw,'stat',['value','label']);
      // A big number needs literal evidence in the cited input and in its story.
      // Otherwise use the editorial question, without publishing the number.
      const value=raw.value;
      if (typeof value==='string' && /^(?=.{1,8}$)[$¥€]?\d+(?:[.:,]\d+)?[%xBMK]?$/.test(value)
          && stories.some((story,i)=>hasFigure(story.text,value) &&
            reports[i].sources.some(s=>[s.title,s.excerpt,s.article].some(v=>hasFigure(v,value))))) {
        stat={value,label:copy(raw.label,'stat.label',10,24)};
      }
    }
    return {intro,cover:{topics,question,stat}};
  },()=>range);
}
