'use strict'
const $=id=>document.getElementById(id),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const branches=['Cơ sở chính','Phân hiệu 1','Phân hiệu 2','Phân hiệu 3','Phân hiệu 4'],relations=['Bản thân là chủ cơ sở','Vợ/chồng','Cha/mẹ','Anh/chị/em ruột','Không có quan hệ','Khác']
const statusMap={CHO_DUYET:'Chờ duyệt',DUYET_HOP_LE:'Hợp lệ',YEU_CAU_GIAI_TRINH:'Yêu cầu giải trình'}
const profile={TenGV:'Họ tên',PhanHieu:'Phân hiệu',ToChuyenMon:'Tổ chuyên môn',MonChinhKhoa:'Môn chính khóa',LopChinhKhoa:'Lớp chính khóa'}
const site={TenCoSo:'Tên cơ sở',MaSoGPKD:'Mã số GPKD',DiaChiCoSo:'Địa chỉ',TenChuCoSo:'Chủ cơ sở đứng tên đăng ký',SDTCoSo:'Số điện thoại',MoiQuanHeChuCoSo:'Quan hệ với chủ cơ sở',HinhThucHoc:'Hình thức học'}
const course={MonDayThem:'Môn dạy thêm',SoLuongLop:'Số lớp',LichDay:'Lịch dạy (ngày, giờ, lớp)',CoThuKinhPhi:'Có thu kinh phí',CachThu:'Cách thu',MucThu:'Mức thu (đồng/HS)'}
const proof={URLDonTuNguyen:'Đơn xin học tự nguyện',URLPhuLuc3:'Báo cáo Phụ lục 3 · Mẫu số 03'}
const review={NgayGui:'Ngày gửi',NgayDuyet:'Ngày xử lý',NguoiDuyet:'Người xử lý',LyDoGiaiTrinh:'Lý do yêu cầu giải trình'}
let token=sessionStorage.nt||'',u,list=[],visible=[],timer,working=false,mode=0
const drawer=$('drawer'),body=$('body')
function toast(msg){
 const t=$('toast')
 ;(drawer.open?drawer:document.body).append(t)
 t.textContent=msg;t.hidden=false;clearTimeout(timer);timer=setTimeout(()=>t.hidden=true,4600)
}
async function run(fn){
 if(working)return
 working=true
 const busy=$('busy')
 ;(drawer.open?drawer:document.body).append(busy)
 busy.hidden=false
 try{await fn()}catch(e){
  if(e.message==='Phiên đã hết hạn')clearSession()
  toast(e.message)
 }finally{working=false;busy.hidden=true}
}
async function api(action,data={}){
 if(!API_URL)throw Error('Cần đặt API_URL trong config.js')
 const res=await fetch(API_URL,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({...data,token,action})})
 if(!res.ok)throw Error('Lỗi kết nối máy chủ '+res.status)
 const result=await res.json()
 if(!result.ok)throw Error(result.error)
 return result.data
}
function clearSession(){
 mode=0;document.getElementById('search').value='';sessionStorage.removeItem('nt');token='';u=null;list=[];visible=[]
 drawer.close();body.replaceChildren();$('results').replaceChildren()
 $('login').hidden=false;$('home').hidden=$('logout').hidden=true;$('who').textContent=''
}
$('auth').onsubmit=e=>{
 e.preventDefault()
 run(async()=>{
  token=await api('login',Object.fromEntries(new FormData(e.target)))
  localStorage.ntName=$('remember').checked?e.target.elements.username.value:''
  $('pw').type='password';$('eye').setAttribute('aria-label','Hiện mật khẩu')
  sessionStorage.nt=token;e.target.reset();restoreName();await refresh()
 })
}
$('logout').onclick=()=>run(async()=>{try{await api('logout')}finally{clearSession()}})
const opts=(a,v)=>a.map(x=>'<option '+(x===v?'selected':'')+'>'+esc(x)+'</option>').join('')
const filterKeys=['PhanHieu','ToChuyenMon','MoiQuanHeChuCoSo','CoThuKinhPhi','TrangThaiDuyet']
async function refresh(){
 const prev=u?filters():[]
 const data=await api('list')
 ;({u,list}=data)
 $('create').disabled=!data.feePeriods
 if(!data.feePeriods)toast('Cần cập nhật Apps Script để khai báo theo tháng.')
 $('who').textContent=u.HoTen+'\n'+({ADMIN:'Hiệu trưởng',QUAN_LY_PHAN_HIEU:'Phó Hiệu trưởng',GIAO_VIEN:'Giáo viên'})[u.Role]
 $('login').hidden=true;$('home').hidden=$('logout').hidden=false
 const groups=[branches,[...new Set(list.map(x=>x.ToChuyenMon))],relations,['Có thu','Miễn phí'],[...Object.values(statusMap),'Cảnh báo']]
 $('filters').innerHTML=groups.map((a,i)=>'<label>'+['Cơ sở / Phân hiệu','Tổ chuyên môn','Quan hệ với chủ','Kinh phí','Trạng thái'][i]+'<select '+(!i&&u.Role!=='ADMIN'?'disabled':'')+'><option value="">Tất cả</option>'+opts(a,!i&&u.Role!=='ADMIN'?u.PhanHieu:prev[i])+'</select></label>').join('')
 render()
}
function filters(){return Array.from($('filters').querySelectorAll('select'),s=>s.value)}
function fee(r){return r.CoThuKinhPhi==='Có'?'Có thu':'Miễn phí'}
const fold=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replaceAll('đ','d')
function badge(r,compact=false){
 return '<span class="badge '+(r.TrangThaiDuyet==='DUYET_HOP_LE'?'green':r.TrangThaiDuyet==='CHO_DUYET'?'amber':'')+'">'+esc(statusMap[r.TrangThaiDuyet])+'</span>'+(compact&&r.ChiTietCanhBao?'<span class="alertMini" title="'+esc(r.ChiTietCanhBao)+'" aria-label="'+esc(r.ChiTietCanhBao)+'">⚠ Cảnh báo</span>':r.ChiTietCanhBao?'<span class="badge red">'+esc(r.ChiTietCanhBao)+'</span>':'')
}
function render(){
 const f=filters(),q=fold($('search').value.trim())
 document.querySelectorAll('#menu button').forEach(b=>b.classList.toggle('current',b.dataset.status===f[4]))
 const group=list.filter(r=>fold(r.TenGV+' '+r.TenCoSo).includes(q)&&f.slice(0,4).every((v,i)=>!v||v===(i===3?fee(r):r[filterKeys[i]])))
 const valid=r=>r.TrangThaiDuyet==='DUYET_HOP_LE',warn=r=>!!r.ChiTietCanhBao
 const totals=[new Set(group.map(r=>r.MaGV)).size,new Set(group.map(r=>r.MaSoGPKD)).size,group.filter(valid).length,group.filter(warn).length]
 $('stats').innerHTML=['Tổng GV dạy thêm','Cơ sở liên kết','Hồ sơ hợp lệ','Cảnh báo'].map((s,i)=>`<button data-k="${i}" class="${mode===i?'active':''}"><span class="icon"><i data-lucide="${['users','building-2','circle-check','triangle-alert'][i]}"></i></span><span>${s}<b>${totals[i]}</b></span></button>`).join('')
 window.lucide?.createIcons()
 visible=group.filter(r=>!f[4]||(f[4]==='Cảnh báo'?warn(r):statusMap[r.TrangThaiDuyet]===f[4]))
 if(mode===1)visible.sort((a,b)=>a.TenCoSo.localeCompare(b.TenCoSo,'vi'))
 $('count').textContent=visible.length
 $('results').innerHTML=visible.length?`<table><thead><tr>${['STT','Giáo viên & Phân hiệu','Cơ sở đào tạo','Lớp & Lịch dạy','Kinh phí','Trạng thái','Thao tác'].map(t=>'<th>'+t+'</th>').join('')}</tr></thead><tbody>${visible.map((r,i)=>`<tr><td>${i+1}</td><td><b>${esc(r.TenGV)}</b><small>${esc(r.PhanHieu)}</small></td><td>${esc(r.TenCoSo)}</td><td>${esc(r.SoLuongLop)} lớp · ${esc(r.MonDayThem)}<small>${esc(r.LichDay)}</small></td><td class="${r.CoThuKinhPhi==='Có'?'paid':'free'}">${fee(r)}${r.CoThuKinhPhi==='Có'?'<small>'+Number(r.MucThu).toLocaleString('vi-VN')+' ₫/'+(r.CachThu==='Theo tháng'?'tháng':'buổi')+'</small>':''}</td><td>${badge(r,true)}</td><td><button data-i="${i}">Chi tiết</button></td></tr>`).join('')}</tbody></table>`:'<article>Không có hồ sơ phù hợp.</article>'
}
$('stats').onclick=e=>{
 const b=e.target.closest('button');if(!b)return
 mode=Number(b.dataset.k)
 $('filters').querySelectorAll('select')[4].value=['','','Hợp lệ','Cảnh báo'][mode];render()
}
$('filters').onchange=()=>{mode=-1;render()}
$('search').oninput=render
$('reset').onclick=()=>{
 $('filters').querySelectorAll('select:not(:disabled)').forEach(x=>x.value='')
 $('search').value='';mode=0;render()
}
$('excel').onclick=()=>{
 if(!window.XLSX||!visible.length)return toast('Kiểm tra kết nối SheetJS và dữ liệu cần xuất')
 const labels={MaHoSo:'Mã hồ sơ',MaGV:'Mã GV',...profile,...site,...course,...proof,SoHSTrung:'Số HS trùng',ChiTietCanhBao:'Cảnh báo',TrangThaiDuyet:'Trạng thái',...review}
 const book=XLSX.utils.book_new()
 const data=visible.map(r=>Object.fromEntries(Object.entries(labels).map(([k,l])=>[l,k==='TrangThaiDuyet'?statusMap[r[k]]:r[k]])))
 XLSX.utils.book_append_sheet(book,XLSX.utils.json_to_sheet(data),'Hồ sơ')
 XLSX.writeFile(book,'Nui-Thanh.xlsx')
}
drawer.oncancel=e=>{if(working)e.preventDefault()}
$('close').onclick=()=>{if(!working)drawer.close()}
function openPanel(title){
 $('title').textContent=title
 if(!drawer.open)drawer.showModal()
}
const info=(obj,r)=>'<dl>'+Object.entries(obj).map(([k,l])=>'<dt>'+l+'</dt><dd>'+esc(r[k]||'—')+'</dd>').join('')+'</dl>'
const version=r=>[r.NgayGui,r.NgayDuyet,r.TrangThaiDuyet].join('|')
async function done(message){
 drawer.close();body.replaceChildren();try{await refresh();toast(message)}catch(e){toast(message+'. Vui lòng tải lại danh sách.')}
}
$('results').onclick=e=>{
 const b=e.target.closest('button')
 if(b)run(async()=>detail(await api('detail',{id:visible[b.dataset.i].MaHoSo})))
}
function detail(r,t=0){
 openPanel(r.TenGV)
 const owner=u.MaGV===r.MaGV,editable=owner&&r.TrangThaiDuyet!=='DUYET_HOP_LE',manager=!owner&&u.Role!=='GIAO_VIEN'
 const payload={id:r.MaHoSo,version:version(r)}
 const tabs=['Hồ sơ & Cơ sở','Học sinh & Lịch dạy','Minh chứng & Phê duyệt']
 const students=r.students.map(x=>{
  const hit=String(x.LaTrungChinhKhoa).toLowerCase()==='true'
  return `<tr class="${hit?'red':''}"><td>${esc(x.HoTenHS)}</td><td>${esc(x.LopChinhKhoaHS)} ${hit?'· Trùng chính khóa':''}</td><td>${esc(x.PhanHieuHS)}</td></tr>`
 }).join('')
 const links=Object.entries(proof).map(([k,l])=>/^https:\/\/drive\.google\.com\//.test(r[k])?`<a target="_blank" rel="noopener noreferrer" href="${esc(r[k])}">${l} ↗</a>`:'<p>'+l+' · Chưa có tệp</p>').join('')
 body.innerHTML=`<nav class="bar">${tabs.map((l,i)=>`<button type="button" class="${i===t?'active':''}">${l}</button>`).join('')}</nav>
 <article>${badge(r)}${[info({...profile,...site},r),info(course,r)+'<table><thead><tr><th>Học sinh</th><th>Lớp</th><th>Phân hiệu</th></tr></thead><tbody>'+students+'</tbody></table>',links+info(review,r)+'<textarea hidden id="reason" placeholder="Nhập lý do yêu cầu giải trình"></textarea>'][t]}</article>
 <footer class="bar">${editable?'<button type="button" id="del" class="red">Xóa</button><button type="button" class="primary" id="edit">Sửa hồ sơ</button>':''}${manager&&t===2?'<button type="button" id="ask">Yêu cầu giải trình</button><button type="button" class="primary" id="approve">Duyệt hợp lệ</button>':''}</footer>`
 body.onsubmit=e=>e.preventDefault()
 body.querySelectorAll('nav button').forEach((b,i)=>b.onclick=()=>detail(r,i))
 if(editable){
  $('edit').onclick=()=>wizard(r)
  $('del').onclick=()=>{if(confirm('Xóa hồ sơ và danh sách học sinh?'))run(async()=>{await api('delete',payload);await done('Đã xóa hồ sơ')})}
 }
 if(manager&&t===2){
  function decide(status,reason){run(async()=>{await api('review',{...payload,status,reason});await done('Đã cập nhật kết quả')})}
  $('ask').onclick=()=>{
   const a=$('reason')
   if(a.hidden){a.hidden=false;a.focus();$('ask').textContent='Gửi yêu cầu';return}
   if(!a.value.trim())return toast('Vui lòng nhập lý do')
   decide('YEU_CAU_GIAI_TRINH',a.value)
  }
  $('approve').onclick=()=>{if(!r.ChiTietCanhBao||confirm('Hồ sơ có cảnh báo. Bạn đã kiểm tra và xác nhận hợp lệ?'))decide('DUYET_HOP_LE')}
 }
}

function fileData(f){
 return new Promise((resolve,reject)=>{
  if(f.size>3145728)return reject(Error('Mỗi tệp tối đa 3 MB'))
  const reader=new FileReader()
  reader.onload=()=>resolve(reader.result)
  reader.onerror=()=>reject(Error('Không đọc được tệp'))
  reader.readAsDataURL(f)
 })
}
function wizard(r={}){
 if($('create').disabled)return toast('Cần cập nhật Apps Script trước khi sửa hồ sơ.')
 let step=0
 const choices={CachThu:['Theo tháng','Theo buổi'],MoiQuanHeChuCoSo:relations,HinhThucHoc:['Trực tiếp','Trực tuyến','Kết hợp'],CoThuKinhPhi:['Có','Không']}
 function inputs(obj){
  return '<div class="grid">'+Object.entries(obj).map(([k,l])=>{
   if(k==='LichDay')return '<div class="planner"><input type="hidden" name="LichDay"><b>Lịch dạy hằng tuần</b><p>Chọn các ngày có cùng giờ học và lớp. Bỏ tích ngày không dạy.</p><div id="slots"></div><button type="button" id="addSlot">+ Thêm khung giờ</button></div>'
   const attr=' required name="'+k+'"'
   const val=esc(r[k])
   const field=choices[k]?'<select'+attr+'><option value="">Chọn…</option>'+opts(choices[k],k==='CachThu'?(r[k]||'Theo tháng'):r[k])+'</select>':'<input '+(['SoLuongLop','MucThu'].includes(k)?'type="number" min="1" step="1"':'maxlength="2000"')+attr+' value="'+val+'">'
   return '<label>'+l+field+'</label>'
  }).join('')+'</div>'
 }
 body.innerHTML=`<article>
 <section><h3>1. Thông tin chính khóa</h3>${info(profile,{...u,TenGV:u.HoTen})}</section>
 <section><h3>2. Cơ sở dạy thêm</h3>${inputs(site)}<p>Khai quan hệ với người đứng tên đăng ký kinh doanh. Ban giám hiệu sẽ rà soát vai trò quản lý, điều hành khi cần.</p></section>
 <section><h3>3. Lớp học và kinh phí</h3>${inputs(course)}
 <h3>Danh sách học sinh</h3><div id="students"></div><button type="button" id="add">+ Thêm học sinh</button>
 <label>Dán từ Excel hoặc nhập từng dòng (tên, lớp, phân hiệu)<textarea id="paste" placeholder="Nguyễn An, 6A1, Phân hiệu 1"></textarea></label>
 <button id="importRows" type="button">Thêm các dòng đã dán</button><p id="warning" class="red"></p></section>
 <section><h3>4. Minh chứng và cam kết</h3><p>PDF, JPG hoặc PNG · Tối đa 3 MB/tệp. Giữ trống để dùng lại tệp đã có.</p>
 ${Object.entries(proof).map(([k,l])=>`<h3>${l}</h3><input type="file" aria-label="${l}" accept="application/pdf,image/png,image/jpeg" name="${k}" ${r[k]?'':'required'}>`).join('')}
 <h3><input type="checkbox" id="commit" required> <label style="display:inline" for="commit">Tôi cam kết khai đúng thông tin và tuân thủ Thông tư 29/2024/TT-BGDĐT cùng các sửa đổi hiện hành.</label></h3></section>
 </article><footer class="bar"><button type="button" id="prev">Quay lại</button><button class="primary" id="next">Tiếp tục</button></footer>`
 const saveSchedule=setupSchedule(r.LichDay||'')
 const pages=body.querySelectorAll('section'),el=body.elements
 function show(){
  openPanel((r.MaHoSo?'Sửa hồ sơ':'Khai báo mới')+' · '+(step+1)+'/4')
  pages.forEach((p,i)=>{p.hidden=i!==step;p.querySelectorAll('input,textarea,select').forEach(x=>x.disabled=i!==step)})
  $('prev').hidden=!step;$('next').textContent=step===3?'Gửi duyệt':'Tiếp tục'
  body.querySelector('article').scrollTop=0
  update()
 }
 function getRows(){
  return Array.from($('students').children,d=>({HoTenHS:d.children[0].value.trim(),LopChinhKhoaHS:d.children[1].value.trim(),PhanHieuHS:d.children[2].value}))
 }
 function update(){
  const paid=el.CoThuKinhPhi.value==='Có'
  el.CachThu.parentElement.hidden=!paid
  el.CachThu.disabled=!paid||step!==2
  el.MucThu.parentElement.firstChild.nodeValue='Mức thu (đồng/'+(el.CachThu.value==='Theo tháng'?'tháng':'buổi')+'/HS)'
  el.MucThu.parentElement.hidden=!paid
  el.MucThu.disabled=!paid||step!==2
  const norm=s=>s.replace(/\s/g,'').toUpperCase()
  const classes=String(u.LopChinhKhoa).split(',').map(norm)
  const n=getRows().filter(x=>x.LopChinhKhoaHS&&classes.includes(norm(x.LopChinhKhoaHS))&&x.PhanHieuHS===u.PhanHieu).length
  $('warning').textContent=paid&&n?'Cảnh báo trùng HS chính khóa · '+n:''
 }
 function add(x={}){
  const d=document.createElement('div');d.className='student'
  d.innerHTML=`<input required aria-label="Họ tên học sinh" placeholder="Họ tên" value="${esc(x.HoTenHS)}"><input required aria-label="Lớp" placeholder="Lớp" value="${esc(x.LopChinhKhoaHS)}"><select aria-label="Phân hiệu">${opts(branches,x.PhanHieuHS||u.PhanHieu)}</select><button type="button" aria-label="Xóa dòng">×</button>`
  d.lastElementChild.onclick=()=>{d.remove();update()}
  $('students').append(d)
 }
 ;(r.students||[{}]).forEach(add)
 $('add').onclick=()=>add()
 $('importRows').onclick=()=>{
  const a=$('paste').value.trim().split(/\r?\n/).map(line=>line.split(/[,;\t]/).map(v=>v.trim()))
  if(a.some(([n,c,p,...more])=>!n||!c||more.length||(p&&!branches.includes(p))))return toast('Kiểm tra tên, lớp và tên phân hiệu từng dòng')
  if(getRows().length===1&&!getRows()[0].HoTenHS&&!getRows()[0].LopChinhKhoaHS)$('students').replaceChildren()
  a.forEach(([HoTenHS,LopChinhKhoaHS,PhanHieuHS])=>add({HoTenHS,LopChinhKhoaHS,PhanHieuHS}))
  $('paste').value='';update()
 }
 pages[2].oninput=update
 $('prev').onclick=()=>{step--;show()}
 body.onsubmit=e=>{
  e.preventDefault()
  if(step===2&&!saveSchedule())return
  if(step===2&&(!getRows().length||$('paste').value.trim()))return toast('Thêm học sinh và hoàn tất các dòng đã dán')
  if(step<3){step++;show();return}
  run(async()=>{
   const q={id:r.MaHoSo,version:version(r),students:getRows(),commit:$('commit').checked}
   Object.keys({...site,...course}).forEach(k=>q[k]=el[k].value)
   for(const k in proof)if(el[k].files.length)q[k]=await fileData(el[k].files[0])
   await api('save',q);await done('Đã gửi hồ sơ chờ duyệt')
  })
 }
 show()
}
$('create').onclick=()=>wizard()
if(!API_URL)$('notice').textContent='Chưa kết nối Google Sheets. Cấu hình API_URL trong config.js.'
if(token)run(refresh)

function restoreName(){
 $('auth').elements.username.value=localStorage.ntName||''
 $('remember').checked=!!localStorage.ntName
}
restoreName()
$('eye').onclick=()=>{
 const show=$('pw').type==='password'
 $('pw').type=show?'text':'password'
 $('eye').setAttribute('aria-label',show?'Ẩn mật khẩu':'Hiện mật khẩu')
}
$('eye').onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();$('eye').click()}}
$('help').onclick=e=>{e.preventDefault();$('support').showModal()}
$('menu').onclick=e=>{
 const b=e.target.closest('button')
 if(!b)return
 if(!b.dataset.status)return $('reset').click()
 $('filters').querySelectorAll('select')[4].value=b.dataset.status
 mode=['','','Hợp lệ','Cảnh báo'].indexOf(b.dataset.status)
 render()
}

function setupSchedule(previous){
 const slots=$('slots')
 function add(m){
  const row=document.createElement('div')
  row.className='slot'
  const selected=m?m[1].split(', '):[]
  row.innerHTML=`<div class="days">${['T2','T3','T4','T5','T6','T7','CN'].map(d=>`<label><input type="checkbox" value="${d}" ${selected.includes(d)?'checked':''}>${d}</label>`).join('')}</div>
  <div class="slotFields">
  <label>Bắt đầu<input class="start" type="time" required value="${m?.[2]||''}"></label>
  <label>Kết thúc<input class="end" type="time" required value="${m?.[3]||''}"></label>
  <label>Lớp<input class="className" required maxlength="100" placeholder="Ví dụ 6A1" value="${esc(m?.[4])}"></label>
  <button type="button" aria-label="Xóa khung giờ">Xóa</button></div>`
  row.querySelector('button').onclick=()=>row.remove()
  slots.append(row)
 }
 const legacy=[]
 for(const line of previous.split('\n')){
  const m=line.match(/^((?:T[2-7]|CN)(?:, (?:T[2-7]|CN))*) · ([0-2]\d:\d\d) – ([0-2]\d:\d\d) · (.+)$/)
  if(m)add(m)
  else legacy.push(line)
 }
 const old=legacy.join('\n')
 if(old){
  const box=document.createElement('div')
  box.className='slot'
  box.innerHTML='<b>Lịch đã lưu</b><p>'+esc(old)+'</p><label class="bar"><input type="checkbox" checked> Giữ lịch cũ</label>'
  slots.prepend(box)
 }
 if(!previous)add()
 $('addSlot').onclick=()=>{add();slots.lastElementChild.scrollIntoView({block:'nearest'})}
 return ()=>{
  const lines=[]
  for(const row of slots.children){
   const start=row.querySelector('.start')
   if(!start){if(row.querySelector('input').checked)lines.push(old);continue}
   const selected=Array.from(row.querySelectorAll(':checked'),x=>x.value)
   const end=row.querySelector('.end'),name=row.querySelector('.className')
   if(!selected.length){row.querySelector('input').focus();return toast('Chọn ít nhất một ngày cho mỗi khung giờ.')}
   if(end.value<=start.value){end.focus();return toast('Giờ kết thúc phải sau giờ bắt đầu.')}
   if(!name.value.trim()){name.focus();return toast('Nhập tên lớp.')}
   lines.push([selected.join(', '),start.value+' – '+end.value,name.value.trim()].join(' · '))
  }
  const value=lines.join('\n')
  if(!value)return toast('Vui lòng thêm lịch dạy.')
  if(value.length>2000)return toast('Lịch dạy vượt quá 2.000 ký tự.')
  body.elements.LichDay.value=value
  return true
 }
}