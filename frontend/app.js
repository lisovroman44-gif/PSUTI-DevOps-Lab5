const form = document.querySelector('form')
const {start,end,step} = form.elements
const info = document.querySelector('[role=status]')
const results = document.querySelector('#results')
const iso = d => d.toISOString().slice(0,10)
const shift = (date,n) => iso(new Date(Date.parse(date)+n*86400000))
const label = date => date.split('-').reverse().join('.')
const amount = (x,i) => x.toLocaleString('ru-RU') + (i?' ₽':'')
const fields = ['reservation_count','revenue_rub']

function chart(rows,key,i){
  const card = document.querySelectorAll('article')[i]
  const values = rows.map(r=>Number(r[key]))
  const max = Math.max(1,...values)
  card.querySelector('strong').textContent = amount(values.reduce((a,b)=>a+b,0),i)
  const plot = card.querySelector('.plot')
  plot.innerHTML = '<div><div class="bars"></div><div class="axis"></div></div>'
  plot.firstChild.style.minWidth = rows.length*6+'px'
  const axis = plot.querySelector('.axis')
  values.forEach((value,j)=>{
    const bar = document.createElement('div')
    bar.className = 'bar'
    bar.title = rows[j].period+' — '+amount(value,i)
    const fill = document.createElement('b')
    fill.style.height = value/max*100+'%'
    bar.append(fill)
    plot.querySelector('.bars').append(bar)
    if(j===0 || j===values.length-1 || (values.length>4 && j===Math.floor(values.length/2))){
      const tick = document.createElement('span')
      tick.textContent = label(rows[j].group_key)
      axis.append(tick)
    }
  })
}
let request
form.oninput = () => {
  request?.abort()
  results.hidden = true
  info.textContent = 'Нажмите «Показать», чтобы обновить данные.'
}
async function load(){
  request?.abort()
  results.hidden = true
  if(start.value>end.value){
    info.textContent = 'Начало периода должно быть не позже конца.'
    return
  }
  request = new AbortController()
  info.textContent = 'Загружаем данные…'
  try{
    const query = new URLSearchParams({
      booked_from:start.value+'T00:00:00+03:00',
      booked_to:shift(end.value,1)+'T00:00:00+03:00',
      group_by:step.value,metrics:fields.join(',')
    })
    const response = await fetch('/api/v1/analytics/reservations?'+query,{signal:request.signal})
    if(!response.ok) throw Error(response.status)
    const {data} = await response.json()
    if(!data.some(row=>row.reservation_count>0)){
      info.textContent = 'За этот период подтверждённых бронирований нет.'
      return
    }
    const rows = []
    const byDate = new Map(data.map(r=>[r.group_key,r]))
    let date = start.value
    if(step.value==='week') date = shift(date,-((new Date(date).getUTCDay()+6)%7))
    if(step.value==='month') date = date.slice(0,8)+'01'
    while(date<=end.value){
      const next = step.value==='month' ? shift(date,32).slice(0,8)+'01' : shift(date,step.value==='week'?7:1)
      const first = date<start.value?start.value:date
      const last = next>end.value?end.value:shift(next,-1)
      rows.push({period:label(first)+(first===last?'':' – '+label(last)),
        reservation_count:0,revenue_rub:0,...byDate.get(date),group_key:first})
      date = next
    }
    fields.forEach((key,i)=>chart(rows,key,i))
    const table = document.querySelector('tbody')
    table.replaceChildren()
    for(const row of rows){
      const tr = table.insertRow()
      tr.insertCell().textContent = row.period
      fields.forEach((key,i)=>tr.insertCell().textContent = amount(row[key],i))
    }
    info.textContent = ''
    results.hidden = false
  }catch(error){
    if(error.name!=='AbortError') info.textContent = 'Не удалось получить данные. Проверьте даты и нажмите «Показать» ещё раз после запуска сервера.'
  }
}
form.onsubmit = event=>{event.preventDefault();load()}
start.value = '2027-02-01'
end.value = '2027-03-01'
load()
