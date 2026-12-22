/* Window Check. The text is fixed. Examples never read a user file. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const { stages, create, awaiting, jsonl } = Handover;
  const query = new URLSearchParams(location.search);
  const hosted = location.protocol === 'https:' || location.protocol === 'http:';
  const packed = !document.querySelector('script[src]');
  const viewer = packed ? 'https://jiawen-zhang111.github.io/window-check/' : (hosted ? './' : 'index.html');
  const words = {
    guide:['Guide & CLI', '使用说明'],
    eyebrow:['A HANDOVER EXERCISE', '交接练习'],
    title:['Did we get a reply?', '对方回复了吗？'],
    intro:['A bookshop asks to reprint a cover. Follow the request through three exports and see what a complete set of references can tell you.', '一家书店想重印书封，向插画师发出申请。查看三个时间点的导出记录，看看引用齐全时，还有哪些事需要跟进。'],
    s0:['Asked', '发出申请'], s1:['Answer noted', '登记答复'], s2:['Reply filed', '原件归档'],
    select:['Choose an export', '选择导出时间'],
    chain:['Follow the references', '追踪引用'],
    vary:['Try changing the note', '修改交接说明试试'],
    citation:['Cite the reply directly in the note', '在说明里直接引用答复原件'],
    loop:['Treat a link back to the index as evidence', '把返回索引的链接当成依据'],
    score:['Two different checks', '分开看这两个数字'],
    gaps:['Missing references', '缺失引用'], pending:['Awaiting reply', '等待答复'],
    copy:['Reproduce this result', '复现结果'], download:['Save JSONL', '保存 JSONL'],
    replay:['Use Node.js 22 or newer from the repository folder. The first command prints the records below. The second checks them.', '在项目目录中使用 Node.js 22 或更高版本。第一条命令输出下方记录，第二条执行检查。'],
    rules:['Window Check counts broken references. A separate rule counts requests marked pending. These examples are fictional. All checks run locally.', 'Window Check 统计缺失引用。另一个计数只看标为 pending 的申请。示例为虚构数据，检查都在本机运行。'],
    viewer:['Check another file ↗', '核对其他文件 ↗'],
    t0:['The note points to the request. The shop is waiting for the illustrator to reply.', '书店发出了申请。交接说明指向申请记录，插画师还没回复。'],
    t1:['A colleague marked the request answered. The export lists a reply as evidence but leaves out the message.', '同事已把申请标为已答复。导出文件引用了答复，里面却没有这封信。'],
    t2:['The original reply has arrived. The illustrator declined permission to reprint the cover.', '答复原件已归档。插画师拒绝了重印书封的申请。'],
    cited:['The note also cites reply.', '交接说明同时指向 ask 和 reply。'],
    stored:['Filed', '已存'], inLoop:['In a loop', '成环'], wait:['Pending', '待答'],
    reported:['Answered', '已答'], outcome:['Declined', '拒绝'], absent:['Missing', '缺失'], none:['No record', '未产生'],
    waiting:['Follow up with the illustrator.', '还要等插画师回复'],
    waitingText:['Every cited ID is present. The request still says pending, so the shop needs an answer.', '每个被引用的编号都能找到。申请还在等答复，书店还不能重印。'],
    premature:['Keep both issues open.', '两件事都要跟进'],
    prematureText:['The note cites a reply that is missing. The request is still pending. Check who wrote the note and follow up on the request.', '交接说明引用了一封找不到的信。申请也还在等待答复。先核对说明来源，再跟进申请。'],
    gapTitle:['Find the original reply.', '找到答复原件'],
    gapText:['The status says answered. Until the missing reply is recovered, the export cannot tell you what the illustrator decided.', '状态写着已答复。找回缺失的信件后，才能知道插画师的决定。'],
    two:['Two references point to the same missing message.', '两处引用指向同一封缺失的信件。'],
    declined:['The answer was no.', '对方拒绝了申请'],
    declinedText:['The letter says declined. Keep the cover out of print. A reference check cannot grant permission.', '信件原文写的是拒绝。不能重印书封。引用检查本身无法授权。'],
    back:['The note now depends on its own index. Move that navigation link back to links to break the loop.', '说明与索引互相依赖。把返回索引的导航链接放回 links 即可解除循环。'],
    count:['records', '条记录'], good:['0 loops', '0 个循环'], bad:['1 loop', '1 个循环'],
  };
  let zh = query.get('lang') === 'zh' || (packed && !query.has('lang'));
  let step = Math.max(0, stages.indexOf(query.get('step')));
  const word = k => words[k][zh ? 1 : 0];
  const put = (k, text) => { $(k).textContent = text };
  const icons = {
    index:'M3 5h18v14H3zM7 10h1m3 0h6M7 14h1m3 0h6',
    note:'M5 3h14v14l-4 4H5zM9 8h6M9 12h6m-1 9v-5h5',
    ask:'M2 10 22 3l-7 18-4-8-9-3zm9 3L22 3',
    reply:'M3 5h18v14H3zM3 6l9 7 9-7',
  };
  const ns = 'http://www.w3.org/2000/svg';
  function record(id, label, tone, arrow) {
    const li = document.createElement('li');
    li.dataset.tone = tone;
    if (arrow) li.setAttribute('data-arrow', '');
    const svg = document.createElementNS(ns, 'svg');
    const path = document.createElementNS(ns, 'path');
    svg.setAttribute('viewBox','0 0 24 24');
    svg.setAttribute('aria-hidden','true');
    path.setAttribute('d', icons[id]);
    for (const [k,v] of Object.entries({ fill:'none', stroke:'currentColor',
      'stroke-width':'1.7', 'stroke-linecap':'round', 'stroke-linejoin':'round' })) path.setAttribute(k,v);
    svg.append(path);
    const key = document.createElement('code');
    key.textContent = id;
    const detail = document.createElement('span');
    detail.className = 'state';
    detail.textContent = word(label);
    li.append(svg, key, detail);
    return li;
  }
  function flag(id, text, alert) {
    put(id, text);
    $(id).toggleAttribute('data-any', !!alert);
  }
  const options = () => [stages[step], $('cite').checked, $('loop').checked];
  function render() {
    const [s, cite, loop] = options();
    document.documentElement.lang = zh ? 'zh-CN' : 'en';
    document.title = word('title') + ' · Window Check';
    put('lang', zh ? 'English' : '中文');
    $('lang').lang = zh ? 'en' : 'zh-CN';
    for (const id of ['viewer', 'brand']) $(id).href = viewer + (zh ? '?lang=zh' : '');
    for (const el of document.querySelectorAll('[data-word]')) el.textContent = word(el.dataset.word);
    $('steps').setAttribute('aria-label', word('select'));
    for (const b of $('steps').children) b.setAttribute('aria-pressed', String(+b.dataset.step === step));

    const rows = create(s, cite, loop);
    const source = jsonl(rows);
    const r = WindowCheck.check(source);
    const p = awaiting(rows);
    const activeReply = step > 0 || cite;
    $('returnArc').setAttribute('visibility', loop ? 'visible' : 'hidden');
    $('citeArc').setAttribute('visibility', cite ? 'visible' : 'hidden');
    const space = zh ? '' : ' ';
    put('size', rows.length + ' ' + word('count'));
    put('story', word('t' + step) + (cite ? space + word('cited') : ''));
    $('records').replaceChildren(
      record('index', r.cycles ? 'inLoop' : 'stored', r.cycles ? 'loop' : 'normal', true),
      record('note', r.cycles ? 'inLoop' : 'stored', r.cycles ? 'loop' : 'normal', true),
      record('ask', p ? 'wait' : 'reported', p ? 'pending' : 'normal', step > 0),
      record('reply', step === 2 ? 'outcome' : activeReply ? 'absent' : 'none',
        step === 2 ? 'normal' : activeReply ? 'absent' : 'unused', false),
    );
    flag('missing', r.missing, r.missing);
    flag('pending', p, p);
    flag('exit', 'EXIT ' + (r.complete ? '0' : '1'), !r.complete);
    put('cycles', word(r.cycles ? 'bad' : 'good'));
    const headline = ['waiting', 'gapTitle', 'declined'][step];
    put('verdict', word(p && cite ? 'premature' : headline));
    const reason = ['waitingText', 'gapText', 'declinedText'][step];
    put('why', word(p && cite ? 'prematureText' : reason) + (r.missing > 1 ? space + word('two') : ''));
    $('warning').hidden = !r.cycles;
    put('warning', r.cycles ? word('back') : '');
    put('raw', source.trimEnd());
    const cmd = 'node exercise.cjs ' + s + (cite ? ' --cite' : '') + (loop ? ' --loop' : '');
    put('cmd', cmd + '\n' + cmd + ' | node exercise.cjs count');
  }
  $('lang').onclick = () => { zh = !zh; render() };
  for (const b of $('steps').children) b.onclick = () => { step = +b.dataset.step; render() };
  for (const n of ['cite', 'loop']) $(n).onchange = render;
  $('download').onclick = () => {
    const [stage,cite,loop] = options();
    const data = new Blob([jsonl(create(stage, cite, loop))], {type:'application/x-ndjson'});
    const a = document.createElement('a');
    a.href = URL.createObjectURL(data);
    a.download = 'handover-' + stage + (cite ? '-cite' : '') + (loop ? '-loop' : '') + '.jsonl';
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  };
  render();
})();
