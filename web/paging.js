// table[i] 表示访问第 i 个页面后的物理页框。order 单独维护淘汰顺序。
function simulate(pages, capacity, policy) {
  const frames = Array(capacity).fill(null)
  const order = []
  let faults = 0
  return pages.map(page => {
    const hit = order.includes(page)
    let removed = null
    if (!hit) {
      faults++
      if (order.length === capacity) removed = order.shift()
      frames[frames.indexOf(removed)] = page
      order.push(page)
    } else if (policy === 'LRU') {
      order.splice(order.indexOf(page), 1)
      order.push(page)
    }
    return {page, hit, removed, faults, frames: [...frames]}
  })
}

function paging() {
  popup('页面置换实验', `<label>访问序列（用空格或逗号分隔）
    <input id="pages" value="1 2 3 4 1 2 5 1 2 3 4 5"></label>
    <p id="comparison"></p><div id="tables"></div>
    <div class="row" style="margin:20px 0 0"><button class="outline" id="prevStep">上一步</button>
    <b id="step"></b><button class="secondary" id="nextStep">下一步</button></div>
    <p>绿色表示命中，橙色表示缺页。FIFO 命中后不改变淘汰顺序，LRU 则把命中页记为最近使用。</p>`)
  let pos = 0
  function render() {
    const pages = $('#pages').value.trim().split(/[ ,，]+/)
    const invalid = pages.length>40 || pages.some(p=>!/^\d{1,3}$/.test(p))
    $('#prevStep').disabled=invalid || pos===0
    $('#nextStep').disabled=invalid || pos===pages.length-1
    if(invalid){
      $('#comparison').textContent='请输入 1 至 40 个页号，每个页号为 0 至 999 的整数。'
      $('#tables').innerHTML=$('#step').textContent=''
      return
    }
    const runs=['FIFO','LRU'].flatMap(name=>[3,4].map(n=>({name,n,rows:simulate(pages.map(Number),n,name)})))
    const totals = runs.map(r=>r.rows.at(-1).faults)
    $('#comparison').textContent=`全程缺页次数（3 → 4 页框）　FIFO ${totals[0]} → ${totals[1]}，LRU ${totals[2]} → ${totals[3]}。`+(totals[1]>totals[0]?'FIFO 出现 Belady 异常。':'')
    $('#step').textContent=`${pos+1} / ${pages.length} · 访问 ${pages[pos]}`
    $('#tables').innerHTML=runs.map(({name,n,rows})=>{
      const state=rows[pos]
      return `<div class="frame"><div class="row"><b>${name} · ${n} 个页框</b><span>累计缺页 ${state.faults} 次</span></div>
        <div class="row"><div>${state.frames.map(p=>'<span class="'+(p===state.page?(state.hit?'found':'miss'):'')+'">'+(p??'–')+'</span>').join('')}</div>
        ${state.hit?'命中':state.removed===null?'装入空页框':'淘汰 '+state.removed}</div></div>`
    }).join('')
  }
  $('#pages').oninput=()=>{pos=0;render()}
  $('#prevStep').onclick=()=>{pos--;render()}
  $('#nextStep').onclick=()=>{pos++;render()}
  render()
}
