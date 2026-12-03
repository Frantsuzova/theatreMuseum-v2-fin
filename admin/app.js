'use strict';
// CMS v19: проверка согласованности точек и GeoJSON; YDB, фотографии по маршрутам/точкам, миниатюры, прогресс и безопасное удаление.
// Для аудио и изображений персонажей пока сохраняются только имена файлов.
const KEY='museum-cms-prototype-v1';
const EVENTS_KEY='museum-cms-events-v1';
const $=s=>document.querySelector(s);
const uid=()=>globalThis.crypto?.randomUUID?.()||('draft-'+Date.now()+'-'+Math.random().toString(36).slice(2));
const escapeHTML=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const routeTemplate=()=>({id:uid(),name:'',shortDescription:'',intro:'',context:'',walkGeoJson:null,walkGeoJsonName:'',audioTitle:'',audioFileName:'',cast:[],points:[],published:false,createdAt:new Date().toISOString()});
const eventTemplate=()=>({id:uid(),title:'',date:'',time:'',venue:'',description:'',url:'',createdAt:new Date().toISOString()});
const pointTemplate=()=>({id:uid(),name:'',modernName:'',address:'',latitude:'',longitude:'',summary:'',audioTitle:'',audioFileName:'',lead:'',history:'',accent:'',quote:'',fact:'',photos:[]});
// Старые локальные черновики не удаляем: только резервный экспорт.
let legacyRoutes=[];
try {const saved=JSON.parse(localStorage.getItem(KEY)||'[]');if(Array.isArray(saved))legacyRoutes=saved;}
catch(e){console.warn('Не удалось прочитать старый локальный архив',e)}
// Текущие редактируемые маршруты живут только в памяти вкладки до сохранения в YDB.
let routes=[];
const savedSnapshots=new Map();
let previewReturnScreen='route',previewPointId=null;
let events=[];try{const raw=JSON.parse(localStorage.getItem(EVENTS_KEY)||'[]');if(Array.isArray(raw))events=raw}catch(e){console.warn('Не удалось прочитать афишу',e)}
let currentEvent=null;
const event=()=>events.find(v=>v.id===currentEvent);
const persistEvents=()=>localStorage.setItem(EVENTS_KEY,JSON.stringify(events));
let currentRoute=null,currentPoint=null,tab='main',screen='home';
let authState='checking';
let authError='';
const SESSION_KEY='museum-cms-session';
let sessionToken=sessionStorage.getItem(SESSION_KEY)||'';
const API_BASE=(window.MUSEUM_CMS_CONFIG?.apiBaseUrl||'').replace(/\/$/,'');
// В полях photos[].key храним ключ Object Storage, а не временный URL загрузки.
const pendingPhotoUploads = new Set();
// Локальный preview не записываем в YDB. Только photo.key является серверной ссылкой.
const photoUploadUi = new WeakMap();
const localPhotoPreviews = new WeakMap();
const previewUrlCache = new Map();
// Очередь очистки создаётся после сохранения YDB; не удаляем использующиеся объекты.
const mediaCleanupQueue = new Set();
const CLEANUP_KEY = 'museum-cms-pending-media-cleanup-v16';
try {
  const saved = JSON.parse(localStorage.getItem(CLEANUP_KEY) || '[]');
  if(Array.isArray(saved))saved.filter(k=>typeof k==='string').forEach(k=>mediaCleanupQueue.add(k));
}catch(e){console.warn('Ошибка чтения очереди очистки медиа',e)}
function rememberMediaCleanup(key){
  if(!key)return;
  mediaCleanupQueue.add(key);
  localStorage.setItem(CLEANUP_KEY,JSON.stringify([...mediaCleanupQueue]));
}
function forgetMediaCleanup(key){
  mediaCleanupQueue.delete(key);
  localStorage.setItem(CLEANUP_KEY,JSON.stringify([...mediaCleanupQueue]));
}
function releaseLocalPhotoPreview(photo){
  const url=localPhotoPreviews.get(photo);
  if(url){URL.revokeObjectURL(url);localPhotoPreviews.delete(photo)}
}
function savedRouteDocument(){
  const r=route();if(!r)return null;
  try {return JSON.parse(savedSnapshots.get(r.id)||'null')}catch{return null}
}
function photoExistsInSavedRoute(photo){
  const doc=savedRouteDocument();
  return !!(photo.key&&doc?.points?.some(p=>p.photos?.some(f=>f.key===photo.key)));
}
function routeMediaKeys(doc){
  const keys=new Set();
  if(doc?.audioMedia?.key)keys.add(doc.audioMedia.key);
  for(const p of doc?.points||[]){
    if(p.audioMedia?.key)keys.add(p.audioMedia.key);
    for(const photo of p.photos||[])if(photo?.key)keys.add(photo.key);
  }
  return keys;
}
function uploadUi(photo){return photoUploadUi.get(photo)||{state:'idle',progress:0}}
function setUploadUi(photo,changes){
  photoUploadUi.set(photo,{...uploadUi(photo),...changes});
  const p=point();if(!p||screen!=='point')return;
  const index=p.photos.indexOf(photo);
  if(index<0)return;
  const container=document.querySelector('[data-photo-card="'+index+'"]');
  if(!container)return;
  const {state,progress,error}=uploadUi(photo);
  const meter=container.querySelector('[data-photo-meter]');
  const status=container.querySelector('[data-photo-status]');
  if(meter){meter.hidden=state!=='uploading';const bar=meter.querySelector('progress');if(bar)bar.value=progress}
  if(status){status.textContent=state==='uploading'?'Загрузка в облако: '+progress+'%':state==='error'?(error||'Ошибка загрузки'):state==='ready'?'Загружено в облако. Сохраните черновик.':''}
}
function authMediaHeaders(){return {'Authorization':'Bearer '+sessionToken,'Accept':'application/json'}}
function mediaPreviewUrl(key){
  const cache=previewUrlCache.get(key);
  if(cache && cache.expires>Date.now())return cache.promise;
  const promise=(async()=>{
    const response=await fetch(API_BASE+'/v1/admin/media/view-url?key='+encodeURIComponent(key),{
      headers:authMediaHeaders(),cache:'no-store'
    });
    if(!response.ok)throw new Error('Миниатюра недоступна (HTTP '+response.status+')');
    const data=await response.json();
    if(typeof data.viewUrl!=='string'||!data.viewUrl.startsWith('https://'))throw new Error('Некорректная ссылка на изображение');
    return data.viewUrl;
  })();
  previewUrlCache.set(key,{promise,expires:Date.now()+210000});
  promise.catch(()=>previewUrlCache.delete(key));
  return promise;
}
async function hydratePhotoPreviews(){
  const p=point();
  for(const element of document.querySelectorAll('[data-photo-thumb]')){
    const key=element.dataset.photoThumb;
    if(!key)continue;
    const photo=element.hasAttribute('data-photo-index')?p?.photos?.[Number(element.dataset.photoIndex)]:null;
    const local=photo&&localPhotoPreviews.get(photo);
    if(local){element.src=local;continue}
    try{
      const url=await mediaPreviewUrl(key);
      if(element.isConnected && element.dataset.photoThumb===key)element.src=url;
    }catch(error){
      if(element.isConnected){element.alt='Не удалось загрузить миниатюру';element.title=error.message}
    }
  }
}

// Аудио хранится в объекте route/point как audioMedia = {key, fileName, contentType, size}.
// Существующее audioFileName оставляем совместимым с прежними черновиками.
const audioUploadUi=new WeakMap();
const audioLocalUrls=new WeakMap();
function audioOwner(scope){return scope==='point'?point():route()}
function audioSaved(scope){
  const doc=savedRouteDocument();
  const owner=scope==='point'?doc?.points?.find(p=>p.id===currentPoint):doc;
  return !!(owner?.audioMedia?.key && owner.audioMedia.key===audioOwner(scope)?.audioMedia?.key);
}
function audioControl(scope){
  const owner=audioOwner(scope), audio=owner?.audioMedia;
  const ui=owner?audioUploadUi.get(owner):null;
  const busy=owner&&pendingPhotoUploads.has(owner);
  const status=busy?'Загрузка в облако: '+(ui?.progress||0)+'%':ui?.error?ui.error:
    audio?.key?(audioSaved(scope)?'Аудиофайл сохранён в YDB':'Загружено в облако. Сохраните черновик.'):
    owner?.audioFileName?'Прежнее название файла без загрузки в облако: '+owner.audioFileName:'Выберите MP3, M4A или OGG (до 25 МБ).';
  return `<div class="item" data-audio-card="${scope}" style="display:block">
    <div style="font-weight:600;margin-bottom:8px;overflow-wrap:anywhere">${escapeHTML(audio?.fileName||'Аудиофайл не загружен')}</div>
    <label style="display:inline-block;cursor:pointer;border:1px solid #d5c6b8;border-radius:7px;padding:8px 12px">
      ${audio?.key?'Заменить аудиофайл':'Выбрать аудиофайл'}
      <input type="file" accept=".mp3,.m4a,.ogg,audio/mpeg,audio/mp4,audio/ogg" data-audio-file="${scope}" ${busy?'disabled':''} style="position:absolute;width:1px;height:1px;opacity:0">
    </label>
    ${audio?.key?`<button data-action="delete-audio:${scope}" style="margin-left:8px">Удалить аудиофайл</button>`:''}
    <p class="hint" role="status" data-audio-status>${escapeHTML(status)}</p>
    <div data-audio-meter ${busy?'':'hidden'}><progress value="${ui?.progress||0}" max="100" style="width:100%"></progress></div>
    ${audio?.key?`<audio controls preload="none" data-audio-player="${scope}" data-audio-key="${escapeHTML(audio.key)}" style="width:min(100%,500px)"></audio>`:''}
  </div>`;
}
function setAudioUi(owner,state){
  audioUploadUi.set(owner,{...(audioUploadUi.get(owner)||{}),...state});
  const scope=owner===route()?'route':owner===point()?'point':null;
  if(!scope)return;
  const card=document.querySelector('[data-audio-card="'+scope+'"]');
  if(!card)return;
  const progress=card.querySelector('progress');
  if(progress)progress.value=state.progress||0;
  const meter=card.querySelector('[data-audio-meter]');
  if(meter)meter.hidden=state.state!=='uploading';
  const status=card.querySelector('[data-audio-status]');
  if(status)status.textContent=state.error||('Загрузка в облако: '+(state.progress||0)+'%');
}
async function hydrateAudioPlayers(){
  for(const player of document.querySelectorAll('[data-audio-key]')){
    const key=player.dataset.audioKey;
    const scope=player.dataset.audioPlayer;
    const owner=scope==='point'&&screen==='preview'?route()?.points?.find(p=>p.id===previewPointId)||route()?.points?.[0]:audioOwner(scope);
    const local=owner&&audioLocalUrls.get(owner);
    if(local?.key===key){player.src=local.url;continue;}
    try{
      const url=await mediaPreviewUrl(key);
      if(player.isConnected&&player.dataset.audioKey===key)player.src=url;
    }catch(error){if(player.isConnected)player.title='Не удалось получить ссылку: '+error.message}
  }
}
function audioContentType(file){
  const ext=file.name.split('.').pop().toLowerCase();
  const allowed={mp3:'audio/mpeg',m4a:'audio/mp4',ogg:'audio/ogg'};
  return allowed[ext]||null;
}
async function uploadAudio(file,scope,input){
  const owner=audioOwner(scope),r=route();
  if(!owner||!r||pendingPhotoUploads.has(owner))return;
  const contentType=audioContentType(file);
  if(!contentType||file.size<1||file.size>25*1024*1024){
    notice('Выберите MP3, M4A или OGG размером до 25 МБ.');input.value='';return;
  }
  const targetId=scope==='route'?'route':owner.id;
  const oldKey=owner.audioMedia?.key;
  const localUrl=URL.createObjectURL(file);
  pendingPhotoUploads.add(owner);
  input.disabled=true;
  setAudioUi(owner,{state:'uploading',progress:0,error:''});
  try{
    const response=await fetch(API_BASE+'/v1/admin/media/upload-url',{
      method:'POST',cache:'no-store',
      headers:{...authMediaHeaders(),'Content-Type':'application/json'},
      body:JSON.stringify({contentType,size:file.size,routeId:r.id,pointId:targetId})
    });
    if(!response.ok)throw new Error('Не удалось получить ссылку для аудио (HTTP '+response.status+')');
    const data=await response.json();
    if(typeof data.uploadUrl!=='string'||!data.uploadUrl.startsWith('https://')||
       typeof data.key!=='string'||!data.key.startsWith('routes/'+r.id+'/audio/'+targetId+'/')){
      throw new Error('Сервер вернул неверный путь аудиофайла');
    }
    await new Promise((resolve,reject)=>{
      const xhr=new XMLHttpRequest();
      xhr.open('PUT',data.uploadUrl);
      xhr.setRequestHeader('Content-Type',contentType);
      xhr.upload.onprogress=e=>{if(e.lengthComputable)setAudioUi(owner,{state:'uploading',progress:Math.min(100,Math.round(e.loaded/e.total*100))})};
      xhr.onload=()=>xhr.status>=200&&xhr.status<300?resolve():reject(new Error('Ошибка Object Storage (HTTP '+xhr.status+')'));
      xhr.onerror=()=>reject(new Error('Сетевая ошибка при загрузке аудио'));
      xhr.send(file);
    });
    if(oldKey&&oldKey!==data.key)rememberMediaCleanup(oldKey);
    const oldLocal=audioLocalUrls.get(owner);
    if(oldLocal)URL.revokeObjectURL(oldLocal.url);
    audioLocalUrls.set(owner,{key:data.key,url:localUrl});
    owner.audioMedia={key:data.key,fileName:file.name,contentType,size:file.size,routeId:r.id,pointId:targetId,uploadedAt:new Date().toISOString()};
    owner.audioFileName=file.name;
    setAudioUi(owner,{state:'ready',progress:100,error:''});
    notice('Аудиофайл загружен. Сохраните черновик в YDB.');
  }catch(error){
    URL.revokeObjectURL(localUrl);
    console.error('Ошибка аудио:',error);
    setAudioUi(owner,{state:'error',error:error.message,progress:0});
    notice('Аудиофайл не загружен: '+error.message+'. Прежний сохранён.');
  }finally{
    pendingPhotoUploads.delete(owner);
    if((scope==='route'&&screen==='route')||(scope==='point'&&screen==='point'))render();
  }
}
async function deleteAudio(scope){
  const owner=audioOwner(scope);
  if(!owner||savingDraft||pendingPhotoUploads.size||!owner.audioMedia?.key)return;
  if(!confirm('Удалить аудиофайл? Сначала будет сохранён черновик, затем файл удалится из облака, если нигде не используется.'))return;
  const previousAudio=owner.audioMedia,previousName=owner.audioFileName;
  owner.audioMedia=null;
  owner.audioFileName='';
  render();
  const ok=await saveDraftToCloud();
  if(!ok){owner.audioMedia=previousAudio;owner.audioFileName=previousName;render();notice('Не удалось сохранить удаление в YDB. Аудиофайл восстановлен в редакторе.');return}
  const local=audioLocalUrls.get(owner);
  if(local){URL.revokeObjectURL(local.url);audioLocalUrls.delete(owner)}
  rememberMediaCleanup(previousAudio.key);
  await cleanupUnreferencedMedia();
  notice('Аудио удалено из черновика. Неиспользуемый объект поставлен на очистку.');
}

async function deleteMediaObject(key){
  const response=await fetch(API_BASE+'/v1/admin/media',{
    method:'DELETE',cache:'no-store',
    headers:{...authMediaHeaders(),'Content-Type':'application/json'},
    body:JSON.stringify({key})
  });
  if(response.status===409)return 'referenced';
  if(!response.ok)throw new Error('Удаление из Object Storage: HTTP '+response.status);
  const result=await response.json();
  if(result.deleted!==true)throw new Error('Сервер не подтвердил удаление');
  return 'deleted';
}
async function cleanupUnreferencedMedia(){
  // При 409 объект нужен опубликованной версии и не должен удаляться.
  for(const key of [...mediaCleanupQueue]){
    try{
      const status=await deleteMediaObject(key);
      if(status==='deleted')forgetMediaCleanup(key);
      // При 409 объект остаётся в очереди до обновления публикации; файл не трогаем.
    }catch(error){console.warn('Не удалось очистить медиа:',key,error.message)}
  }
}
async function deletePointPhoto(index){
  const r=route(),p=point(),photo=p?.photos?.[index];
  if(!r||!photo||savingDraft||pendingPhotoUploads.size)return;
  if(!confirm('Убрать фотографию из точки? После сохранения черновика неиспользуемый файл будет удалён из хранилища.'))return;
  const oldKey=photo.key;
  p.photos.splice(index,1);
  releaseLocalPhotoPreview(photo);
  // Сохранение маршрута должно произойти ДО удаления файла из Storage.
  render();
  if(oldKey){
    const ok=await saveDraftToCloud();
    if(ok){rememberMediaCleanup(oldKey);await cleanupUnreferencedMedia();notice('Фотография удалена из черновика. Очистка хранилища проверена.');}
    else notice('Фотография убрана в редакторе, но YDB ещё не подтвердил удаление. Повторите сохранение.');
  }else notice('Пустая карточка фотографии убрана.');
}

// Единый источник маршрутов — YDB.
let cloudRoutes = {drafts:[], publications:[]};
let cloudRoutesState = 'idle';
let cloudRoutesError = '';
const unwrapYdb = value => {
  if (value && typeof value === 'object') {
    if ('textValue' in value) return value.textValue;
    if ('stringValue' in value) return value.stringValue;
    if ('value' in value) return value.value;
  }
  return value;
};
function cloudRouteLabel(row) {
  const raw = unwrapYdb(row?.content_json);
  try {
    const doc = typeof raw === 'string' ? JSON.parse(raw) : raw;
    return doc?.name || doc?.title || String(unwrapYdb(row?.route_id) || 'Маршрут без названия');
  } catch {
    return String(unwrapYdb(row?.route_id) || 'Маршрут без названия');
  }
}
async function loadCloudRoutes() {
  if (authState !== 'authenticated' || cloudRoutesState === 'loading') return;
  cloudRoutesState = 'loading';
  cloudRoutesError = '';
  render();
  try {
    if (!API_BASE) throw new Error('Не указан адрес API в config.js.');
    const response = await fetch(API_BASE+'/v1/admin/routes', {
      headers: {'Accept':'application/json','Authorization':'Bearer '+sessionToken},
      cache:'no-store'
    });
    if (response.status === 401 || response.status === 403) {
      throw new Error('Сессия истекла. Выйдите и войдите снова.');
    }
    if (!response.ok) throw new Error('API вернул ошибку '+response.status+'.');
    const data = await response.json();
    if (!Array.isArray(data?.drafts) || !Array.isArray(data?.publications)) {
      throw new Error('Неожиданный формат ответа сервера.');
    }
    cloudRoutes = {drafts:data.drafts, publications:data.publications};
    cloudRoutesState = 'ready';
  } catch (error) {
    cloudRoutesState = 'error';
    cloudRoutesError = error?.message || 'Не удалось получить данные из YDB.';
  }
  if (authState === 'authenticated') render();
}
// Нормализуем только для проверки дубликатов, не изменяя текст редактора.
const normalizedTitle = value => String(value ?? '').normalize('NFC').trim().replace(/\s+/g,' ').toLocaleLowerCase('ru-RU');
function parseCloudDocument(row) {
  try {
    const raw = unwrapYdb(row?.content_json);
    const doc = typeof raw === 'string' ? JSON.parse(raw) : raw;
    return doc && typeof doc === 'object' && !Array.isArray(doc) ? doc : null;
  } catch { return null; }
}
function validateRouteNames(candidate, cloud = cloudRoutes) {
  const name = normalizedTitle(candidate.name);
  if (!name) return 'Укажите название маршрута.';
  const points = Array.isArray(candidate.points) ? candidate.points : [];
  const titles = new Set();
  for (const point of points) {
    const pointName = normalizedTitle(point?.name);
    if (!pointName) return 'Укажите название каждой точки маршрута.';
    if (titles.has(pointName)) return 'В этом маршруте уже есть точка «' + point.name + '». Названия точек должны различаться.';
    titles.add(pointName);
  }
  for (const row of [...cloud.drafts, ...cloud.publications]) {
    const doc = parseCloudDocument(row);
    const id = String(unwrapYdb(row?.route_id) ?? doc?.id ?? '');
    if (id !== candidate.id && normalizedTitle(doc?.name ?? doc?.title) === name) {
      return 'Маршрут с таким названием уже существует в YDB: «' + (doc.name ?? doc.title) + '».';
    }
  }
  return '';
}
async function fetchCloudRoutesForValidation() {
  const response = await fetch(API_BASE + '/v1/admin/routes', {
    headers: {'Accept':'application/json','Authorization':'Bearer ' + sessionToken},
    cache:'no-store'
  });
  if (!response.ok) throw new Error('Не удалось проверить названия в YDB (HTTP ' + response.status + ').');
  const data = await response.json();
  if (!Array.isArray(data?.drafts) || !Array.isArray(data?.publications)) throw new Error('Сервер вернул неверный формат списка маршрутов.');
  return data;
}
// Новый маршрут до успешного сохранения существует только в памяти редактора.
const pendingRouteIds = new Set();
let savingDraft = false;
async function saveDraftToCloud() {
  const r = route();
  if (!r || savingDraft) return;
  if (pendingPhotoUploads.size) { notice('Дождитесь окончания загрузки медиафайлов.'); return false; }

  // До подтверждения сервера редактируемый маршрут остаётся только в памяти.
  if (authState !== 'authenticated' || !sessionToken) {
    notice('Сессия истекла. Данные не отправлены в YDB. Не закрывайте страницу.');
    return;
  }
  if (!API_BASE) {
    notice('Не настроен адрес API. Не закрывайте страницу с несохранёнными данными.');
    return;
  }
  if (!/^[a-zA-Z0-9_-]{1,100}$/.test(r.id)) {
    notice('Неверный ID маршрута. Сохранение не выполнено.');
    return;
  }

  const body = JSON.stringify(r);
  if (new Blob([body]).size > 512 * 1024) {
    notice('Черновик слишком большой для API (максимум 512 КБ).');
    return;
  }
  savingDraft = true;
  notice('Проверяем названия и сохраняем…');
  try {
    // Берём свежий список, чтобы не опираться на устаревшие данные интерфейса.
    const cloud = await fetchCloudRoutesForValidation();
    const validationError = validateRouteNames(r, cloud);
    if (validationError) {
      notice(validationError);
      return false;
    }
    cloudRoutes = cloud;
    cloudRoutesState = 'ready';
    const response = await fetch(
      API_BASE + '/v1/admin/routes/' + encodeURIComponent(r.id) + '/draft',
      {
        method: 'PUT',
        cache: 'no-store',
        headers: {
          'Accept': 'application/json',
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + sessionToken,
        },
        body,
      }
    );
    let answer = null;
    try { answer = await response.json(); } catch (_) { /* no JSON response */ }
    if (response.status === 401 || response.status === 403) {
      throw new Error('Сессия недействительна. Войдите заново.');
    }
    if (!response.ok || answer?.saved !== true || answer?.routeId !== r.id) {
      throw new Error('Сервер не подтвердил сохранение (HTTP ' + response.status + ').');
    }
    pendingRouteIds.delete(r.id);
    let previousDoc=null;
    try{previousDoc=JSON.parse(savedSnapshots.get(r.id)||'null')}catch{}
    savedSnapshots.set(r.id, body);
    const currentKeys=routeMediaKeys(r);
    for(const obsolete of routeMediaKeys(previousDoc)){
      if(!currentKeys.has(obsolete))rememberMediaCleanup(obsolete);
    }
    void cleanupUnreferencedMedia();
    notice('Черновик сохранён в YDB.');
    cloudRoutesState = 'idle';
    void loadCloudRoutes();
    return true;
  } catch (error) {
    console.error('Ошибка сохранения черновика:', error);
    notice('Ошибка YDB: ' + (error?.message || 'нет соединения') + '. Изменения не сохранены на сервере. Не закрывайте страницу.');
    return false;
  } finally {
    savingDraft = false;
  }
}


// Публикация возможна только для черновика, уже сохранённого в YDB.
// Для предотвращения случайной публикации устаревшей версии сравниваем
// содержимое редактора с актуальной серверной копией.
let publishingRoute = false;
async function publishRouteToCloud() {
  const r = route();
  if (!r || publishingRoute || savingDraft) return;
  if (pendingPhotoUploads.size) { notice('Дождитесь окончания загрузки медиафайлов перед публикацией.'); return; }
  if (authState !== 'authenticated' || !sessionToken) {
    notice('Сессия истекла. Войдите снова.');
    return;
  }
  if (!API_BASE) { notice('Адрес API не настроен.'); return; }
  const needsSave=pendingRouteIds.has(r.id) || savedSnapshots.get(r.id) !== JSON.stringify(r);
  if (needsSave) {
    if (!confirm('Есть несохранённые изменения. Сначала сохранить черновик в YDB, а затем опубликовать?')) return;
    const saved=await saveDraftToCloud();
    if (!saved) return;
  }
  if (!r.name?.trim()) { notice('Укажите название маршрута.'); return; }
  if (!Array.isArray(r.points) || r.points.length === 0) {
    notice('Для публикации добавьте хотя бы одну точку маршрута.');
    return;
  }
  const pointTitles = new Set();
  for (const p of r.points) {
    const title = normalizedTitle(p?.name);
    const lat = Number(p?.latitude);
    const lon = Number(p?.longitude);
    if (!title || !String(p?.address ?? '').trim() ||
        p?.latitude == null || String(p.latitude).trim() === '' ||
        p?.longitude == null || String(p.longitude).trim() === '' ||
        !Number.isFinite(lat) || lat < -90 || lat > 90 ||
        !Number.isFinite(lon) || lon < -180 || lon > 180) {
      notice('Для публикации заполните название, адрес и корректные координаты каждой точки.');
      return;
    }
    if (pointTitles.has(title)) {
      notice('Точки одного маршрута не могут иметь одинаковые названия.');
      return;
    }
    pointTitles.add(title);
  }

  // При наличии линии не публикуем рассинхронизированные координаты/порядок.
  // Черновик при этом можно сохранить и исправить позднее.
  if(r.walkGeoJson){
    const alignment=inspectWalkAlignment(r);
    if(alignment.issues.length){
      tab='walk';screen='route';render();
      notice('Публикация остановлена: проверьте вкладку «Пешеходный путь» ('+alignment.issues.length+' проблем).');
      return;
    }
  }

  publishingRoute = true;
  notice('Проверяем актуальный черновик в YDB…');
  try {
    const cloud = await fetchCloudRoutesForValidation();
    const serverRow = cloud.drafts.find(row =>
      String(unwrapYdb(row?.route_id) ?? '') === r.id
    );
    if (!serverRow) {
      throw new Error('В YDB не найден черновик. Сначала сохраните его.');
    }
    const serverDraft = parseCloudDocument(serverRow);
    if (!serverDraft) throw new Error('Не удалось прочитать черновик в YDB.');
    if (JSON.stringify(serverDraft) !== JSON.stringify(r)) {
      throw new Error('Есть несохранённые изменения или черновик обновлён на другом устройстве. Проверьте данные и сохраните актуальную версию перед публикацией.');
    }
    if (!confirm('Опубликовать сохранённую версию маршрута «' + r.name + '» в YDB? Публичное приложение пока не подключено к этой таблице.')) return;

    const response = await fetch(
      API_BASE + '/v1/admin/routes/' + encodeURIComponent(r.id) + '/publish',
      {
        method:'POST', cache:'no-store',
        headers:{'Accept':'application/json','Authorization':'Bearer ' + sessionToken}
      }
    );
    let answer=null;
    try { answer=await response.json(); } catch (_) { /* Ответ не JSON */ }
    if (!response.ok || answer?.published !== true || answer?.routeId !== r.id) {
      const messages = {
        INCOMPLETE_ROUTE:'Не заполнены обязательные поля маршрута или нет точек.',
        INCOMPLETE_POINT:'Проверьте названия, адреса и координаты точек.',
        DUPLICATE_POINT_NAME:'Названия точек внутри маршрута должны быть уникальными.',
        DRAFT_NOT_FOUND:'Черновик не найден в YDB.',
        UNAUTHORIZED:'Сессия истекла. Войдите снова.',
        PUBLICATION_ERROR:'Ошибка публикации на сервере. Проверьте логи функции.'
      };
      throw new Error(messages[answer?.error] || 'Сервер не подтвердил публикацию (HTTP ' + response.status + ').');
    }
    cloudRoutesState='idle';
    void loadCloudRoutes();
    notice('Маршрут опубликован в YDB. В PWA он появится после подключения публичного API.');
  } catch (error) {
    console.error('Ошибка публикации маршрута:', error);
    notice('Не удалось опубликовать: ' + (error?.message || 'ошибка сети'));
  } finally {
    publishingRoute=false;
  }
}

function cloudRoutesPanel() {
  const status=cloudRoutesState==='loading'?'Загружаем маршруты…':cloudRoutesState==='error'?'Не удалось получить маршруты.':'Редактируемые маршруты хранятся в YDB.';
  if(cloudRoutesState!=='ready') return `<div class="panel"><div class="space"><h3>Маршруты</h3>${button('Обновить','refresh-cloud-routes')}</div><p class="sub">${escapeHTML(status)}</p>${cloudRoutesState==='error'?`<p role="alert">${escapeHTML(cloudRoutesError)}. При ошибке сервера локальные копии не подменяют данные YDB.</p>`:''}</div>`;
  const byId=new Map();
  for(const entry of cloudRoutes.publications){
    const id=String(unwrapYdb(entry?.route_id)||'');
    if(id)byId.set(id,{id,publication:entry,draft:null});
  }
  for(const entry of cloudRoutes.drafts){
    const id=String(unwrapYdb(entry?.route_id)||'');
    if(id)byId.set(id,{...(byId.get(id)||{id,publication:null}),draft:entry});
  }
  const cards=[...byId.values()].map(item=>{
    const draft=parseCloudDocument(item.draft),pub=parseCloudDocument(item.publication);
    const name=draft?.name||pub?.name||item.id;
    const status=!pub?'Черновик':!draft?'Опубликован (черновик отсутствует)':JSON.stringify(draft)===JSON.stringify(pub)?'Опубликован':'Есть неопубликованные изменения';
    return `<div class="card"><div><h3>${escapeHTML(name)} <span class="pill">${escapeHTML(status)}</span></h3><div class="muted">${draft?.points?.length??pub?.points?.length??0} точек · ID: ${escapeHTML(item.id)}</div></div><div class="actions">${item.draft?button('Редактировать','open-cloud-draft:'+item.id):''}</div></div>`;
  });
  return `<div class="panel"><div class="space"><h3>Маршруты</h3>${button('Обновить','refresh-cloud-routes')}</div><p class="sub">${escapeHTML(status)} Один маршрут — одна карточка, даже если у него есть и черновик, и публикация.</p>${cards.length?`<div class="cards">${cards.join('')}</div>`:'<div class="empty">Маршрутов пока нет.</div>'}</div>`;
}

async function openCloudDraft(routeId) {
  if (authState !== 'authenticated' || cloudRoutesState !== 'ready') {
    notice('Сначала обновите список маршрутов из YDB.');
    return;
  }
  const row = cloudRoutes.drafts.find(item =>
    String(unwrapYdb(item?.route_id) ?? '') === routeId
  );
  if (!row) {
    notice('Черновик не найден. Обновите список из YDB.');
    return;
  }
  let doc;
  try {
    const raw = unwrapYdb(row.content_json);
    doc = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!doc || typeof doc !== 'object' || Array.isArray(doc) ||
        doc.id !== routeId || typeof doc.name !== 'string' ||
        !Array.isArray(doc.points) || !Array.isArray(doc.cast)) {
      throw new Error('неверная структура черновика');
    }
  } catch (error) {
    console.error('Ошибка чтения серверного черновика:', error);
    notice('Не удалось открыть: повреждены данные черновика в YDB.');
    return;
  }
  // Серверная версия всегда является источником истины; локальные архивы не подмешиваем.
  const localIndex=routes.findIndex(item=>item.id===routeId);
  const copy=JSON.parse(JSON.stringify(doc));
  if(localIndex===-1)routes.push(copy);else routes[localIndex]=copy;
  savedSnapshots.set(routeId,JSON.stringify(copy));
  currentRoute = routeId;
  currentPoint = null;
  tab = 'main';
  screen = 'route';
  render();
  notice('Маршрут загружен из YDB.');
}

async function authRequest(path,options={}){
  if(!API_BASE)throw new Error('Вход будет доступен после подключения серверной авторизации.');
  const res=await fetch(API_BASE+path,{...options,headers:{'Accept':'application/json',...(options.body?{'Content-Type':'application/json'}:{}),...(sessionToken?{'Authorization':'Bearer '+sessionToken}:{}),...options.headers},cache:'no-store'});
  if(!res.ok){if(res.status===401||res.status===403)throw new Error('Неверный логин или пароль.');throw new Error('Не удалось связаться с сервером авторизации.');}
  return res.json().catch(()=>({}));
}
function loginView(){return `<div class="login-page"><div class="login-panel"><div class="login-overline">Город музыки и театров</div><h2>Вход в админ-панель приложения</h2><form id="login-form" autocomplete="on"><div class="field"><label for="cms-login">Логин</label><input id="cms-login" name="username" autocomplete="username" required autofocus></div><div class="field"><label for="cms-password">Пароль</label><input id="cms-password" name="password" type="password" autocomplete="current-password" required></div>${authError?`<p class="login-error" role="alert">${escapeHTML(authError)}</p>`:''}<button type="submit" class="btn primary login-submit">Войти</button></form></div></div>`;}
async function checkSession(){
  authState='checking';render();
  if(!sessionToken){authState='unauthenticated';render();return;}
  try{const response=await authRequest('/v1/admin/session');authState=response.authenticated===true?'authenticated':'unauthenticated';}
  catch{authState='unauthenticated';sessionToken='';sessionStorage.removeItem(SESSION_KEY);}
  render();
}
async function logout(){
  try{await authRequest('/v1/admin/logout',{method:'POST'});}catch(e){console.warn('Сервер не подтвердил выход',e);}
  sessionToken='';sessionStorage.removeItem(SESSION_KEY);
  authState='unauthenticated';authError='';screen='home';cloudRoutes={drafts:[],publications:[]};cloudRoutesState='idle';render();
}

// Изменения маршрута не записываются в localStorage: только явно в YDB.
const persist=()=>{};
function routeHasChanges(){
  const r=route();
  return !!r && (pendingRouteIds.has(r.id) || savedSnapshots.get(r.id)!==JSON.stringify(r));
}
function leavePendingRoute(){
  if(pendingPhotoUploads.size){notice('Дождитесь окончания загрузки фотографий.');return false;}
  if(!routeHasChanges())return true;
  if(savingDraft||publishingRoute){notice('Операция с YDB ещё выполняется.');return false;}
  if(!confirm('Изменения не сохранены в YDB. Выйти без сохранения?'))return false;
  const id=currentRoute;
  routes=routes.filter(r=>r.id!==id);
  savedSnapshots.delete(id);
  pendingRouteIds.delete(id);
  currentRoute=null;
  return true;
}
const route=()=>routes.find(r=>r.id===currentRoute);
const point=()=>route()?.points.find(p=>p.id===currentPoint);
const button=(text,act,cls='')=>`<button type="button" class="btn ${cls}" data-action="${act}">${text}</button>`;
const input=(label,path,value,hint='',opts={})=>`<div class="field"><label>${escapeHTML(label)}${opts.required?' *':''}</label><${opts.large?'textarea rows="'+(opts.rows||4)+'"':'input type="text"'} data-field="${escapeHTML(path)}" placeholder="${escapeHTML(opts.placeholder||'')}" ${opts.large?'':'value="'+escapeHTML(value)+'"'}>${opts.large?escapeHTML(value||'')+'</textarea>':''}${hint?`<span class="hint">${escapeHTML(hint)}</span>`:''}</div>`;
function notice(t){document.querySelector('.toast')?.remove();const e=document.createElement('div');e.className='toast';e.textContent=t;document.body.append(e);setTimeout(()=>e.remove(),2600)}
function eventDateValue(e){return /^\d{4}-\d{2}-\d{2}$/.test(e.date||'')?e.date:''}
function isPast(e){const d=eventDateValue(e);if(!d)return false;const today=new Date();const local=[today.getFullYear(),String(today.getMonth()+1).padStart(2,'0'),String(today.getDate()).padStart(2,'0')].join('-');return d<local}
function eventStatus(e){return !e.date?'Дата не указана':isPast(e)?'Прошло':'Предстоящее'}
function eventSummary(e){return [e.date?e.date.split('-').reverse().join('.'):null,e.time,e.venue].filter(Boolean).join(' · ')||'Дата и площадка не указаны'}
function eventField(label,key,value,type='text',hint='',required=false){return `<div class="field"><label>${escapeHTML(label)}${required?' *':''}</label><input type="${type}" data-event-field="${escapeHTML(key)}" value="${escapeHTML(value||'')}" ${required?'required':''}>${hint?`<span class="hint">${escapeHTML(hint)}</span>`:''}</div>`}
function eventEditor(e){return `<div class="shell"><div class="crumb"><button data-action="home">Главная</button> / <button data-action="events">Афиша</button> / Событие</div><div class="toolbar"><div><h2>${escapeHTML(e.title||'Новое событие')}</h2><p class="sub">Карточка мероприятия в афише</p></div>${button('← К афише','events')}</div><div class="panel"><h3>Сведения о событии</h3>${eventField('Название события','title',e.title,'text','',true)}<div class="two">${eventField('Дата проведения','date',e.date,'date','',true)}${eventField('Время начала','time',e.time,'time','',true)}</div>${eventField('Музей / площадка','venue',e.venue,'text','Например: Театральный музей. Указывайте название так, как оно должно отображаться в афише.',true)}${input('Краткое описание','event-description',e.description,'Отображается в карточке афиши; без полного текста анонса.',{large:true,rows:4,required:true})}${eventField('Ссылка на страницу события или билеты','url',e.url,'url','Необязательно. Укажите полный адрес, начинающийся с https://')}</div><div class="panel"><h3>Предпросмотр карточки</h3><div class="event-preview"><div class="event-date"><strong>${escapeHTML(e.date?e.date.slice(8,10):'—')}</strong><span>${escapeHTML(e.date?new Intl.DateTimeFormat('ru-RU',{month:'long'}).format(new Date(e.date+'T12:00:00')):'месяц')}</span><span>${escapeHTML(e.time||'—:—')}</span></div><div><div class="muted">${escapeHTML(e.venue||'Музей / площадка')}</div><h3>${escapeHTML(e.title||'Название мероприятия')}</h3><p>${escapeHTML(e.description||'Краткое описание мероприятия')}</p>${e.url?'<span class="muted">Есть внешняя ссылка</span>':''}</div></div></div><div class="footerbar"><span class="muted">Изменения автоматически сохраняются в этом браузере.</span><div class="actions">${button('← К афише','events')}${button('Сохранить','save-event','primary')}</div></div></div>`}
function eventsList(){const sorted=[...events].sort((a,b)=>(a.date||'9999').localeCompare(b.date||'9999')||(a.time||'').localeCompare(b.time||''));const future=sorted.filter(v=>!isPast(v)),past=sorted.filter(isPast);const cards=arr=>arr.map(e=>`<div class="card"><div><h3>${escapeHTML(e.title||'Без названия')} <span class="pill">${eventStatus(e)}</span></h3><div class="muted">${escapeHTML(eventSummary(e))}</div><p class="sub">${escapeHTML(e.description||'Описание не заполнено')}</p></div><div class="actions">${button('Редактировать','edit-event:'+e.id)}${button('Удалить','delete-event:'+e.id,'danger')}</div></div>`).join('');return `<div class="shell"><div class="crumb"><button data-action="home">Главная</button> / Афиша</div><div class="toolbar"><div><h2>Афиша</h2><p class="sub">Создавайте мероприятия и редактируйте карточки событий.</p></div>${button('＋ Новое событие','new-event','primary')}</div>${events.length?`<h3>Предстоящие события</h3><div class="cards">${future.length?cards(future):'<div class="empty">Предстоящих событий нет.</div>'}</div><h3 class="group-heading">Прошедшие события</h3><p class="sub">Прошедшие мероприятия остаются в редакторе, пока вы их не удалите.</p><div class="cards">${past.length?cards(past):'<div class="muted">Пока нет.</div>'}</div>`:'<div class="empty">Событий пока нет. Создайте первое мероприятие.</div>'}<div class="footerbar"><span class="muted">Данные сохраняются только в этом браузере.</span>${button('Экспорт данных (JSON)','export')}</div></div>`}
function render(){const app=$('#app');
  const logoutButton=document.querySelector('#logout-button');
  if(logoutButton)logoutButton.hidden=authState!=='authenticated';
  if(authState==='checking'){app.innerHTML='<div class="login-page"><p class="muted">Проверка сессии…</p></div>';return;}
  if(authState!=='authenticated'){app.innerHTML=loginView();return;}
if(screen==='events'){app.innerHTML=eventsList();return}if(screen==='event'){const e=event();if(!e){screen='events';render();return}app.innerHTML=eventEditor(e);return} if(screen==='home'){app.innerHTML=`<div class="shell"><h2>Редактор материалов</h2><p class="sub">Выберите раздел для редактирования.</p><div class="two"><div class="panel"><h3>Маршруты</h3><p class="sub">Точки, истории, фотографии и аудиоспектакли.</p>${button('Открыть маршруты','routes','primary')}</div><div class="panel"><h3>Афиша</h3><p class="sub">Мероприятия, даты, площадки и ссылки.</p>${button('Открыть афишу','events','primary')}</div></div></div>`;return}
if(screen==='routes'){
 app.innerHTML=`<div class="shell"><div class="crumb"><button data-action="home">Главная</button> / Маршруты</div><div class="toolbar"><div><h2>Маршруты</h2><p class="sub">CMS v17 · материалы сохраняются в YDB</p></div>${button('＋ Новый маршрут','new-route','primary')}</div>${cloudRoutesPanel()}<div class="footerbar"><span class="muted">Старые локальные черновики скрыты и не используются. Резервный архив не удалён.</span><div class="actions">${legacyRoutes.length?button('Экспорт старого архива (JSON)','export-legacy'):''}</div></div></div>`;
 return;
}
const r=route();if(!r){screen='routes';render();return}
if(screen==='preview'){app.innerHTML=routePreview(r);void hydratePhotoPreviews();void hydrateAudioPlayers();return;}
if(screen==='point'){const p=point();if(!p){screen='route';render();return}app.innerHTML=`<div class="shell"><div class="crumb"><button data-action="routes">Маршруты</button> / <button data-action="back-route">${escapeHTML(r.name||'Без названия')}</button> / Точка</div><div class="toolbar"><div><h2>${escapeHTML(p.name||'Новая точка')}</h2><p class="sub">Редактор точки маршрута</p></div>${button('← К маршруту','back-route')}</div><div class="panel"><h3>Карточка на карте</h3><div class="two">${input('Историческое название','name',p.name,'Название должно быть уникальным внутри этого маршрута.', {required:true})}${input('Современное название','modernName',p.modernName)}</div><div class="two">${input('Адрес (при необходимости укажите, где вход)','address',p.address,'Например: ул. Зодчего Росси, д. 2, литера А (вход со стороны пл. Островского)',{required:true})}</div>${coordinatesControl(p)}${input('Краткое описание','summary',p.summary,'Текст до «Читать далее»',{large:true,required:true})}<hr class="separator"><h3>Аудиофрагмент точки</h3>${input('Название акта','audioTitle',p.audioTitle)}${audioControl('point')}</div><div class="panel"><h3>Подробная информация (i)</h3>${input('Вступительный абзац истории места','lead',p.lead,'В приложении отображается полужирным',{large:true,required:true})}${input('Основной текст истории','history',p.history,'Разделяйте абзацы пустой строкой',{large:true,rows:6,required:true})}${input('Завершающий акцент истории места','accent',p.accent,'Необязательный финал; отображается курсивом',{large:true})}${input('Цитата','quote',p.quote,'Необязательно',{large:true})}${input('Интересный факт','fact',p.fact,'Необязательно',{large:true})}</div><div class="panel"><div class="space"><h3>Фотогалерея</h3>${button('＋ Добавить фотографию','add-photo')}</div><p class="sub">Файлы хранятся по маршрутам и точкам. После загрузки нажмите «Сохранить черновик», чтобы привязать фотографию в YDB.</p>${p.photos.length?p.photos.map((f,i)=>`<div class="item" data-photo-card="${i}"><div style="flex:1;min-width:0"><strong>Фотография ${i+1}</strong>${photoMediaControl(f,i)}${input('Подпись','photo:'+i+':caption',f.caption)}${input('Атрибуция / источник','photo:'+i+':credit',f.credit)}</div><div class="actions">${button('↑','photo-up:'+i,'small')}${button('↓','photo-down:'+i,'small')}${button('Удалить','photo-delete:'+i,'small danger')}</div></div>`).join(''):'<p class="muted">Фотографий пока нет. В PWA пустая галерея не показывается.</p>'}</div><div class="footerbar"><span class="muted">Сохраните изменения в YDB. Только после публикации их увидят посетители (после подключения PWA).</span><div class="actions">${button('Предпросмотр','preview')}${button('Сохранить черновик','save','primary')}</div></div></div>`;void hydratePhotoPreviews();void hydrateAudioPlayers();return}
app.innerHTML=`<div class="shell"><div class="crumb"><button data-action="routes">Маршруты</button> / ${escapeHTML(r.name||'Новый маршрут')}</div><div class="toolbar"><div><h2>${escapeHTML(r.name||'Новый маршрут')}</h2><p class="sub">${pendingRouteIds.has(r.id)?'Новый, ещё не сохранён в YDB':'Черновик'} · ${r.points.length} точек</p></div>${button('← К списку','routes')}</div><div class="tabs">${[['main','Кратко о маршруте'],['about','Контекст маршрута'],['walk','Пешеходный путь'],['points','Точки']].map(([v,t])=>`<button class="tab ${tab===v?'active':''}" data-action="tab:${v}">${t}</button>`).join('')}</div>${tab==='main'?`<div class="panel"><h3>Кратко о маршруте</h3>${input('Название маршрута','name',r.name,'Название должно быть уникальным среди всех маршрутов.',{required:true})}${input('Кратко о маршруте','shortDescription',r.shortDescription,'Описание в общем списке маршрутов',{large:true,rows:5})}</div>`:tab==='about'?`<div class="panel"><h3>Контекст маршрута</h3>${input('Вступительный текст','intro',r.intro,'Вступление в «Узнать больше»',{large:true,rows:4})}${input('Контекст маршрута','context',r.context,'Историко-культурный рассказ',{large:true,rows:6})}<div class="notes">Начало: <strong>${escapeHTML(r.points[0]?.name||'Пока не задано')}</strong><br>Завершение: <strong>${escapeHTML(r.points.at(-1)?.name||'Пока не задано')}</strong><br>Вычисляются по порядку точек.</div><hr class="separator"><h3>Общий аудиоспектакль</h3>${input('Название аудиоспектакля','audioTitle',r.audioTitle)}${audioControl('route')}</div><div class="panel"><div class="space"><h3>Действующие лица</h3>${button('＋ Добавить','add-cast')}</div>${r.cast.length?r.cast.map((c,i)=>`<div class="item"><div style="flex:1"><strong>Персонаж ${i+1}</strong>${input('Имя','cast:'+i+':name',c.name)}${input('Текст о персонаже','cast:'+i+':text',c.text,'',{large:true})}${input('Актёр озвучивания (необязательно)','cast:'+i+':voiceActor',c.voiceActor||'')}<div class="two">${mediaControl('Аватар персонажа','cast:'+i+':avatar',c.avatar,'image/*')}${mediaControl('Архивная фотография','cast:'+i+':photo',c.photo,'image/*')}</div>${input('Подпись к архивной фотографии','cast:'+i+':caption',c.caption)}</div><div class="actions">${button('↑','cast-up:'+i,'small')}${button('↓','cast-down:'+i,'small')}${button('Удалить','cast-delete:'+i,'small danger')}</div></div>`).join(''):'<p class="muted">Персонажей пока нет.</p>'}</div>`:tab==='walk'?walkGeoJsonPanel(r):`<div class="panel"><div class="space"><h3>Точки маршрута</h3>${button('＋ Добавить точку','add-point','primary')}</div><p class="sub">Порядок определяет начало, конец и последовательность прохождения маршрута.</p>${r.points.length?r.points.map((p,i)=>`<div class="item"><div><span class="number">ТОЧКА ${String(i+1).padStart(2,'0')}</span><br><strong>${escapeHTML(p.name||'Без названия')}</strong><div class="muted">${escapeHTML(p.address||'Адрес не указан')}</div></div><div class="actions">${button('↑','point-up:'+p.id,'small')}${button('↓','point-down:'+p.id,'small')}${button('Открыть','edit-point:'+p.id,'small')}${button('Удалить','delete-point:'+p.id,'small danger')}</div></div>`).join(''):'<p class="muted">В маршруте пока нет точек.</p>'}</div>`}<div class="footerbar"><span class="muted">«Сохранить черновик» — не видно посетителям. «Опубликовать» — закрепить сохранённую версию; при несохранённых правках предложим сохранить и опубликовать. Публичное PWA пока не подключено.</span><div class="actions">${button('Предпросмотр','preview')}${button('Сохранить черновик','save')}${button('Опубликовать','publish','primary')}</div></div></div>`;
void hydrateAudioPlayers();
}
// Маршрут: аудиоспектакль также требует временную ссылку на проигрывание.
// Вызывается после рендера в конце render().
function previewParas(value){
 return String(value||'').trim().split(/\n\s*\n/).filter(Boolean).map(block=>`<p>${escapeHTML(block).replace(/\n/g,'<br>')}</p>`).join('');
}
function routePreview(r){
 const points=Array.isArray(r.points)?r.points:[];
 const current=points.find(p=>p.id===previewPointId)||points[0];
 const cast=Array.isArray(r.cast)?r.cast:[];
 const routePhoto=(f)=>`<div class="item"><div><strong>${escapeHTML(f.caption||f.fileName||'Фотография')}</strong>${f.credit?`<p class="muted">${escapeHTML(f.credit)}</p>`:''}${f.key?`<img data-photo-thumb="${escapeHTML(f.key)}" alt="${escapeHTML(f.caption||f.fileName||'Фотография')}" style="width:min(100%,420px);height:auto;max-height:300px;object-fit:contain;display:block;margin:10px 0;border-radius:8px">`:'<p class="hint">Изображение не загружено.</p>'}</div></div>`;
 return `<div class="shell"><div class="crumb"><button data-action="preview-back">← Вернуться к редактору</button> / Предпросмотр</div>
 <div class="toolbar"><div><h2>${escapeHTML(r.name||'Маршрут без названия')}</h2><p class="sub">Предпросмотр черновика — посетителям не виден. Данные из текущего редактора, в том числе несохранённые.</p></div>${button('← В редактор','preview-back')}</div>
 <div class="panel"><p class="muted">ГОРОД МУЗЫКИ И ТЕАТРОВ</p><h2>${escapeHTML(r.name||'Название маршрута')}</h2>${previewParas(r.shortDescription)}${r.intro?`<h3>О маршруте</h3>${previewParas(r.intro)}`:''}${r.context?`<h3>Контекст маршрута</h3>${previewParas(r.context)}`:''}
 ${r.audioTitle||r.audioMedia?.key?`<div class="notes"><strong>Аудиоспектакль:</strong> ${escapeHTML(r.audioTitle||'Без названия')}${r.audioMedia?.key?`<audio controls preload="none" data-audio-player="route" data-audio-key="${escapeHTML(r.audioMedia.key)}" style="display:block;max-width:100%;margin-top:8px"></audio>`:''}</div>`:''}</div>
 ${cast.length?`<div class="panel"><h3>Действующие лица</h3>${cast.map(c=>`<div class="item"><div><h3>${escapeHTML(c.name||'Без имени')}</h3>${c.voiceActor?`<p class="muted">Озвучивает: ${escapeHTML(c.voiceActor)}</p>`:''}${previewParas(c.text)}${c.caption?`<p class="muted">${escapeHTML(c.caption)}</p>`:''}</div></div>`).join('')}</div>`:''}
 <div class="panel"><h3>Точки маршрута (${points.length})</h3>${points.length?`<div class="tabs">${points.map((p,i)=>`<button class="tab ${p===current?'active':''}" data-action="preview-point:${escapeHTML(p.id)}">${i+1}. ${escapeHTML(p.name||'Без названия')}</button>`).join('')}</div>`:'<p class="muted">Точки ещё не добавлены.</p>'}
 ${current?`<div class="preview"><p class="muted">${escapeHTML(current.address||'Адрес не указан')}</p><h2>${escapeHTML(current.name||'Точка без названия')}</h2>${current.modernName?`<p>${escapeHTML(current.modernName)}</p>`:''}${previewParas(current.summary)}${current.audioTitle||current.audioMedia?.key?`<div class="notes">Аудиофрагмент: ${escapeHTML(current.audioTitle||'Без названия')}${current.audioMedia?.key?`<audio controls preload="none" data-audio-player="point" data-audio-key="${escapeHTML(current.audioMedia.key)}" style="display:block;max-width:100%;margin-top:8px"></audio>`:''}</div>`:''}<hr class="separator">${current.lead?`<div class="lead">${previewParas(current.lead)}</div>`:''}${previewParas(current.history)}${current.accent?`<p class="accent">${escapeHTML(current.accent)}</p>`:''}${current.quote?`<h3>Цитата</h3><blockquote>${previewParas(current.quote)}</blockquote>`:''}${current.fact?`<h3>Интересный факт</h3>${previewParas(current.fact)}`:''}${current.photos?.length?`<h3>Фотогалерея</h3>${current.photos.map(routePhoto).join('')}`:''}</div>`:''}
 </div><div class="footerbar"><span class="muted">Это макет контента, а не точная копия навигации и карты PWA.</span>${button('Вернуться к редактированию','preview-back','primary')}</div></div>`;
}
function photoMediaControl(photo,index){
  const busy=pendingPhotoUploads.has(photo);
  const ui=uploadUi(photo);
  const hasKey=!!photo.key;
  const saved=photoExistsInSavedRoute(photo);
  const fileLabel=photo.fileName||'Файл не загружен';
  const status=busy?'Загрузка в облако: '+ui.progress+'%':ui.state==='error'?(ui.error||'Ошибка загрузки'):
    hasKey?(saved?'Файл привязан к сохранённому черновику':'Загружено в облако. Сохраните черновик.'):'Выберите JPEG (до 10 МБ)';
  return `<div class="field" style="margin-top:12px">
    <div style="display:flex;align-items:flex-start;gap:14px;flex-wrap:wrap">
      <div style="width:140px;height:110px;border:1px solid #e6ddd4;border-radius:9px;background:#f8f6f2;display:flex;align-items:center;justify-content:center;overflow:hidden">
        ${hasKey?`<img data-photo-thumb="${escapeHTML(photo.key)}" data-photo-index="${index}" alt="Миниатюра фотографии" style="width:100%;height:100%;object-fit:contain">`:'<span class="muted">Нет изображения</span>'}
      </div>
      <div style="flex:1;min-width:220px">
        <p style="margin:0 0 8px;overflow-wrap:anywhere"><strong>${escapeHTML(fileLabel)}</strong></p>
        <label style="display:inline-block;cursor:pointer;margin-bottom:8px;border:1px solid #d5c6b8;border-radius:7px;padding:8px 12px">
          ${hasKey?'Заменить фотографию':'Выбрать фотографию'}
          <input style="position:absolute;width:1px;height:1px;opacity:0" type="file" accept="image/jpeg,.jpg,.jpeg" data-file="photo:${index}:fileName" ${busy?'disabled':''}>
        </label>
        <div class="hint" role="status" data-photo-status>${escapeHTML(status)}</div>
        <div data-photo-meter ${busy?'':'hidden'} style="margin-top:8px"><progress value="${ui.progress}" max="100" style="width:100%"></progress></div>
      </div>
    </div>
  </div>`;
}
function uploadWithProgress(url,file,photo){
  return new Promise((resolve,reject)=>{
    const xhr=new XMLHttpRequest();
    xhr.open('PUT',url,true);
    xhr.setRequestHeader('Content-Type',file.type);
    xhr.upload.onprogress=e=>{
      if(e.lengthComputable){setUploadUi(photo,{state:'uploading',progress:Math.min(100,Math.round(e.loaded/e.total*100))})}
    };
    xhr.onload=()=>xhr.status>=200&&xhr.status<300?resolve():reject(new Error('Object Storage вернул HTTP '+xhr.status));
    xhr.onerror=()=>reject(new Error('Сетевая ошибка при загрузке фотографии'));
    xhr.onabort=()=>reject(new Error('Загрузка прервана'));
    xhr.send(file);
  });
}
async function uploadPointPhoto(file,photo,inputElement){
  if(pendingPhotoUploads.has(photo))return;
  const r=route(),p=point();
  if(!r||!p||!API_BASE||!sessionToken||authState!=='authenticated'){
    notice('Для загрузки войдите в CMS.');return;
  }
  if(file.type!=='image/jpeg'||!/\.jpe?g$/i.test(file.name)||file.size===0||file.size>10*1024*1024){
    notice('Выберите JPG/JPEG размером от 1 байта до 10 МБ.');inputElement.value='';return;
  }
  const previousKey=photo.key;
  pendingPhotoUploads.add(photo);
  inputElement.disabled=true;
  setUploadUi(photo,{state:'uploading',progress:0,error:''});
  const localUrl=URL.createObjectURL(file);
  try{
    const response=await fetch(API_BASE+'/v1/admin/media/upload-url',{
      method:'POST',cache:'no-store',
      headers:{...authMediaHeaders(),'Content-Type':'application/json'},
      body:JSON.stringify({contentType:file.type,size:file.size,routeId:r.id,pointId:p.id})
    });
    if(!response.ok)throw new Error('Ошибка получения ссылки для загрузки (HTTP '+response.status+')');
    const data=await response.json();
    if(typeof data.uploadUrl!=='string'||!data.uploadUrl.startsWith('https://')||
       typeof data.key!=='string'||!data.key.startsWith('routes/'+r.id+'/images/'+p.id+'/')){
      throw new Error('Сервер вернул неожиданный путь файла');
    }
    await uploadWithProgress(data.uploadUrl,file,photo);
    // Меняем ссылку в маршруте только после успешной отправки объекта.
    photo.fileName=file.name;
    photo.key=data.key;
    photo.contentType=file.type;
    photo.size=file.size;
    photo.routeId=r.id;
    photo.pointId=p.id;
    photo.uploadedAt=new Date().toISOString();
    if(previousKey && previousKey!==data.key)rememberMediaCleanup(previousKey);
    releaseLocalPhotoPreview(photo);
    localPhotoPreviews.set(photo,localUrl);
    setUploadUi(photo,{state:'ready',progress:100,error:''});
    render();
    notice(previousKey?'Новая фотография загружена. Сохраните черновик для замены.':'Фотография загружена. Сохраните черновик.');
  }catch(error){
    URL.revokeObjectURL(localUrl);
    console.error('Ошибка загрузки изображения:',error);
    setUploadUi(photo,{state:'error',error:error?.message||'Ошибка загрузки',progress:0});
    notice(error?.message||'Загрузка не удалась. Прежняя фотография сохранена.');
  }finally{
    pendingPhotoUploads.delete(photo);
    inputElement.disabled=false;
    if(screen==='point'&&point()?.photos.includes(photo))render();
  }
}

function mediaControl(label,key,val,accept='audio/*'){
  return `<div class="field"><label>${escapeHTML(label)}</label><input type="file" accept="${accept}" data-file="${escapeHTML(key)}"><span class="hint">${val?'Указан файл: '+escapeHTML(val)+'. ':''}Сейчас сохраняется только название файла, не само изображение или аудио. Фактическая загрузка появится после подключения облачного хранилища.</span></div>`;
}
function coordinatesControl(p){
  const value=p.latitude!=='' && p.longitude!=='' ? `${p.latitude}, ${p.longitude}` : '';
  return `<div class="field"><label for="coordinates">Координаты точки (широта, долгота)</label><input id="coordinates" type="text" inputmode="decimal" data-coordinates value="${escapeHTML(value)}" placeholder="59.873416, 30.267199" aria-describedby="coordinates-help"><span class="hint" id="coordinates-help">Откройте нужное место на Яндекс Картах, нажмите на него и скопируйте координаты. Вставьте сюда обе цифры целиком, как на карте: сначала широта, затем долгота. Разделять поля не нужно.</span></div>`;
}
function parseCoordinates(raw){
  const parts=raw.trim().split(/[,;\s]+/).filter(Boolean);
  if(parts.length!==2 || !parts.every(v=>/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(v)))return null;
  const [lat,lon]=parts.map(Number);
  if(!Number.isFinite(lat)||!Number.isFinite(lon)||lat < -90||lat>90||lon < -180||lon>180)return null;
  return {latitude:parts[0],longitude:parts[1]};
}
// CMS v18: GeoJSON геометрия пешеходного пути хранится внутри документа маршрута.
// Для клиентской выдачи будет отдельный публичный API опубликованного маршрута.
const WALK_GEOJSON_MAX_BYTES=200*1024;
function inspectWalkGeoJson(doc){
  if(!doc||typeof doc!=='object'||Array.isArray(doc))throw new Error('Файл должен содержать объект GeoJSON.');
  const supported=['LineString','MultiLineString'];
  let lines=[];
  if(doc.type==='FeatureCollection'){
    if(!Array.isArray(doc.features)||!doc.features.length)throw new Error('Коллекция GeoJSON не содержит объектов.');
    for(const f of doc.features){
      if(!f||f.type!=='Feature')throw new Error('Некорректный объект Feature.');
      if(f.geometry?.type==='LineString')lines.push(f.geometry.coordinates);
      else if(f.geometry?.type==='MultiLineString')lines.push(...f.geometry.coordinates);
      else throw new Error('В файле допустимы только линии пути (LineString/MultiLineString), без меток и полигонов.');
    }
  }else if(doc.type==='Feature'){
    if(doc.geometry?.type==='LineString')lines=[doc.geometry.coordinates];
    else if(doc.geometry?.type==='MultiLineString')lines=doc.geometry.coordinates;
    else throw new Error('Геометрия должна быть LineString или MultiLineString.');
  }else if(doc.type==='LineString')lines=[doc.coordinates];
  else if(doc.type==='MultiLineString')lines=doc.coordinates;
  else throw new Error('Поддерживается GeoJSON LineString, MultiLineString, Feature или FeatureCollection с линиями.');
  if(!lines.length||lines.length>100)throw new Error('Недопустимое количество линий.');
  let vertices=0;
  for(const line of lines){
    if(!Array.isArray(line)||line.length<2)throw new Error('Каждая линия должна содержать минимум две точки.');
    vertices+=line.length;
    if(vertices>10000)throw new Error('В файле слишком много вершин (максимум 10 000).');
    for(const position of line){
      if(!Array.isArray(position)||position.length<2||position.length>3||
         !position.every(v=>typeof v==='number'&&Number.isFinite(v))||
         position[0]<-180||position[0]>180||position[1]<-90||position[1]>90){
        throw new Error('Некорректные координаты. Порядок в GeoJSON: [долгота, широта].');
      }
    }
  }
  return {lines:lines.length,vertices};
}
// CMS v19: координаты музейных точек — источник истины для маркеров.
// GeoJSON описывает только линию прогулки. Не меняем координаты точек автоматически.
const WALK_POINT_MAX_DISTANCE_M=60;
const WALK_ORDER_EPS_M=10;
function walkLines(doc){
  if(!doc)return [];
  if(doc.type==='FeatureCollection')return doc.features.flatMap(f=>walkLines(f));
  if(doc.type==='Feature')return walkLines(doc.geometry);
  if(doc.type==='LineString')return [doc.coordinates];
  if(doc.type==='MultiLineString')return doc.coordinates;
  return [];
}
function walkMeters(a,b){
  const lat=(a[1]+b[1])*Math.PI/360;
  const dx=(b[0]-a[0])*111320*Math.cos(lat);
  const dy=(b[1]-a[1])*111195;
  return Math.hypot(dx,dy);
}
function walkProjection(point,a,b){
  // Проецируем в локальную плоскость метров вокруг текущей музейной точки.
  const cos=Math.cos(point[1]*Math.PI/180);
  const factorX=111320*cos,factorY=111195;
  const vx=(b[0]-a[0])*factorX,vy=(b[1]-a[1])*factorY;
  const wx=(point[0]-a[0])*factorX,wy=(point[1]-a[1])*factorY;
  const length2=vx*vx+vy*vy;
  const t=length2 ? Math.max(0,Math.min(1,(wx*vx+wy*vy)/length2)) : 0;
  return {distance:Math.hypot(wx-t*vx,wy-t*vy),t};
}
function inspectWalkAlignment(r){
  if(!r?.walkGeoJson)return {available:false,issues:[],points:[]};
  try {inspectWalkGeoJson(r.walkGeoJson)}
  catch(e){return {available:true,issues:['Некорректный GeoJSON: '+e.message],points:[]}}
  const lines=walkLines(r.walkGeoJson);
  let length=0;
  const segments=[];
  for(const line of lines){
    for(let i=1;i<line.length;i++){
      const a=line[i-1],b=line[i],meters=walkMeters(a,b);
      if(meters>0.01)segments.push({a,b,start:length,meters});
      length+=meters;
    }
  }
  const issues=[],points=[];
  let previousDistanceAlong=-Infinity;
  for(let i=0;i<r.points.length;i++){
    const p=r.points[i];
    if(p.latitude==null||p.longitude==null||String(p.latitude).trim()===''||String(p.longitude).trim()===''){
      issues.push('Точка '+(i+1)+' «'+(p.name||'Без названия')+'»: координаты не заданы.');
      points.push({point:p,index:i,valid:false});continue;
    }
    const lat=Number(p.latitude),lon=Number(p.longitude);
    if(!Number.isFinite(lat)||!Number.isFinite(lon)||lat < -90||lat>90||lon < -180||lon>180){
      issues.push('Точка '+(i+1)+': некорректные координаты.');
      points.push({point:p,index:i,valid:false});continue;
    }
    const position=[lon,lat];
    let best=null;
    for(const segment of segments){
      const projection=walkProjection(position,segment.a,segment.b);
      if(!best||projection.distance<best.distance){
        best={distance:projection.distance,along:segment.start+segment.meters*projection.t};
      }
    }
    if(!best){issues.push('GeoJSON не содержит ненулевых участков.');break}
    const tooFar=best.distance>WALK_POINT_MAX_DISTANCE_M;
    const outOfOrder=previousDistanceAlong!==-Infinity && best.along+WALK_ORDER_EPS_M<previousDistanceAlong;
    if(tooFar)issues.push('Точка '+(i+1)+' «'+(p.name||'Без названия')+'» удалена от линии на '+Math.round(best.distance)+' м (допустимо до '+WALK_POINT_MAX_DISTANCE_M+' м).');
    if(outOfOrder)issues.push('Нарушена последовательность: точка '+(i+1)+' «'+(p.name||'Без названия')+'» расположена на линии раньше предыдущей точки.');
    points.push({point:p,index:i,valid:true,position,...best,tooFar,outOfOrder});
    previousDistanceAlong=best.along;
  }
  // Первая и последняя музейные точки должны быть рядом с началом и концом пути.
  if(points.length&&lines.length){
    const first=points[0],last=points[points.length-1];
    if(first.valid&&walkMeters(first.position,lines[0][0])>WALK_POINT_MAX_DISTANCE_M)
      issues.push('Начало GeoJSON находится дальше '+WALK_POINT_MAX_DISTANCE_M+' м от первой точки маршрута.');
    const endLine=lines[lines.length-1];
    if(last.valid&&walkMeters(last.position,endLine[endLine.length-1])>WALK_POINT_MAX_DISTANCE_M)
      issues.push('Конец GeoJSON находится дальше '+WALK_POINT_MAX_DISTANCE_M+' м от последней точки маршрута.');
  }
  return {available:true,issues,points,lines,length};
}
function walkAlignmentMap(r,alignment){
  if(!alignment.lines?.length)return '';
  const linePositions=alignment.lines.flat();
  const positions=[...linePositions,...alignment.points.filter(v=>v.valid).map(v=>v.position)];
  const latCenter=positions.reduce((sum,p)=>sum+p[1],0)/positions.length;
  const sx=Math.max(0.01,Math.cos(latCenter*Math.PI/180));
  const xs=positions.map(p=>p[0]*sx),ys=positions.map(p=>p[1]);
  const loX=Math.min(...xs),hiX=Math.max(...xs),loY=Math.min(...ys),hiY=Math.max(...ys);
  const width=Math.max(hiX-loX,0.00005),height=Math.max(hiY-loY,0.00005);
  const project=p=>[20+(p[0]*sx-loX)/width*560,280-(p[1]-loY)/height*260];
  const paths=alignment.lines.map(line=>{
    const pairs=line.map(project);
    return `<polyline points="${pairs.map(a=>a.map(v=>v.toFixed(2)).join(',')).join(' ')}" fill="none" stroke="#b36b42" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>`;
  }).join('');
  const markers=alignment.points.filter(p=>p.valid).map(p=>{
    const [x,y]=project(p.position),bad=p.tooFar||p.outOfOrder;
    return `<g><circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="10" fill="${bad?'#ae3939':'#287d62'}" stroke="white" stroke-width="2"/><text x="${x.toFixed(2)}" y="${(y+3.5).toFixed(2)}" font-size="10" fill="white" font-weight="bold" text-anchor="middle">${p.index+1}</text><title>${escapeHTML((p.point.name||'Точка')+' — '+Math.round(p.distance)+' м от линии')}</title></g>`;
  }).join('');
  return `<div style="margin:14px 0"><strong>Схема пути и музейных точек</strong><p class="hint">Схематический вид по координатам, не карта улиц. Оранжевый — путь; зелёный — точка в пределах 60 м; красный — отклонение или ошибка порядка.</p><svg viewBox="0 0 600 300" role="img" aria-label="Схема GeoJSON и точек маршрута" style="width:100%;height:auto;max-height:380px;background:#f6f3ef;border:1px solid #d9d4cd;border-radius:10px">${paths}${markers}</svg></div>`;
}
function walkAlignmentPanel(r){
  if(!r.walkGeoJson)return '<p class="hint">Загрузите GeoJSON, чтобы проверить координаты точек и порядок прохождения.</p>';
  const report=inspectWalkAlignment(r);
  const status=report.issues.length
    ? `<p role="alert" style="color:#a63a36"><strong>Проверка обнаружила ${report.issues.length} несоответствий. Публикация будет заблокирована.</strong></p><ul>${report.issues.map(t=>'<li>'+escapeHTML(t)+'</li>').join('')}</ul>`
    : `<p style="color:#287d62"><strong>Проверка пройдена: ${report.points.length} точек согласованы с линией и порядком прохождения.</strong></p>`;
  const rows=report.points.map(p=>`<tr><td style="padding:6px">${p.index+1}. ${escapeHTML(p.point.name||'Без названия')}</td><td style="padding:6px">${p.valid?Math.round(p.distance)+' м':'Нет координат'}</td><td style="padding:6px">${!p.valid?'Не проверена':p.tooFar||p.outOfOrder?'Проверить':'OK'}</td></tr>`).join('');
  return `<div class="panel" style="margin-top:16px"><h3>Согласованность линии и точек</h3>${status}${walkAlignmentMap(r,report)}${rows?`<table style="width:100%;text-align:left"><thead><tr><th>Точка CMS</th><th>От линии</th><th>Статус</th></tr></thead><tbody>${rows}</tbody></table>`:''}<p class="hint">Порог 60 м — предварительная редакционная настройка, не точность GPS. Для пересечений и петель порядок дополнительно проверяйте визуально.</p></div>`;
}
function walkGeoJsonPanel(r){
  let status='Пешеходная линия ещё не загружена.';
  if(r.walkGeoJson){
    try{
      const details=inspectWalkGeoJson(r.walkGeoJson);
      status=`${escapeHTML(r.walkGeoJsonName||'Маршрут.geojson')} · линий: ${details.lines}, вершин: ${details.vertices}`;
    }catch(error){status='Внимание: сохранённая геометрия некорректна — '+escapeHTML(error.message);}
  }
  return `<div class="panel"><h3>Пешеходный путь (GeoJSON)</h3>
    <p class="sub">Загрузите вручную подготовленный GeoJSON с линией прохода по улицам. Это не автоматическая маршрутизация. GPS посетителя обрабатывается отдельно на клиенте.</p>
    <div class="field"><label>GeoJSON маршрута</label>
      <input type="file" accept=".geojson,.json,application/geo+json,application/json" data-walk-geojson>
      <span class="hint">${status}</span>
      <span class="hint">Принимается LineString или MultiLineString, в том числе внутри FeatureCollection; до 200 КБ. Изменения попадут в YDB только после «Сохранить черновик».</span>
    </div>
    ${r.walkGeoJson?`<div class="actions">${button('Скачать GeoJSON','download-geojson')}${button('Удалить линию','remove-geojson','danger')}</div>`:''}
  </div>${walkAlignmentPanel(r)}`;
}
async function loadWalkGeoJson(file,source){
  const r=route();if(!r||!file)return;
  if(!/\.(geojson|json)$/i.test(file.name)){notice('Выберите файл .geojson или .json.');source.value='';return;}
  if(!file.size||file.size>WALK_GEOJSON_MAX_BYTES){notice('Размер GeoJSON должен быть от 1 байта до 200 КБ.');source.value='';return;}
  try{
    const parsed=JSON.parse(await file.text());
    const info=inspectWalkGeoJson(parsed);
    // В YDB храним GeoJSON в исходной семантике, без зависимости от Object Storage.
    const previous=r.walkGeoJson,previousName=r.walkGeoJsonName;
    r.walkGeoJson=parsed;r.walkGeoJsonName=file.name;
    if(new Blob([JSON.stringify(r)]).size>512*1024){
      r.walkGeoJson=previous;r.walkGeoJsonName=previousName;
      throw new Error('Маршрут вместе с GeoJSON превышает лимит документа YDB 512 КБ.');
    }
    persist();render();notice(`GeoJSON загружен: ${info.lines} линий, ${info.vertices} вершин. Проверьте согласованность точек и сохраните черновик.`);
  }catch(error){source.value='';notice('GeoJSON не принят: '+(error?.message||'ошибка чтения'));}
}
function downloadWalkGeoJson(){
  const r=route();if(!r?.walkGeoJson)return;
  const blob=new Blob([JSON.stringify(r.walkGeoJson,null,2)],{type:'application/geo+json'});
  const href=URL.createObjectURL(blob);
  const a=document.createElement('a');a.href=href;
  a.download=/\.(geojson|json)$/i.test(r.walkGeoJsonName||'')?r.walkGeoJsonName:'route.geojson';
  a.click();setTimeout(()=>URL.revokeObjectURL(href),1000);
}
function plural(n,a,b,c){return n%10===1&&n%100!==11?a:n%10>=2&&n%10<=4&&(n%100<12||n%100>14)?b:c}
function move(arr,i,delta){const j=i+delta;if(j<0||j>=arr.length)return;[arr[i],arr[j]]=[arr[j],arr[i]]}
function fieldUpdate(target){const path=target.dataset.field;if(!path)return;const obj=screen==='point'?point():route();if(!obj)return;const parts=path.split(':');if(parts.length===1)obj[parts[0]]=target.value;else if(parts[0]==='cast')obj.cast[+parts[1]][parts[2]]=target.value;else if(parts[0]==='photo')obj.photos[+parts[1]][parts[2]]=target.value;persist();}
document.addEventListener('input',e=>{
 if(authState!=='authenticated')return;
 if(screen==='event'){
   const ev=event();if(!ev)return;
   if(e.target.dataset.eventField){ev[e.target.dataset.eventField]=e.target.value;persistEvents();return;}
   if(e.target.dataset.field==='event-description'){ev.description=e.target.value;persistEvents();return;}
 }
 if(e.target.dataset.field)fieldUpdate(e.target)
});
document.addEventListener('change',e=>{
  if(authState!=='authenticated')return;
  if(e.target.hasAttribute('data-coordinates')){
    const p=point();if(!p)return;
    if(!e.target.value.trim()){p.latitude='';p.longitude='';persist();e.target.setCustomValidity('');return;}
    const v=parseCoordinates(e.target.value);
    if(!v){e.target.setCustomValidity('Введите две координаты, например: 59.873416, 30.267199');e.target.reportValidity();return;}
    e.target.setCustomValidity('');Object.assign(p,v);e.target.value=`${v.latitude}, ${v.longitude}`;persist();notice('Координаты сохранены');return;
  }
  if(e.target.hasAttribute('data-walk-geojson')){
    const file=e.target.files?.[0];if(file)void loadWalkGeoJson(file,e.target);return;
  }
  if(e.target.dataset.audioFile){
    const file=e.target.files?.[0];
    if(file)void uploadAudio(file,e.target.dataset.audioFile,e.target);
    return;
  }
  if(!e.target.dataset.file)return;
  const obj=screen==='point'?point():route();if(!obj)return;
  const parts=e.target.dataset.file.split(':');
  const file=e.target.files[0];
  if(parts[0]==='photo') {
    const p=point();
    const photo=p?.photos?.[Number(parts[1])];
    if(file && photo)void uploadPointPhoto(file,photo,e.target);
    return;
  }
  const filename=file?.name||'';
  if(parts.length===1)obj[parts[0]]=filename;
  else if(parts[0]==='cast' && obj.cast[+parts[1]])obj.cast[+parts[1]][parts[2]]=filename;
  persist();notice('Имя аудио/файла персонажа сохранено; загрузка в облако для этого поля ещё не подключена');
});
document.addEventListener('input',e=>{if(e.target.hasAttribute('data-coordinates'))e.target.setCustomValidity('')});
document.addEventListener('click',e=>{const el=e.target.closest('[data-action]');if(!el)return;if(el.dataset.action==='logout'){void logout();return;}if(authState!=='authenticated')return;const [action,arg]=el.dataset.action.split(':');const r=route();switch(action){case'home':if (!leavePendingRoute()) return;screen='home';break;case'routes':if (!leavePendingRoute()) return;screen='routes';void loadCloudRoutes();break;case'refresh-cloud-routes':void loadCloudRoutes();break;case'open-cloud-draft':if (!leavePendingRoute()) return;void openCloudDraft(arg);return;
case'events':if (!leavePendingRoute()) return;screen='events';break;
case'new-event':{const v=eventTemplate();events.push(v);currentEvent=v.id;persistEvents();screen='event';break}
case'edit-event':currentEvent=arg;screen='event';break;
case'delete-event':if(confirm('Удалить мероприятие из черновиков афиши?')){events=events.filter(v=>v.id!==arg);persistEvents()}break;
case'save-event':{const v=event();if(!v)return;const missing=[['Название',v.title],['Дата',v.date],['Время',v.time],['Площадка',v.venue],['Краткое описание',v.description]].filter(x=>!String(x[1]||'').trim());if(missing.length){notice('Заполните: '+missing.map(x=>x[0]).join(', '));return}if(v.url&& !/^https?:\/\/[^\s]+$/i.test(v.url)){notice('Ссылка должна начинаться с https:// или http://');return}persistEvents();notice('Событие сохранено в этом браузере');return} case'new-route':{if (!leavePendingRoute()) return;const v=routeTemplate();routes.push(v);pendingRouteIds.add(v.id);currentRoute=v.id;screen='route';tab='main';notice('Новый маршрут временный: появится в списке только после успешного сохранения в YDB.');break}case'edit-route':notice('Открывайте маршрут из списка YDB.');return;case'delete-route':if(confirm('Удалить локальный черновик маршрута со всеми точками?')){routes=routes.filter(v=>v.id!==arg);pendingRouteIds.delete(arg);persist()}break;case'back-route':if(pendingPhotoUploads.size){notice('Дождитесь окончания загрузки.');return;}screen='route';tab='points';break;case'preview':if(pendingPhotoUploads.size){notice('Дождитесь окончания загрузки.');return;}previewReturnScreen=screen;previewPointId=currentPoint;screen='preview';break;case'preview-back':screen=previewReturnScreen;break;case'preview-point':previewPointId=arg;break;case'tab':tab=arg;break;case'add-point':{const p=pointTemplate();r.points.push(p);currentPoint=p.id;persist();screen='point';break}case'edit-point':currentPoint=arg;screen='point';break;case'delete-point':if(confirm('Удалить эту точку из локального черновика?')){r.points=r.points.filter(p=>p.id!==arg);persist()}break;case'point-up':move(r.points,r.points.findIndex(p=>p.id===arg),-1);persist();break;case'point-down':move(r.points,r.points.findIndex(p=>p.id===arg),1);persist();break;case'add-cast':r.cast.push({name:'',text:'',voiceActor:'',avatar:'',photo:'',caption:''});persist();break;case'cast-up':move(r.cast,+arg,-1);persist();break;case'cast-down':move(r.cast,+arg,1);persist();break;case'cast-delete':if(confirm('Удалить персонажа?')){r.cast.splice(+arg,1);persist()}break;case'add-photo':point().photos.push({fileName:'',caption:'',credit:''});persist();break;case'photo-up':if(pendingPhotoUploads.size){notice('Дождитесь окончания загрузки.');return;}move(point().photos,+arg,-1);persist();break;case'photo-down':if(pendingPhotoUploads.size){notice('Дождитесь окончания загрузки.');return;}move(point().photos,+arg,1);persist();break;case'photo-delete':void deletePointPhoto(+arg);return;case'delete-audio':void deleteAudio(arg);return;case'download-geojson':downloadWalkGeoJson();return;case'remove-geojson':if(r?.walkGeoJson&&confirm('Убрать пешеходную линию из черновика маршрута? Данные в опубликованной версии останутся до следующей публикации.')){r.walkGeoJson=null;r.walkGeoJsonName='';persist();notice('Линия удалена локально. Сохраните черновик.');}break;case'save':void saveDraftToCloud();return;case'publish':void publishRouteToCloud();return;case'export-legacy':{const blob=new Blob([JSON.stringify({schemaVersion:2,exportedAt:new Date().toISOString(),routes:legacyRoutes,events},null,2)],{type:'application/json'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='museum-cms-legacy-backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);return}case'export':{const blob=new Blob([JSON.stringify({schemaVersion:2,exportedAt:new Date().toISOString(),routes:routes.filter(r=>!pendingRouteIds.has(r.id)),events},null,2)],{type:'application/json'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='museum-cms-data.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);return}default:return}render()});
document.addEventListener('submit',async e=>{
  if(e.target.id!=='login-form')return;
  e.preventDefault();
  const form=e.target;
  const username=form.querySelector('[name="username"]').value.trim();
  const password=form.querySelector('[name="password"]').value;
  if(!username||!password)return;
  const submit=form.querySelector('button[type="submit"]');
  submit.disabled=true;submit.textContent='Вход…';authError='';
  try{
    const response=await authRequest('/v1/admin/login',{method:'POST',body:JSON.stringify({username,password})});
    if(response.authenticated!==true || !/^[a-f0-9]{64}$/i.test(response.token||''))throw new Error('Сервер не подтвердил авторизацию.');
    sessionToken=response.token;sessionStorage.setItem(SESSION_KEY,sessionToken);
    authState='authenticated';screen='home';
  }catch(err){authState='unauthenticated';authError=err.message||'Ошибка входа';}
  render();
});
void checkSession();
