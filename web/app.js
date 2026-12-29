const $ = s => document.querySelector(s)
const view = $('#view'), modal = $('#modal')
const icon = name => '<i data-lucide="'+name+'"></i>'
const esc = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const draw = () => lucide.createIcons()
const get = key => JSON.parse(localStorage.getItem('yz408-'+key)||'[]')
const save = (key,value) => localStorage.setItem('yz408-'+key,JSON.stringify(value))
let library, subjects, quiz, page=0, group=0, seq=0, timer
let historyItems=get('history'), mistakes=get('mistakes')
const simButton='<button class="secondary" onclick="paging()">逐步演示置换</button>'
const nav=[['messages-square','知识问答'],['library-big','知识库'],['notebook-pen','专项练习'],['book-marked','错题本'],['flask-conical','检索实验']]
const modes={hybrid:'混合检索',bm25:'关键词检索',dense:'向量检索'}
const subjectsIcons=['network','cpu','monitor','globe']
const examples=[
 ['如何根据遍历序列还原二叉树？','Cache 为什么能加快访存速度？','进程和线程有什么区别？','TCP 为什么需要三次握手？'],
 ['快速排序的最坏情况是什么？','补码加法如何判断溢出？','为什么 FIFO 会出现 Belady 异常？','TCP 和 UDP 有哪些区别？'],
 ['BFS 和 DFS 有什么区别？','指令流水线有哪些冒险？','死锁的四个必要条件是什么？','TCP 为什么通常要四次挥手？'],
 ['栈和队列的区别是什么？','CPU 执行时间怎么计算？','TLB 未命中一定会缺页吗？','如何计算子网可用主机数？']
]
function notice(msg){
 $('#notice').textContent=msg;$('#notice').style.display='block'
 clearTimeout(timer);timer=setTimeout(()=>$('#notice').style.display='none',3000)
}
async function api(url,data){
 const r=await fetch(url,data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{})
 if(!r.ok) throw Error((await r.json()).detail||'请求失败，请重试')
 return r.json()
}
async function reload(){
 library=await api('/api/notes');subjects=library.subjects
 $('#total').textContent=subjects.length+' 个科目 · '+library.items.length+' 个片段'
}
function popup(title,body){
 modal.innerHTML='<div class="row"><h2>'+esc(title)+'</h2><button aria-label="关闭" onclick="modal.close()">'+icon('x')+'</button></div>'+body
 draw();modal.showModal()
}
function sidebar(){
 $('#nav').innerHTML=nav.map(([i,name],j)=>`<button onclick="go(${j})" class="${page===j?'active':''}">${icon(i)}${name}${j===3&&mistakes.length?'<small>'+mistakes.length+'</small>':''}</button>`).join('')
 $('#history').innerHTML=historyItems.map((h,i)=>`<button onclick="replay(${i})">${icon('message-circle')}<span>${esc(h.question)}</span></button>`).join('')||'<p class="empty">暂无提问记录</p>'
 $('#clear').style.visibility=historyItems.length?'visible':'hidden'
 draw()
}
function go(n){
 page=n;seq++;window.scrollTo(0,0);document.body.classList.remove('open')
 $('#pageTitle').textContent=nav[n][1];sidebar()
 if(n===0) home()
 if(n===1) browse()
 if(n===2) practice()
 if(n===3) review()
 if(n===4) lab()
 draw()
}
function choice(id,label,ico,entries){
 return `<label class="choice">${icon(ico)}<span>${esc(entries[0][1])}</span>${icon('chevron-down')}<select aria-label="${label}" id="${id}" onchange="this.parentNode.querySelector('span').textContent=this.selectedOptions[0].text">${entries.map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('')}</select></label>`
}
function home(){
 view.innerHTML=`<div class="hero"><img src="/mascot.svg" alt=""><h1>今天想学点什么？</h1><p>从你的 408 笔记中查找答案，回溯知识来源</p></div>
 <form class="ask"><textarea aria-label="问题" maxlength="300" placeholder="输入你的问题，例如：为什么 FIFO 会出现 Belady 异常？"></textarea>
 <div class="tools">${choice('subject','科目','layers',[['','全部科目'],...subjects.map(s=>[s,s])])}
 ${choice('mode','检索方式','scan-search',Object.entries(modes).filter(([k])=>library.dense||k==='bm25'))}
 <button class="send" title="发送问题 (Enter)" aria-label="发送问题">${icon('arrow-up')}</button></div></form>
 <section id="below"></section>`
 $('.ask').onsubmit=e=>{e.preventDefault();ask()}
 $('textarea').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();ask()}}
 suggest()
}
function suggest(){
 $('#below').innerHTML=`<div class="row suggestions"><h2>${icon('sparkles')}试试这些问题</h2><button class="link" onclick="group=(group+1)%examples.length;suggest()">${icon('refresh-cw')}换一组</button></div><div class="grid">${examples[group].map((q,i)=>`<button class="example s${i}" onclick="sample(${i})"><span class="symbol">${icon(subjectsIcons[i])}</span><span><small>${subjects[i]}</small>${q}</span>${icon('arrow-up-right')}</button>`).join('')}</div>`
 draw()
}
function selectValue(id,v){
 $(id).value=v;$(id).dispatchEvent(new Event('change'))
}
function sample(i){
 selectValue('#subject',subjects[i]);$('textarea').value=examples[group][i];ask()
}
function replay(i){
 const item=historyItems[i];go(0);$('textarea').value=item.question;selectValue('#subject',item.subject)
 selectValue('#mode',library.dense?item.mode:'bm25');ask()
}
function tag(p){
 return `<div class="row"><span class="tag s${subjects.indexOf(p.subject)}">${p.subject}</span><span class="source">${esc(p.source)}</span></div>`
}
async function ask(){
 const question=$('textarea').value.trim(),subject=$('#subject').value,mode=$('#mode').value
 if(!question){notice('先输入一个问题吧');$('textarea').focus();return}
 const id=++seq
 $('.hero').hidden=true;$('.send').disabled=true
 $('#below').innerHTML='<section class="section"><p>正在查找相关笔记…</p></section>'
 try{
  const result=await api('/api/search',{question,subject,mode})
  if(id!==seq)return
  historyItems=[{question,subject,mode},...historyItems.filter(h=>h.question!==question)].slice(0,25)
  save('history',historyItems);sidebar()
  let html=`<div id="hits"><div class="row"><span class="sub">${modes[mode]} · ${result.hits.length} 个片段 · ${result.ms} ms</span><button class="link" onclick="go(0)">${icon('plus')}新提问</button></div>`
  if(!result.hits.length)html+='<section class="card"><h2>没有找到足够相关的笔记</h2><p>试试切换到全部科目、换一个专业术语，或导入包含该知识点的笔记。</p></section>'
  if(result.answer)html+='<section class="card"><h2>本地模型回答</h2><p>'+esc(result.answer)+'</p></section>'
  if(result.error)html+='<p class="sub">'+esc(result.error)+'</p>'
  html+=result.hits.map((p,i)=>`<article class="card">${tag(p)}<h2>[${i+1}] ${esc(p.title)}</h2><p>${esc(p.body)}</p><br><div class="row"><span class="source">${p.title.startsWith("FIFO")?simButton:"笔记原文"}</span><button class="link" onclick="go(2);practice(${subjects.indexOf(p.subject)})">同科练习 ${icon('arrow-right')}</button></div></article>`).join('')
  $('#below').innerHTML=html+'</div>';draw()
 }catch(e){if(id===seq)$('#below').innerHTML='<div class="card">'+esc(e.message)+'</div>'}
 finally{if(id===seq)$('.send').disabled=false}
}
function filters(index,fn){
 return '<div class="filters">'+['全部科目',...subjects].map((s,i)=>`<button class="${i-1===index?'chosen':''}" onclick="${fn}(${i-1})">${s}</button>`).join('')+'</div>'
}
function browse(index=-1){
 view.innerHTML='<div class="section"><h1>知识库</h1><p>按科目浏览内置笔记和你导入的资料。</p><input aria-label="搜索笔记" placeholder="搜索标题、文件名或笔记内容">'+filters(index,'browse')+'<div id="docs"></div></div>'
 const render=()=>{
  const key=$('#view input').value.toLowerCase()
  $('#docs').innerHTML=library.items.filter(p=>(index<0||p.subject===subjects[index])&&(p.title+p.source+p.body).toLowerCase().includes(key)).map(p=>`<details class="card"><summary>${esc(p.title)}</summary><br>${tag(p)}<p>${esc(p.body)}</p>${p.title.startsWith("FIFO")?simButton:""}</details>`).join('')||'<p>没有匹配的笔记。</p>'
 }
 $('#view input').oninput=render;render()
}

function practice(index=-1,ids=null,pos=0,total=0){
 const wrong=ids!==null&&page===3
 if(!ids) ids=quiz.map((q,i)=>i).filter(i=>index<0||quiz[i][0]===index)
 view.innerHTML='<div class="section"><h1>'+(wrong?'错题重练':'专项练习')+'</h1>'+(wrong?'':filters(index,'practice'))+'<div id="task"></div></div>'
 if(pos===ids.length){
  $('#task').innerHTML=`<div class="card"><h2>本轮答对 ${total} / ${pos} 题</h2><p>答错的题已保存到错题本。</p><br><button class="primary" onclick="go(3)">查看错题本</button></div>`
  return
 }
 const id=ids[pos], [s,title,opts,answer,explain,key]=quiz[id]
 $('#task').innerHTML=`<div class="card"><div class="row"><span class="tag s${s}">${subjects[s]}</span><span class="sub">单选题 · ${pos+1} / ${ids.length}</span></div><h2>${title}</h2>${opts.map((v,i)=>'<button class="option">'+('ABCD'[i])+'　'+v+'</button>').join('')}<div id="feedback"></div></div>`
 const buttons=[...document.querySelectorAll('.option')]
 buttons.forEach((b,i)=>b.onclick=()=>{
  const ok=i===answer
  buttons.forEach(v=>v.disabled=true);buttons[answer].classList.add('right')
  if(!ok){b.classList.add('wrong');if(!mistakes.includes(id))mistakes.unshift(id)}
  else if(wrong)mistakes=mistakes.filter(n=>n!==id)
  save('mistakes',mistakes);sidebar()
  const ref=library.items.find(p=>p.source===subjects[s]+'.md'&&p.title.startsWith(key))
  $('#feedback').innerHTML=`<strong>${ok?'回答正确'+(wrong?'，已从错题本移出':''):'回答错误，已加入错题本'}</strong><p>${explain}</p><div class="row"><button class="link" id="ref">查看对应笔记</button><button class="primary" id="next">${pos===ids.length-1?'查看结果':'下一题'}</button></div>`
  $('#ref').onclick=()=>popup(ref.title,'<p>'+esc(ref.body)+'</p>')
  $('#next').onclick=()=>practice(index,ids,pos+1,total+Number(ok))
 })
}
function review(){
 view.innerHTML=`<div class="section"><div class="row"><h1>错题本</h1>${mistakes.length?'<button id="retry" class="primary">全部重练</button>':''}</div><p>共 ${mistakes.length} 道待复习 · 重练答对后自动移出</p>${mistakes.map(i=>`<button class="card result" onclick="practice(-1,[${i}])"><span class="tag s${quiz[i][0]}">${subjects[quiz[i][0]]}</span><p>${quiz[i][1]}</p></button>`).join('')||'<div class="card"><h2>暂时没有错题</h2><p>完成专项练习后，答错的题目会出现在这里。</p><br><button class="secondary" onclick="go(2)">开始练习</button></div>'}</div>`
 if($('#retry'))$('#retry').onclick=()=>practice(-1,[...mistakes])
}
$('#toggle').onclick=()=>document.body.classList.toggle(innerWidth<=800?'open':'closed')
$('#veil').onclick=()=>document.body.classList.remove('open')
$('#clear').onclick=()=>{
 if(confirm('清空此浏览器中的全部提问记录？')){historyItems=[];save('history',[]);sidebar()}
}
$('#help').onclick=()=>popup('使用说明',`
 <p><b>知识问答</b>　Enter 提交，Shift + Enter 换行。默认展示笔记原文，相关度排序可能有误，请核对出处。</p>
 <p><b>检索方式</b>　关键词检索匹配术语，向量检索查找语义相近的片段，混合检索合并两种排名。</p>
 <p><b>本机状态</b>　${library.dense?'BGE 向量模型已加载':'向量模型未加载，可用关键词检索'}。${library.model?'已配置生成模型 '+esc(library.model):'未配置生成模型，详见 README。'}</p>
 <p>导入的笔记保存在本机数据库。最近提问和错题保存在当前浏览器。专项练习来自内置题库，导入笔记不会自动出题。</p>`)
$('#upload').onclick=()=>{
 popup('导入笔记',`<form id="add"><label>所属科目<select>${subjects.map(s=>'<option>'+s+'</option>').join('')}</select></label>
 <label>选择笔记<input required type="file" accept=".md,.txt"></label><p>支持 UTF-8 编码的 Markdown 或 TXT 文件，最多 6 万字。按标题和正文长度自动切分。</p>
 <p role="alert" id="error" style="color:#b34334"></p><button class="primary">导入本地知识库</button></form>`)
 $('#add').onsubmit=async e=>{
  e.preventDefault()
  const f=$('#add input').files[0],btn=$('#add button'),error=$('#error')
  btn.disabled=true
  try{
   if(f.size>240000)throw Error('文件过大，请拆分后再导入')
   const content=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer())
   if(!content.trim()||content.length>60000)throw Error('请选择 1 至 60000 字的笔记')
   const r=await api('/api/notes',{subject:$('#add select').value,filename:f.name,content})
   await reload();modal.close();go(1);notice('成功导入 '+r.count+' 个笔记片段')
  }catch(e){error.textContent=e.message}finally{btn.disabled=false}
 }
}
Promise.all([reload(),api('/quiz.json')]).then(([,q])=>{quiz=q;go(0)}).catch(e=>{
 view.innerHTML='<div class="card">启动失败，请刷新或重启本地服务。'+esc(e.message)+'</div>'
})

