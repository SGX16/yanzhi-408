// 同一问题和笔记集，只改变检索方法。标注目标片段后再看排名。
function lab(){
  const cases=[
    ["散列冲突可以怎么处理", "哈希表"],
    ["TCP 连接只握两次手行不行", "TCP 建立"],
    ["同一个程序中多个执行单元共享哪些资源", "进程和线程"],
    ["为什么多分配内存反而缺页更多", "FIFO"]
  ]
  view.innerHTML=`<div class="section"><h1>检索实验</h1>
    <p>先选出你认为正确的笔记，再比较同一问题在三种检索方式下的排名。</p>
    <form class="card">
    <label>测试问题<input id="labQuery" maxlength="300" required></label>
    <div class="filters">${cases.map((_,i)=>'<button type="button">样例 '+(i+1)+'</button>').join('')}</div>
    <label>目标笔记<select id="target">${library.items.map((p,i)=>'<option value="'+i+'">'+p.subject+' · '+esc(p.source)+' · '+esc(p.title)+'</option>').join('')}</select></label>
    <p id="excerpt"></p><button class="primary" id="compare">开始对比</button></form>
    <div id="rankings"></div></div>`
  const target=$('#target'), query=$('#labQuery'), button=$('#compare'), out=$('#rankings')
  const preview=()=>{
    const text=library.items[target.value].body
    $('#excerpt').textContent=text.slice(0,78)+(text.length>78?'…':'')
    out.replaceChildren()
  }
  const buttons=[...document.querySelectorAll('#view .filters button')]
  buttons.forEach((btn,i)=>btn.onclick=()=>{
    const [q,key]=cases[i]
    query.value=q
    target.value=library.items.findIndex(p=>p.title.startsWith(key))
    preview()
    buttons.forEach(b=>b.classList.toggle('chosen',b===btn))
  })
  buttons[0].click()
  $('#view form').oninput=()=>{
    buttons.forEach(b=>b.classList.remove('chosen'))
    preview()
  }
  if(!library.dense){
    button.disabled=true;out.textContent='向量模型未加载。请按 README 的说明下载模型并重启。'
  }
  $('#view form').onsubmit=async e=>{
    e.preventDefault()
    const question=query.value.trim(), chosen=library.items[target.value]
    if(!question){notice('请填写问题');return}
    button.disabled=true;button.textContent='检索中…'
    const names=['bm25','dense','hybrid']
    const explain=['按关键词匹配，适合明确术语。','按语义相似程度匹配，适合换种说法提问。','用倒数排名融合合并两份候选列表。']
    try{
      const results=await Promise.all(names.map(mode=>api('/api/search',{question,mode,retrieve_only:true})))
      if(query.value.trim()!==question||library.items[target.value]!==chosen)return
      out.innerHTML=results.map(({hits},i)=>{
        const isTarget=p=>p.source===chosen.source&&p.subject===chosen.subject&&p.title===chosen.title&&p.body===chosen.body
        const rank=hits.findIndex(isTarget)+1
        return `<article class="card"><div class="row"><h2>${modes[names[i]]}</h2><span class="tag ${rank?'s2':'s3'}">${rank?'第 '+rank+' 名':'前 4 未命中'}</span></div><div class="sub">${explain[i]}</div>
         ${hits.map((p,j)=>`<details style="margin-top:12px"><summary style="color:${isTarget(p)?'#088273':'#536481'}">${j+1}. ${esc(p.title)}</summary><p>${esc(p.body)}</p></details>`).join('')||'<p>没有相关片段</p>'}</article>`
      }).join('')
      out.scrollIntoView({behavior:'smooth',block:'start'})
    }catch(e){out.textContent=e.message}
    finally{button.disabled=false;button.textContent='开始对比'}
  }
}
