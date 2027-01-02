'use strict';
// CMS v31: тексты и изображения публикуются в PWA; архив маршрутов на 30 дней и снятие с публикации; облачная конфигурация карты после авторизации; независимые опорные точки, импорт GeoJSON из Конструктора Яндекса (линии + маркеры), проверка согласованности; YDB, фотографии по маршрутам/точкам, миниатюры, прогресс и безопасное удаление.
// Аудио публикуется в PWA. Изображения персонажей хранятся в Object Storage.
const KEY='museum-cms-prototype-v1';
const EVENTS_KEY='museum-cms-events-v1';
const $=s=>document.querySelector(s);
const uid=()=>globalThis.crypto?.randomUUID?.()||('draft-'+Date.now()+'-'+Math.random().toString(36).slice(2));
const escapeHTML=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const routeTemplate=()=>({id:uid(),name:'',slogan:'',shortDescription:'',intro:'',context:'',walkGeoJson:null,walkGeoJsonName:'',audioTitle:'',audioFileName:'',cast:[],points:[],published:false,createdAt:new Date().toISOString()});
const eventTemplate=()=>({id:uid(),title:'',date:'',time:'',venue:'',description:'',url:'',createdAt:new Date().toISOString()});
const pointTemplate=()=>({id:uid(),name:'',modernName:'',address:'',latitude:'',longitude:'',walkAnchor:null,summary:'',audioTitle:'',audioFileName:'',lead:'',history:'',accent:'',quote:'',quoteCredit:'',fact:'',context:'',contextBefore:'',contextAccent:'',contextAfter:'',photos:[]});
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
// Удаляем только устаревший локальный ключ v22; черновики и сессия не затрагиваются.
try{localStorage.removeItem('museum-cms-yandex-map-key');}catch{}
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
  return !!(photo.key&&routeMediaKeys(doc).has(photo.key));
}
function routeMediaKeys(doc){
  const keys=new Set();
  if(doc?.audioMedia?.key)keys.add(doc.audioMedia.key);
  for(const person of doc?.cast||[])for(const field of ['avatarMedia','photoMedia'])if(person?.[field]?.key)keys.add(person[field].key);
  for(const p of doc?.points||[]){
    if(p.audioMedia?.key)keys.add(p.audioMedia.key);
    for(const photo of p.photos||[])if(photo?.key)keys.add(photo.key);
  }
  return keys;
}
function uploadUi(photo){return photoUploadUi.get(photo)||{state:'idle',progress:0}}
function setUploadUi(photo,changes){
  photoUploadUi.set(photo,{...uploadUi(photo),...changes});
  let container;
  if(screen==='point'){
    const index=point()?.photos.indexOf(photo)??-1;
    if(index>=0)container=document.querySelector('[data-photo-card="'+index+'"]');
  }else if(screen==='route'){
    const people=route()?.cast||[];
    const index=people.findIndex(person=>person.avatarMedia===photo||person.photoMedia===photo);
    if(index>=0)container=document.querySelector('[data-cast-media="'+index+':'+(people[index].avatarMedia===photo?'avatar':'photo')+'"]');
  }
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
    const castRef=element.dataset.castMediaIndex?.split(':');
    const photo=castRef?route()?.cast?.[Number(castRef[0])]?.[castRef[1]+'Media']:element.hasAttribute('data-photo-index')?p?.photos?.[Number(element.dataset.photoIndex)]:null;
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
    owner?.audioFileName?'Прежнее название файла без загрузки в облако: '+owner.audioFileName:'Выберите MP3, M4A или OGG (до '+(scope==='route'?100:25)+' МБ).';
  return `<div class="item" data-audio-card="${scope}" style="display:block">
    <div style="font-weight:600;margin-bottom:8px;overflow-wrap:anywhere">${escapeHTML(audio?.fileName||'Аудиофайл не загружен')}</div>
    <label style="display:inline-block;cursor:pointer;border:1px solid #d5c6b8;border-radius:7px;padding:8px 12px">
      ${audio?.key?'Заменить аудиофайл':'Выбрать аудиофайл'}
      <input type="file" accept=".mp3,.m4a,.ogg,audio/mpeg,audio/mp4,audio/ogg" data-audio-file="${scope}" ${busy?'disabled':''} style="position:absolute;width:1px;height:1px;opacity:0">
    </label>
    ${audio?.key?button('Удалить аудиофайл','delete-audio:'+scope,'danger'):''}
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
  const limit=scope==='route'?100:25;
  if(!contentType||file.size<1||file.size>limit*1024*1024){
    notice('Выберите MP3, M4A или OGG размером до '+limit+' МБ.');input.value='';return;
  }
  const targetId=scope==='route'?'route':owner.id;
  const oldKey=owner.audioMedia?.key;
  const localUrl=URL.createObjectURL(file);
  pendingPhotoUploads.add(owner);syncPublicationFooter();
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
let cloudRoutes = {drafts:[], publications:[], hiddenPublications:[], archive:[]};
let routeFilter = 'all';
let lifecycleBusy = false;
function lifecycleAvailable(){return Array.isArray(cloudRoutes.archive) && Array.isArray(cloudRoutes.hiddenPublications)}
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
    cloudRoutes = data;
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
  for (const row of [...cloud.drafts, ...cloud.publications, ...(cloud.hiddenPublications || [])]) {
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
async function saveDraftToCloud({refresh=true}={}) {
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
  syncPublicationFooter();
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
      throw new Error(answer?.error==='ROUTE_ARCHIVED'?'Маршрут удалён на сервере. Сначала восстановите его из архива.':'Сервер не подтвердил сохранение (HTTP ' + response.status + ').');
    }
    pendingRouteIds.delete(r.id);
    let previousDoc=null;
    try{previousDoc=JSON.parse(savedSnapshots.get(r.id)||'null')}catch{}
    savedSnapshots.set(r.id, body);
    const currentKeys=routeMediaKeys(JSON.parse(body));
    for(const obsolete of routeMediaKeys(previousDoc)){
      if(!currentKeys.has(obsolete))rememberMediaCleanup(obsolete);
    }
    void cleanupUnreferencedMedia();
    notice('Черновик сохранён в YDB.');
    cloudRoutesState = 'idle';
    if(refresh)void loadCloudRoutes();
    return true;
  } catch (error) {
    console.error('Ошибка сохранения черновика:', error);
    notice('Ошибка YDB: ' + (error?.message || 'нет соединения') + '. Изменения не сохранены на сервере. Не закрывайте страницу.');
    return false;
  } finally {
    savingDraft = false;
    syncPublicationFooter();
  }
}


// Публикация возможна только для черновика, уже сохранённого в YDB.
// Для предотвращения случайной публикации устаревшей версии сравниваем
// содержимое редактора с актуальной серверной копией.
let publishingRoute = false;
const publicationFailures = new Set();
// Compare persisted content, not modification timestamps or JSON property order.
function canonicalContent(value){
 if(Array.isArray(value))return value.map(canonicalContent);
 if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort().map(key=>[key,canonicalContent(value[key])]));
 return value;
}
function sameRouteContent(a,b){return !!a&&!!b&&JSON.stringify(canonicalContent(a))===JSON.stringify(canonicalContent(b));}
function publishedRow(id,cloud=cloudRoutes){return (cloud.publications||[]).find(row=>routeIdOf(row)===id);}
function publicationState(r=route()){
 const row=publishedRow(r?.id),published=!!row;
 const clean=published&&sameRouteContent(r,parseCloudDocument(row));
 if(publishingRoute)return {label:'Публикуется…',disabled:true,kind:'busy',published,row};
 if(savingDraft||pendingPhotoUploads.size)return {label:published?'Обновить публикацию':'Опубликовать маршрут',disabled:true,kind:'busy',published,row};
 if(clean)return {label:'Опубликовано ✓',disabled:true,kind:'clean',published,row};
 if(publicationFailures.has(r?.id))return {label:'Повторить публикацию',disabled:false,kind:'error',published,row};
 return {label:published?'Обновить публикацию':'Опубликовать маршрут',disabled:false,kind:'dirty',published,row};
}
function syncPublicationFooter(){
 const container=document.querySelector('[data-publication-footer]');
 if(!container)return;
 const state=publicationState();
 const control=container.querySelector('[data-action="publish"]');
 control.textContent=state.label;control.disabled=state.disabled;
 control.className='btn '+(state.kind==='clean'?'published-confirmed':state.kind==='busy'?'':'primary');
 container.querySelector('[data-publication-status]').textContent=publicationStatus(state);
 container.querySelector('[data-publication-date]').textContent=publicationDate(state);
 container.querySelector('[data-publication-heading]').textContent=state.published?'Обновление публикации':'Публикация маршрута';
}
function publicationStatus(state){
 if(state.kind==='clean')return 'Текущая версия опубликована. Новых изменений нет.';
 if(state.kind==='error')return 'Публикация не подтверждена. Проверьте сообщение об ошибке и повторите.';
 if(publishingRoute)return 'Сохраняем и публикуем маршрут…';
 if(savingDraft)return 'Сохраняем черновик…';
 if(pendingPhotoUploads.size)return 'Дождитесь окончания загрузки медиафайлов.';
 return state.published?'Есть неопубликованные изменения. Будет обновлён весь маршрут, включая точки.':'После публикации сохранённая версия станет доступна посетителям PWA.';
}
function publicationDate(state){
 if(!state.published)return '';
 return 'Последняя публикация: '+(state.row.published_at?formatRouteDate(state.row.published_at):'подтверждена, время недоступно')+(state.row.published_at?' (МСК)':'');
}
// A same-origin PWA can check published content immediately after a CMS operation.
function notifyPublicCatalog(){
 try{localStorage.setItem('gm-public-publication-change:'+API_BASE.trim().replace(/\/+$/,''),Date.now()+':'+uid());}catch{}
}
async function publishRouteToCloud() {
  const r = route();
  if (!r || publishingRoute || savingDraft || publicationState(r).kind==='clean') return;
  if (pendingPhotoUploads.size) { notice('Дождитесь окончания загрузки медиафайлов перед публикацией.'); return; }
  if (authState !== 'authenticated' || !sessionToken) {
    notice('Сессия истекла. Войдите снова.');
    return;
  }
  if (!API_BASE) { notice('Адрес API не настроен.'); return; }
  publishingRoute = true;
  publicationFailures.delete(r.id);
  syncPublicationFooter();
  try {
  const needsSave=pendingRouteIds.has(r.id) || savedSnapshots.get(r.id) !== JSON.stringify(r);
  if (needsSave) {
    if (!confirm('Есть несохранённые изменения. Сначала сохранить черновик всего маршрута в YDB, а затем '+(isPublishedRoute(r.id)?'обновить публикацию':'опубликовать маршрут')+'?')) return;
    const saved=await saveDraftToCloud({refresh:false});
    if (!saved) {publicationFailures.add(r.id);return;}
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

  notice('Проверяем актуальный черновик в YDB…');
    const cloud = await fetchCloudRoutesForValidation();
    const serverRow = cloud.drafts.find(row =>
      String(unwrapYdb(row?.route_id) ?? '') === r.id
    );
    if (!serverRow) {
      throw new Error('В YDB не найден черновик. Сначала сохраните его.');
    }
    const serverDraft = parseCloudDocument(serverRow);
    if (!serverDraft) throw new Error('Не удалось прочитать черновик в YDB.');
    if (!sameRouteContent(serverDraft,r)) {
      throw new Error('Есть несохранённые изменения или черновик обновлён на другом устройстве. Проверьте данные и сохраните актуальную версию перед публикацией.');
    }
    const updating=isPublishedRoute(r.id,cloud);
    cloudRoutes=cloud;cloudRoutesState='ready';
    if (!confirm(updating?'Обновить публикацию маршрута «'+r.name+'»? Посетители увидят все сохранённые изменения маршрута и его точек.':'Опубликовать сохранённую версию маршрута «'+r.name+'»? Маршрут станет доступен посетителям PWA.')) return;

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
        ROUTE_ARCHIVED:'Этот маршрут перемещён в архив. Восстановите его перед публикацией.',
        DRAFT_NOT_FOUND:'Черновик не найден в YDB.',
        UNAUTHORIZED:'Сессия истекла. Войдите снова.',
        PUBLICATION_ERROR:'Ошибка публикации на сервере. Проверьте логи функции.'
      };
      throw new Error(messages[answer?.error] || 'Сервер не подтвердил публикацию (HTTP ' + response.status + ').');
    }
    // Server confirmed publication. Keep the confirmed snapshot even if refreshing the list fails.
    cloudRoutes.publications=[...(cloudRoutes.publications||[]).filter(row=>routeIdOf(row)!==r.id),
      {route_id:r.id,content_json:JSON.stringify(serverDraft)}];
    notifyPublicCatalog();
    cloudRoutesState='idle';
    await loadCloudRoutes();
    publicationFailures.delete(r.id);
    notice(updating?'Публикация обновлена. Посетители увидят изменения при синхронизации PWA.':'Маршрут опубликован. Посетители увидят его при обновлении PWA.');
  } catch (error) {
    publicationFailures.add(r.id);
    console.error('Ошибка публикации маршрута:', error);
    notice('Не удалось опубликовать: ' + (error?.message || 'ошибка сети'));
  } finally {
    publishingRoute=false;
    syncPublicationFooter();
    if(screen==='route'||screen==='point')render();
  }
}

const routeIdOf = row => String(unwrapYdb(row?.route_id) ?? '');
function formatRouteDate(value){
  const raw=unwrapYdb(value);
  if(!raw)return '—';
  const date=new Date(raw);
  if(!Number.isFinite(date.getTime()))return '—';
  return new Intl.DateTimeFormat('ru-RU',{dateStyle:'medium',timeStyle:'short',timeZone:'Europe/Moscow'}).format(date);
}
function getCloudRouteCards(){
  const byId=new Map();
  for(const [kind,rows] of [['publication',cloudRoutes.publications],['hidden',cloudRoutes.hiddenPublications||[]],['draft',cloudRoutes.drafts]]){
    for(const entry of rows){
      const id=routeIdOf(entry);
      if(!/^[a-zA-Z0-9_-]{1,100}$/.test(id))continue;
      const item=byId.get(id)||{id};
      item[kind]=entry;byId.set(id,item);
    }
  }
  return [...byId.values()].map(item=>{
    const draft=parseCloudDocument(item.draft),pub=parseCloudDocument(item.publication),hidden=parseCloudDocument(item.hidden);
    return {...item,name:draft?.name||pub?.name||hidden?.name||item.id,
      points:draft?.points?.length??pub?.points?.length??hidden?.points?.length??0,
      status:pub?(draft&&JSON.stringify(draft)!==JSON.stringify(pub)?'Есть неопубликованные изменения':'Опубликован'):hidden?'Снят с публикации':'Черновик',
      kind:pub?'published':hidden?'hidden':'draft'};
  }).sort((a,b)=>a.name.localeCompare(b.name,'ru'));
}
function cloudRoutesPanel(){
  const status=cloudRoutesState==='loading'?'Загружаем маршруты…':cloudRoutesState==='error'?'Не удалось получить маршруты.':'Редактируемые маршруты хранятся в YDB.';
  if(cloudRoutesState!=='ready') return `<div class="panel"><div class="space"><h3>Маршруты</h3>${button('Обновить','refresh-cloud-routes')}</div><p class="sub">${escapeHTML(status)}</p>${cloudRoutesState==='error'?`<p role="alert">${escapeHTML(cloudRoutesError)}. При ошибке сервера локальные копии не подменяют данные YDB.</p>`:''}</div>`;
  const items=getCloudRouteCards();
  const archive=(cloudRoutes.archive||[]).filter(row=>/^[a-zA-Z0-9_-]{1,100}$/.test(routeIdOf(row)));
  const filters=[['all','Все',items.length],['published','Опубликованные',items.filter(i=>i.kind==='published').length],['draft','Черновики',items.filter(i=>i.kind==='draft').length],['hidden','Снятые с публикации',items.filter(i=>i.kind==='hidden').length],['archive','Архив',archive.length]];
  const filterBar=`<div class="route-filters" role="group" aria-label="Статус маршрута">${filters.map(([id,label,n])=>`<button type="button" class="btn small ${routeFilter===id?'active':''}" aria-pressed="${routeFilter===id}" data-action="route-filter:${id}">${label} <span>${n}</span></button>`).join('')}</div>`;
  const ready=lifecycleAvailable()&&!lifecycleBusy;
  let cards;
  if(routeFilter==='archive'){
    cards=archive.map(row=>{
      const id=routeIdOf(row),end=unwrapYdb(row.expires_at),remaining=Math.max(0,Math.ceil((new Date(end).getTime()-Date.now())/86400000));
      return `<div class="card route-lifecycle-card"><div class="route-card-copy"><h3>${escapeHTML(unwrapYdb(row.name)||id)} <span class="pill">В архиве</span></h3><div class="muted route-card-date">Удалён: ${formatRouteDate(row.deleted_at)} · Хранится до: ${formatRouteDate(end)}</div><div class="muted">${Number.isFinite(remaining)?'Осталось дней: '+remaining+' · ':''}${unwrapYdb(row.had_publication)===true?'Прежняя публикация сохранена':'Черновик сохранён'}</div></div><div class="actions">${ready?button('Восстановить','route-restore:'+id):''}</div></div>`;
    });
  }else{
    cards=items.filter(i=>routeFilter==='all'||i.kind===routeFilter).map(item=>{
      const published=item.publication||item.hidden;
      return `<div class="card route-lifecycle-card"><div class="route-card-copy"><h3>${escapeHTML(item.name)} <span class="pill ${item.kind==='published'?'route-pill-published':item.kind==='hidden'?'route-pill-hidden':''}">${escapeHTML(item.status)}</span></h3><div class="muted">${item.points} точек · ID: ${escapeHTML(item.id)}</div><div class="muted route-card-date">Изменён: ${formatRouteDate(item.draft?.updated_at)} · Последняя публикация: ${formatRouteDate(published?.published_at)}</div></div><div class="actions">${item.draft?button('Редактировать','open-cloud-draft:'+item.id):''}${ready&&item.publication?button('Снять с публикации','route-unpublish:'+item.id,'small'):''}${ready?button('Удалить','route-archive:'+item.id,'small danger'):''}</div></div>`;
    });
  }
  const help=routeFilter==='archive'?'Удалённые маршруты хранятся 30 дней. Восстановление возвращает черновик, не публикуя его.':'Один маршрут — одна карточка, даже если у него есть черновик и опубликованная версия. Даты указаны по Москве.';
  return `<div class="panel"><div class="space"><h3>${routeFilter==='archive'?'Архив маршрутов':'Маршруты'}</h3>${button('Обновить','refresh-cloud-routes')}</div>${filterBar}<p class="sub">${help}</p>${!lifecycleAvailable()?'<p class="notes">Управление архивом станет доступно после обновления API.</p>':''}${lifecycleBusy?'<p role="status" class="notes">Сохраняем изменения…</p>':''}${cards.length?`<div class="cards">${cards.join('')}</div>`:`<div class="empty">${routeFilter==='archive'?'Архив пуст.':'Нет маршрутов с этим статусом.'}</div>`}</div>`;
}
async function changeCloudRoute(id,action){
  if(lifecycleBusy||savingDraft||publishingRoute||cloudRoutesState!=='ready'||!lifecycleAvailable())return;
  const item=action==='restore'?(cloudRoutes.archive||[]).find(row=>routeIdOf(row)===id):getCloudRouteCards().find(row=>row.id===id);
  if(!item||!leavePendingRoute())return;
  const name=unwrapYdb(item.name)||id;
  const message={
    archive:'Удалить маршрут «'+name+'»? Он будет снят с публикации и помещён в архив на 30 дней. До истечения срока его можно восстановить.',
    restore:'Восстановить маршрут «'+name+'» как черновик? Он не появится в PWA до новой публикации.',
    unpublish:'Снять маршрут «'+name+'» с публикации? Все материалы сохранятся, но посетители не увидят его в PWA.'
  }[action];
  if(!message||!confirm(message))return;
  lifecycleBusy=true;render();
  try{
    const response=await fetch(API_BASE+'/v1/admin/routes/'+encodeURIComponent(id)+'/'+action,{method:'POST',headers:authMediaHeaders(),cache:'no-store'});
    const answer=await response.json().catch(()=>({}));
    const flag={archive:'archived',restore:'restored',unpublish:'unpublished'}[action];
    if(!response.ok||answer[flag]!==true||answer.routeId!==id){
      const errors={ROUTE_ARCHIVED:'Маршрут уже удалён.', ARCHIVE_EXPIRED:'Срок хранения истёк.', NOT_ARCHIVED:'Маршрут уже не в архиве.', NOT_PUBLISHED:'Маршрут уже снят с публикации.', ROUTE_NOT_FOUND:'Маршрут не найден.', ROUTE_ID_CONFLICT:'Обнаружен конфликт ID. Обратитесь к администратору.', DUPLICATE_ROUTE_NAME:'Нельзя восстановить: маршрут с таким названием уже существует. Сначала переименуйте активный маршрут.', UNAUTHORIZED:'Сессия истекла. Войдите снова.'};
      throw new Error(errors[answer.error]||'Сервер не подтвердил операцию (HTTP '+response.status+').');
    }
    routes=routes.filter(r=>r.id!==id);savedSnapshots.delete(id);pendingRouteIds.delete(id);
    if(currentRoute===id){currentRoute=null;currentPoint=null;}
    routeFilter=action==='restore'?'all':action==='archive'?'archive':'hidden';
    if(action!=='restore')notifyPublicCatalog();
    notice({archive:'Маршрут перемещён в архив на 30 дней.',restore:'Маршрут восстановлен как черновик.',unpublish:'Маршрут снят с публикации.'}[action]);
  }catch(error){notice(error.message||'Ошибка сервера.');}
  finally{
    lifecycleBusy=false;cloudRoutesState='idle';await loadCloudRoutes();
  }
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
  const migrated=seedWalkAnchors(copy,true);
  currentRoute = routeId;
  currentPoint = null;
  tab = 'main';
  screen = 'route';
  render();
  notice(migrated?'Маршрут загружен. Созданы опорные точки; проверьте и сохраните черновик.':'Маршрут загружен из YDB.');
}

async function authRequest(path,options={}){
  if(!API_BASE)throw new Error('Вход будет доступен после подключения серверной авторизации.');
  const res=await fetch(API_BASE+path,{...options,headers:{'Accept':'application/json',...(options.body?{'Content-Type':'application/json'}:{}),...(sessionToken?{'Authorization':'Bearer '+sessionToken}:{}),...options.headers},cache:'no-store'});
  if(!res.ok){if(res.status===401||res.status===403)throw new Error('Неверный логин или пароль.');throw new Error('Не удалось связаться с сервером авторизации.');}
  return res.json().catch(()=>({}));
}
function loginView(){return `<div class="login-page"><div class="login-panel"><div class="login-overline">Город музыки и театров</div><h2>Вход в админ-панель приложения</h2><form id="login-form" autocomplete="on"><div class="field"><label for="cms-login">Логин</label><input id="cms-login" name="username" autocomplete="username" required autofocus></div><div class="field"><label for="cms-password">Пароль</label><input id="cms-password" name="password" type="password" autocomplete="current-password" required></div>${authError?`<p class="login-error" role="alert">${escapeHTML(authError)}</p>`:''}<button type="submit" class="btn primary login-submit">Войти</button></form></div></div>`;}
async function checkSession(){
  resetEditorMapConfig();authState='checking';render();
  if(!sessionToken){authState='unauthenticated';render();return;}
  try{const response=await authRequest('/v1/admin/session');authState=response.authenticated===true?'authenticated':'unauthenticated';}
  catch{authState='unauthenticated';sessionToken='';sessionStorage.removeItem(SESSION_KEY);}
  render();
}
async function logout(){
  try{await authRequest('/v1/admin/logout',{method:'POST'});}catch(e){console.warn('Сервер не подтвердил выход',e);}
  sessionToken='';sessionStorage.removeItem(SESSION_KEY);resetEditorMapConfig();
  authState='unauthenticated';authError='';screen='home';cloudRoutes={drafts:[],publications:[],hiddenPublications:[],archive:[]};routeFilter='all';cloudRoutesState='idle';render();
}

// Изменения маршрута не записываются в localStorage: только явно в YDB.
const persist=()=>{syncPublicationFooter();};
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
const CONTEXT_FIELDS=['contextBefore','contextAccent','contextAfter'];
function contextFields(p){
  if(CONTEXT_FIELDS.every(k=>typeof p[k]==='string'))return Object.fromEntries(CONTEXT_FIELDS.map(k=>[k,p[k]]));
  const parts=String(p.context||'').trim().split(/\n\s*\n/).map(x=>x.trim()).filter(Boolean);
  return {contextBefore:parts[0]||'',contextAccent:parts[1]||'',contextAfter:parts.slice(2).join('\n\n')};
}
function updateContextField(p,key,value){
  Object.assign(p,contextFields(p),{[key]:value});
  // Keep the full text for older clients. Explicit fields are authoritative in v27.
  p.context=CONTEXT_FIELDS.map(k=>p[k].trim()).filter(Boolean).join('\n\n');
}
function contextEditor(p){
  const c=contextFields(p);
  return `<div class="panel"><h3>Контекст точки</h3><p class="sub">Историко-культурный контекст отображается после галереи и перед интересным фактом. Можно выделить один абзац вертикальной бордовой линией: текст до него поместите в верхнее поле, выделяемый текст — в среднее, текст после него — в нижнее. Если выделение не требуется, заполните только верхнее поле.</p>${input('Текст контекста','contextBefore',c.contextBefore,'Разделяйте абзацы пустой строкой.',{large:true,rows:5})}<div class="context-accent-field">${input('Выделенный абзац','contextAccent',c.contextAccent,'Этот абзац будет отмечен вертикальной бордовой линией.',{large:true})}</div>${input('Текст после выделенного абзаца','contextAfter',c.contextAfter,'Продолжение контекста обычным текстом.',{large:true,rows:5})}</div>`;
}
function isPublishedRoute(id,cloud=cloudRoutes){
 return !!id && (cloud.publications||[]).some(row=>routeIdOf(row)===id);
}
function publicationFooter(published){
 const state=publicationState(),cls=state.kind==='clean'?'published-confirmed':state.kind==='busy'?'':'primary';
 return `<div class="footerbar editor-footer publish-footer" data-publication-footer><div><strong data-publication-heading>${published?'Обновление публикации':'Публикация маршрута'}</strong><p class="muted" data-publication-status role="status">${escapeHTML(publicationStatus(state))}</p><p class="muted" data-publication-date>${escapeHTML(publicationDate(state))}</p></div><div class="actions"><button type="button" class="btn ${cls}" data-action="publish" ${state.disabled?'disabled':''}>${state.label}</button></div></div>`;
}
function editorFooter(isPoint=false){
 const next={main:['about','Сохранить и перейти к контексту'],about:['walk','Сохранить и перейти к пешеходному пути'],walk:['points','Сохранить и перейти к точкам']}[tab];
 const actions=button('Предпросмотр','preview')+button('Сохранить черновик','save');
 const published=isPublishedRoute(route()?.id);
 const update=published?publicationFooter(true):'';
 if(isPoint)return `<div class="footerbar editor-footer"><p class="muted">Изменения точки сохраняются в черновике маршрута.</p><div class="actions">${actions}${button('Сохранить и вернуться к точкам','save-next:points','primary')}</div></div>`+update;
 if(next)return `<div class="footerbar editor-footer"><p class="muted">Изменения видны только редактору до публикации маршрута.</p><div class="actions">${actions}${button(next[1],'save-next:'+next[0],'primary')}</div></div>`+update;
 return `<div class="footerbar editor-footer"><p class="muted">Сохраните изменения или проверьте маршрут в предпросмотре.</p><div class="actions">${button('Предпросмотр','preview')}${button('Сохранить черновик','save','primary')}</div></div>`+publicationFooter(published);
}
async function saveAndContinue(next){
 if(!['about','walk','points'].includes(next)||savingDraft||publishingRoute)return;
 const r=route(), fromScreen=screen, fromTab=tab, fromPoint=currentPoint;
 if(!r)return;
 const saved=await saveDraftToCloud({refresh:false});
 if(!saved||route()!==r||screen!==fromScreen||tab!==fromTab||currentPoint!==fromPoint)return;
 if(savedSnapshots.get(r.id)!==JSON.stringify(r)){
   notice('Появились новые изменения. Сохраните их перед переходом.');return;
 }
 screen='route';tab=next;currentPoint=null;render();
 window.scrollTo?.(0,0);
}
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
function render(){destroyEditorWalkMap();const app=$('#app');
  const logoutButton=document.querySelector('#logout-button');
  if(logoutButton)logoutButton.hidden=authState!=='authenticated';
  if(authState==='checking'){app.innerHTML='<div class="login-page"><p class="muted">Проверка сессии…</p></div>';return;}
  if(authState!=='authenticated'){app.innerHTML=loginView();return;}
if(screen==='events'){app.innerHTML=eventsList();return}if(screen==='event'){const e=event();if(!e){screen='events';render();return}app.innerHTML=eventEditor(e);return} if(screen==='home'){app.innerHTML=`<div class="shell"><h2>Редактор материалов</h2><p class="sub">Выберите раздел для редактирования.</p><div class="two"><div class="panel"><h3>Маршруты</h3><p class="sub">Точки, истории, фотографии и аудиоспектакли.</p>${button('Открыть маршруты','routes','primary')}</div><div class="panel"><h3>Афиша</h3><p class="sub">Мероприятия, даты, площадки и ссылки.</p>${button('Открыть афишу','events','primary')}</div></div></div>`;return}
if(screen==='routes'){
 app.innerHTML=`<div class="shell"><div class="crumb"><button data-action="home">Главная</button> / Маршруты</div><div class="toolbar"><div><h2>Маршруты</h2><p class="sub">CMS v31 · материалы сохраняются в YDB</p></div>${button('＋ Новый маршрут','new-route','primary')}</div>${cloudRoutesPanel()}<div class="footerbar"><span class="muted">Старые локальные черновики скрыты и не используются. Резервный архив не удалён.</span><div class="actions">${legacyRoutes.length?button('Экспорт старого архива (JSON)','export-legacy'):''}</div></div></div>`;
 return;
}
const r=route();if(!r){screen='routes';render();return}
if(screen==='preview'){app.innerHTML=routePreview(r);void hydratePhotoPreviews();void hydrateAudioPlayers();return;}
if(screen==='point'){const p=point();if(!p){screen='route';render();return}app.innerHTML=`<div class="shell"><div class="crumb"><button data-action="routes">Маршруты</button> / <button data-action="back-route">${escapeHTML(r.name||'Без названия')}</button> / Точка</div><div class="toolbar"><div><h2>${escapeHTML(p.name||'Новая точка')}</h2><p class="sub">Редактор точки маршрута</p></div>${button('← К списку точек','back-route')}</div><div class="panel"><h3>Карточка на карте</h3><div class="two">${input('Историческое название','name',p.name,'Название должно быть уникальным внутри этого маршрута.', {required:true})}${input('Современное название','modernName',p.modernName)}</div><div class="two">${input('Адрес (при необходимости укажите, где вход)','address',p.address,'Например: ул. Зодчего Росси, д. 2, литера А (вход со стороны пл. Островского)',{required:true})}</div>${coordinatesControl(p)}<div data-anchor-details>${anchorEditor(r,p)}</div>${input('Краткое описание','summary',p.summary,'Краткий текст в карточке остановки на карте. Можно оставить пустым.',{large:true})}<hr class="separator"><h3>Аудиофрагмент точки</h3>${input('Название акта','audioTitle',p.audioTitle,'Необязательно. Название отображается рядом с номером акта; номер соответствует порядку точки в маршруте.')}${audioControl('point')}</div><div class="panel"><h3>Подробная информация (i)</h3>${input('Вступительный абзац истории места','lead',p.lead,'Первый выделенный абзац «Истории места».',{large:true})}${input('Основной текст истории','history',p.history,'Основной рассказ в «Истории места». Разделяйте абзацы пустой строкой.',{large:true,rows:6})}${input('Завершающий акцент истории места','accent',p.accent,'Финальный абзац в существующем блоке с фоном и бордовой линией; не путайте с интересным фактом.',{large:true})}${input('Цитата (текст, отображаемый в формате цитаты)','quote',p.quote,'Только текст цитаты.',{large:true})}${input('Автор / источник цитаты','quoteCredit',p.quoteCredit,'Необязательное поле. Отображается под цитатой внутри рамки. Например: А. Ф. Кони «Петербург. Воспоминания старожила».')}</div><div class="panel"><div class="space"><h3>Фотогалерея</h3>${button('＋ Добавить фотографию','add-photo')}</div><p class="sub">Порядок фотографий соответствует порядку показа в PWA. Меняйте его кнопками «Выше» и «Ниже». Подпись и источник перемещаются вместе с фотографией. После загрузки или перестановки сохраните черновик.</p>${p.photos.length?p.photos.map((f,i)=>`<div class="item" data-photo-card="${i}"><div style="flex:1;min-width:0"><strong>Фотография ${i+1}</strong>${photoMediaControl(f,i)}${input('Подпись','photo:'+i+':caption',f.caption)}${input('Автор / источник фотографии','photo:'+i+':credit',f.credit,'Необязательное поле. Отображается вместе с подписью фотографии.')}</div><div class="actions">${button('↑ Выше','photo-up:'+i,'small')}${button('↓ Ниже','photo-down:'+i,'small')}${button('Удалить','photo-delete:'+i,'small danger')}</div></div>`).join(''):'<p class="muted">Фотографий пока нет. В PWA пустая галерея не показывается.</p>'}</div>${contextEditor(p)}<div class="panel"><h3>Интересный факт</h3>${input('Интересный факт','fact',p.fact,'Отдельный блок в конце подробной информации',{large:true})}</div>${editorFooter(true)}</div>`;void hydratePhotoPreviews();void hydrateAudioPlayers();return}
app.innerHTML=`<div class="shell"><div class="crumb"><button data-action="routes">Маршруты</button> / ${escapeHTML(r.name||'Новый маршрут')}</div><div class="toolbar"><div><h2>${escapeHTML(r.name||'Новый маршрут')}</h2><p class="sub">${pendingRouteIds.has(r.id)?'Новый, ещё не сохранён в YDB':'Черновик'} · ${r.points.length} точек</p></div>${button('← К списку','routes')}</div><div class="tabs">${[['main','Кратко о маршруте'],['about','Контекст маршрута'],['walk','Пешеходный путь'],['points','Точки']].map(([v,t])=>`<button class="tab ${tab===v?'active':''}" data-action="tab:${v}">${t}</button>`).join('')}</div>${tab==='main'?`<div class="panel"><h3>Кратко о маршруте</h3>${input('Название маршрута','name',r.name,'Название должно быть уникальным среди всех маршрутов.',{required:true})}${input('Короткий слоган','slogan',r.slogan,'Одна короткая фраза под названием в списке маршрутов.')}${input('Кратко о маршруте','shortDescription',r.shortDescription,'Развёрнутое краткое описание в открытой карточке маршрута.',{large:true,rows:5})}</div>`:tab==='about'?`<div class="panel"><h3>Контекст маршрута</h3>${input('Контекст маршрута','context',r.context,'Историко-культурный рассказ',{large:true,rows:6})}${String(r.intro||'').trim()?`<details class="legacy-intro"><summary>Ранее сохранённый вступительный текст</summary><p class="sub">Этот текст сохранился из прежней версии. Перенесите нужные материалы в краткое описание или контекст, затем очистите поле.</p>${input('Ранее сохранённый текст','intro',r.intro,'',{large:true,rows:4})}</details>`:''}<div class="notes">Начало: <strong>${escapeHTML(r.points[0]?.name||'Пока не задано')}</strong><br>Завершение: <strong>${escapeHTML(r.points.at(-1)?.name||'Пока не задано')}</strong><br>Соответствуют первой и последней точкам маршрута.</div><hr class="separator"><h3>Общий аудиоспектакль</h3>${input('Название аудиоспектакля','audioTitle',r.audioTitle,'Необязательно. По умолчанию — «Аудиоспектакль целиком». Раздел появится после загрузки файла и публикации.')}${audioControl('route')}</div><div class="panel"><div class="space"><h3>Действующие лица</h3>${button('＋ Добавить','add-cast')}</div><p class="sub">Порядок карточек соответствует порядку в PWA. Кнопки «Выше» и «Ниже» перемещают персонажа со всеми материалами. Сохраните черновик, затем опубликуйте.</p>${r.cast.length?r.cast.map((c,i)=>`<div class="item"><div style="flex:1"><strong>Персонаж ${i+1}</strong>${input('Полное имя','cast:'+i+':name',c.name,'Имя в свёрнутом списке действующих лиц')}${input('Краткое имя','cast:'+i+':shortName',c.shortName,'Заголовок раскрытой карточки. Если пусто, используем полное имя.')}${input('Годы жизни','cast:'+i+':lifeDates',c.lifeDates,'Например: 1872–1929. Под кратким именем.')}${input('Возраст на момент событий','cast:'+i+':ageAtEvents',c.ageAtEvents,'Например: 29 лет. Под кратким именем рядом с годами жизни.')}${input('Текст о персонаже','cast:'+i+':text',c.text,'Биография в раскрытой карточке. Разделяйте абзацы пустой строкой.',{large:true})}${input('Актёр озвучивания (необязательно)','cast:'+i+':voiceActor',c.voiceActor||'','Имя актёра в отдельной строке карточки')}<div class="two">${castMediaControl(c,i,'avatar','Аватар персонажа')}${castMediaControl(c,i,'photo','Архивная фотография')}</div>${input('Подпись к архивной фотографии','cast:'+i+':caption',c.caption,'Подпись под архивным фото и в полноэкранном просмотре')}</div><div class="actions">${button('↑ Выше','cast-up:'+i,'small')}${button('↓ Ниже','cast-down:'+i,'small')}${button('Удалить','cast-delete:'+i,'small danger')}</div></div>`).join(''):'<p class="muted">Персонажей пока нет.</p>'}</div>`:tab==='walk'?walkGeoJsonPanel(r):`<div class="panel"><div class="space"><h3>Точки маршрута</h3>${button('＋ Добавить точку','add-point','primary')}</div><p class="sub">Порядок определяет начало, конец и последовательность прохождения маршрута.</p>${r.points.length?r.points.map((p,i)=>`<div class="item"><div><span class="number">ТОЧКА ${String(i+1).padStart(2,'0')}</span><br><strong>${escapeHTML(p.name||'Без названия')}</strong><div class="muted">${escapeHTML(p.address||'Адрес не указан')}</div></div><div class="actions">${button('↑','point-up:'+p.id,'small')}${button('↓','point-down:'+p.id,'small')}${button('Редактировать','edit-point:'+p.id,'small')}${button('Удалить','delete-point:'+p.id,'small danger')}</div></div>`).join(''):'<p class="muted">В маршруте пока нет точек.</p>'}</div>`}${editorFooter()}</div>`;
void hydrateAudioPlayers();
if(tab==='about')void hydratePhotoPreviews();
if(tab==='walk')void hydrateEditorWalkMap(r);
}
// Маршрут: аудиоспектакль также требует временную ссылку на проигрывание.
// Вызывается после рендера в конце render().
function previewParas(value){
 return String(value||'').trim().split(/\n\s*\n/).filter(Boolean).map(block=>`<p>${escapeHTML(block).replace(/\n/g,'<br>')}</p>`).join('');
}
function previewContext(p){
 const c=contextFields(p);
 if(!CONTEXT_FIELDS.some(k=>c[k].trim()))return '';
 return `<h3>Контекст</h3>${previewParas(c.contextBefore)}${c.contextAccent.trim()?`<p class="context-preview-accent">${escapeHTML(c.contextAccent).replace(/\n/g,'<br>')}</p>`:''}${previewParas(c.contextAfter)}`;
}
function routePreview(r){
 const points=Array.isArray(r.points)?r.points:[];
 const current=points.find(p=>p.id===previewPointId)||points[0];
 const cast=Array.isArray(r.cast)?r.cast:[];
 const routePhoto=(f)=>`<div class="item"><div><strong>${escapeHTML(f.caption||f.fileName||'Фотография')}</strong>${f.credit?`<p class="muted">${escapeHTML(f.credit)}</p>`:''}${f.key?`<img data-photo-thumb="${escapeHTML(f.key)}" alt="${escapeHTML(f.caption||f.fileName||'Фотография')}" style="width:min(100%,420px);height:auto;max-height:300px;object-fit:contain;display:block;margin:10px 0;border-radius:8px">`:'<p class="hint">Изображение не загружено.</p>'}</div></div>`;
 return `<div class="shell"><div class="crumb"><button data-action="preview-back">← Вернуться к редактору</button> / Предпросмотр</div>
 <div class="toolbar"><div><h2>${escapeHTML(r.name||'Маршрут без названия')}</h2><p class="sub">Предпросмотр черновика — посетителям не виден. Данные из текущего редактора, в том числе несохранённые.</p></div>${button('← В редактор','preview-back')}</div>
 <div class="panel"><p class="muted">ГОРОД МУЗЫКИ И ТЕАТРОВ</p><h2>${escapeHTML(r.name||'Название маршрута')}</h2>${r.slogan?`<p class="muted">${escapeHTML(r.slogan)}</p>`:''}${previewParas(r.shortDescription)}${r.intro?`<h3>О маршруте</h3>${previewParas(r.intro)}`:''}${r.context?`<h3>Контекст маршрута</h3>${previewParas(r.context)}`:''}
 ${r.audioMedia?.key?`<div class="notes"><strong>Аудиоспектакль:</strong> ${escapeHTML(r.audioTitle||'Аудиоспектакль целиком')}${r.audioMedia?.key?`<audio controls preload="none" data-audio-player="route" data-audio-key="${escapeHTML(r.audioMedia.key)}" style="display:block;max-width:100%;margin-top:8px"></audio>`:''}</div>`:''}</div>
 ${r.walkGeoJson?walkAlignmentMap(r,inspectWalkAlignment(r),true):''}
 ${cast.length?`<div class="panel"><h3>Действующие лица</h3>${cast.map(c=>`<div class="item"><div><h3>${escapeHTML(c.name||'Без имени')}</h3>${c.shortName?`<h4>${escapeHTML(c.shortName)}</h4>`:''}${c.lifeDates||c.ageAtEvents?`<p class="muted">${escapeHTML([c.lifeDates,c.ageAtEvents].filter(Boolean).join(' · '))}</p>`:''}${c.voiceActor?`<p class="muted">Озвучивает: ${escapeHTML(c.voiceActor)}</p>`:''}${previewParas(c.text)}${c.avatarMedia?.key?routePhoto({...c.avatarMedia,caption:'Аватар'}):''}${c.photoMedia?.key?routePhoto({...c.photoMedia,caption:c.caption}):''}${c.caption&&!c.photoMedia?.key?`<p class="muted">${escapeHTML(c.caption,'Подпись под архивным фото и в полноэкранном просмотре')}</p>`:''}</div></div>`).join('')}</div>`:''}
 <div class="panel"><h3>Точки маршрута (${points.length})</h3>${points.length?`<div class="tabs">${points.map((p,i)=>`<button class="tab ${p===current?'active':''}" data-action="preview-point:${escapeHTML(p.id)}">${i+1}. ${escapeHTML(p.name||'Без названия')}</button>`).join('')}</div>`:'<p class="muted">Точки ещё не добавлены.</p>'}
 ${current?`<div class="preview"><p class="muted">${escapeHTML(current.address||'Адрес не указан')}</p><h2>${escapeHTML(current.name||'Точка без названия')}</h2>${current.modernName?`<p>${escapeHTML(current.modernName)}</p>`:''}${previewParas(current.summary)}${current.audioMedia?.key?`<div class="notes">Аудиофрагмент: ${escapeHTML(('Акт '+(points.indexOf(current)+1)+(String(current.audioTitle||'').trim()?' — '+current.audioTitle.trim():'')))}${current.audioMedia?.key?`<audio controls preload="none" data-audio-player="point" data-audio-key="${escapeHTML(current.audioMedia.key)}" style="display:block;max-width:100%;margin-top:8px"></audio>`:''}</div>`:''}<hr class="separator">${current.lead?`<div class="lead">${previewParas(current.lead)}</div>`:''}${previewParas(current.history)}${current.accent?`<p class="accent">${escapeHTML(current.accent)}</p>`:''}${current.quote?`<h3>Цитата</h3><blockquote>${previewParas(current.quote)}${current.quoteCredit?`<cite>${escapeHTML(current.quoteCredit)}</cite>`:''}</blockquote>`:''}${current.photos?.length?`<h3>Фотогалерея</h3>${current.photos.map(routePhoto).join('')}`:''}${previewContext(current)}${current.fact?`<h3>Интересный факт</h3>${previewParas(current.fact)}`:''}</div>`:''}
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
  pendingPhotoUploads.add(photo);syncPublicationFooter();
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

function castMediaControl(person,index,field,label){
 const photo=person[field+'Media'];
 const busy=photo&&pendingPhotoUploads.has(photo), ui=photo?uploadUi(photo):{};
 const key=photo?.key, fileName=photo?.fileName||person[field]||'';
 const status=busy?'Загрузка в облако: '+ui.progress+'%':ui.state==='error'?ui.error:
   key?(photoExistsInSavedRoute(photo)?'Файл сохранён в YDB':'Загружено. Сохраните черновик.'):
   fileName?'Сохранено только имя файла. Загрузите изображение заново.':'JPG, PNG или WebP, до 10 МБ';
 return `<div class="field" data-cast-media="${index}:${field}"><label>${escapeHTML(label)}</label>
   ${key?`<img data-photo-thumb="${escapeHTML(key)}" data-cast-media-index="${index}:${field}" alt="${escapeHTML(label)}" style="width:140px;height:110px;object-fit:contain;display:block">`:''}
   <input type="file" accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" data-file="cast:${index}:${field}" ${busy?'disabled':''}>
   ${fileName?`<span class="hint">${escapeHTML(fileName)}</span>`:''}
   <span class="hint" role="status" data-photo-status>${escapeHTML(status)}</span>
   <div data-photo-meter ${busy?'':'hidden'}><progress value="${ui.progress||0}" max="100"></progress></div>
   ${key||fileName?button('Убрать изображение','cast-media-delete:'+index+'-'+field,'small danger'):''}
 </div>`;
}
async function uploadCastPhoto(file,person,field,inputElement){
 const r=route();
 if(!r||!person||!['avatar','photo'].includes(field)||pendingPhotoUploads.size||savingDraft||publishingRoute)return;
 if(!API_BASE||!sessionToken||authState!=='authenticated'){notice('Для загрузки войдите в CMS.');return;}
 const allowed={'image/jpeg':/\.jpe?g$/i,'image/png':/\.png$/i,'image/webp':/\.webp$/i};
 if(!allowed[file.type]?.test(file.name)||!file.size||file.size>10*1024*1024){notice('Выберите JPG, PNG или WebP до 10 МБ.');inputElement.value='';return;}
 const mediaField=field+'Media';
 const photo=person[mediaField]||(person[mediaField]={});
 if(!person.id)person.id=uid();
 const ownerId='cast-'+person.id;
 const previousKey=photo.key;
 pendingPhotoUploads.add(photo);syncPublicationFooter();inputElement.disabled=true;
 setUploadUi(photo,{state:'uploading',progress:0,error:''});
 const localUrl=URL.createObjectURL(file);
 try{
   const response=await fetch(API_BASE+'/v1/admin/media/upload-url',{
     method:'POST',cache:'no-store',headers:{...authMediaHeaders(),'Content-Type':'application/json'},
     body:JSON.stringify({contentType:file.type,size:file.size,routeId:r.id,pointId:ownerId})
   });
   if(!response.ok)throw new Error('Ошибка получения ссылки (HTTP '+response.status+')');
   const data=await response.json();
   if(typeof data.uploadUrl!=='string'||!data.uploadUrl.startsWith('https://')||typeof data.key!=='string'||!data.key.startsWith('routes/'+r.id+'/images/'+ownerId+'/'))throw new Error('Сервер вернул неожиданный путь файла');
   await uploadWithProgress(data.uploadUrl,file,photo);
   Object.assign(photo,{key:data.key,fileName:file.name,contentType:file.type,size:file.size,routeId:r.id,pointId:ownerId,uploadedAt:new Date().toISOString()});
   person[field]=file.name;
   if(previousKey&&previousKey!==photo.key)rememberMediaCleanup(previousKey);
   releaseLocalPhotoPreview(photo);localPhotoPreviews.set(photo,localUrl);
   setUploadUi(photo,{state:'ready',progress:100,error:''});persist();
   notice('Изображение загружено. Сохраните черновик.');
 }catch(error){
   URL.revokeObjectURL(localUrl);setUploadUi(photo,{state:'error',error:error.message,progress:0});notice(error.message||'Ошибка загрузки');
 }finally{
   pendingPhotoUploads.delete(photo);inputElement.disabled=false;render();
 }
}
function deleteCastPhoto(index,field){
 const person=route()?.cast?.[index];
 if(!person||!['avatar','photo'].includes(field)||savingDraft||publishingRoute||pendingPhotoUploads.size)return;
 if(!confirm('Убрать изображение персонажа из черновика? Опубликованная версия не изменится до публикации.'))return;
 const photo=person[field+'Media'];
 if(photo){releaseLocalPhotoPreview(photo);if(photo.key)rememberMediaCleanup(photo.key);}
 delete person[field+'Media'];person[field]='';persist();render();notice('Изображение убрано. Сохраните черновик.');
}

function mediaControl(label,key,val,accept='audio/*'){
  return `<div class="field"><label>${escapeHTML(label)}</label><input type="file" accept="${accept}" data-file="${escapeHTML(key)}"><span class="hint">${val?'Указан файл: '+escapeHTML(val)+'. ':''}Сейчас сохраняется только название файла, не само изображение или аудио. Фактическая загрузка появится после подключения облачного хранилища.</span></div>`;
}
function coordinatesControl(p){
  const value=p.latitude!=='' && p.longitude!=='' ? `${p.latitude}, ${p.longitude}` : '';
  return `<div class="field"><label for="coordinates">Координаты музейного объекта (широта, долгота)</label><input id="coordinates" type="text" inputmode="decimal" data-coordinates value="${escapeHTML(value)}" placeholder="59.873416, 30.267199" aria-describedby="coordinates-help"><span class="hint" id="coordinates-help">Откройте нужное место на Яндекс Картах, нажмите на него и скопируйте координаты. Вставьте сюда обе цифры целиком, как на карте: сначала широта, затем долгота. Разделять поля не нужно.</span></div>`;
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
  const lines=[];
  let markers=0;
  // GeoJSON, экспортированный из Конструктора Яндекс Карт, может включать
  // нарисованную линию и отдельные маркеры Point. Маркеры не являются
  // остановками CMS: источником их названий, координат и контента остаётся YDB.
  const validPosition=position=>Array.isArray(position)&&position.length>=2&&position.length<=3&&
    position.every(v=>typeof v==='number'&&Number.isFinite(v))&&
    position[0]>=-180&&position[0]<=180&&position[1]>=-90&&position[1]<=90;
  const collect=geometry=>{
    if(!geometry||typeof geometry!=='object')throw new Error('Объект Feature не содержит геометрию.');
    if(geometry.type==='LineString')lines.push(geometry.coordinates);
    else if(geometry.type==='MultiLineString'){
      if(!Array.isArray(geometry.coordinates))throw new Error('Некорректный MultiLineString.');
      lines.push(...geometry.coordinates);
    }else if(geometry.type==='Point'){
      if(!validPosition(geometry.coordinates))throw new Error('Некорректные координаты маркера Point.');
      markers++;
    }else if(geometry.type==='MultiPoint'){
      if(!Array.isArray(geometry.coordinates)||!geometry.coordinates.every(validPosition))
        throw new Error('Некорректные координаты маркеров MultiPoint.');
      markers+=geometry.coordinates.length;
    }else throw new Error('Допустимы только линии пути и точечные маркеры (LineString, MultiLineString, Point, MultiPoint).');
  };
  if(doc.type==='FeatureCollection'){
    if(!Array.isArray(doc.features)||!doc.features.length)throw new Error('Коллекция GeoJSON не содержит объектов.');
    if(doc.features.length>1000)throw new Error('В GeoJSON слишком много объектов (максимум 1 000).');
    for(const f of doc.features){
      if(!f||f.type!=='Feature')throw new Error('Некорректный объект Feature.');
      collect(f.geometry);
    }
  }else if(doc.type==='Feature')collect(doc.geometry);
  else collect(doc);
  if(!lines.length)throw new Error('В GeoJSON нет пешеходной линии (LineString/MultiLineString). Одних маркеров недостаточно.');
  if(lines.length>100)throw new Error('Недопустимое количество линий (максимум 100).');
  let vertices=0;
  for(const line of lines){
    if(!Array.isArray(line)||line.length<2)throw new Error('Каждая линия должна содержать минимум две вершины.');
    vertices+=line.length;
    if(vertices>10000)throw new Error('В файле слишком много вершин (максимум 10 000).');
    if(!line.every(validPosition))throw new Error('Некорректные координаты. Порядок в GeoJSON: [долгота, широта].');
  }
  return {lines:lines.length,vertices,markers};
}
// Линия, координаты объекта и опорная точка сохраняются независимо.
const WALK_POINT_MAX_DISTANCE_M=60;
const WALK_ORDER_EPS_M=10;
function walkLines(doc){
  if(!doc)return [];
  if(doc.type==='FeatureCollection')return doc.features.flatMap(f=>walkLines(f));
  if(doc.type==='Feature')return walkLines(doc.geometry);
  if(doc.type==='LineString')return [doc.coordinates];
  if(doc.type==='MultiLineString')return doc.coordinates;
  // Экспорт Яндекс Конструктора содержит также Point-маркеры; для расчёта пути игнорируем их.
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
// Опорная точка принадлежит конкретной остановке, а не изменяемым координатам объекта.
const WALK_ANCHOR_TOLERANCE_M=2;
const WALK_OBJECT_MOVE_M=10;
const WALK_MATCH_MARGIN_M=15;
function walkPosition(obj){
  if(!obj||obj.latitude==null||obj.longitude==null||String(obj.latitude).trim()===''||String(obj.longitude).trim()==='')return null;
  const lat=Number(obj.latitude),lon=Number(obj.longitude);
  return Number.isFinite(lat)&&Number.isFinite(lon)&&Math.abs(lat)<=90&&Math.abs(lon)<=180?[lon,lat]:null;
}
function walkSegments(doc){
  let length=0;const segments=[];
  for(const line of walkLines(doc)){
    for(let i=1;i<line.length;i++){
      const a=line[i-1],b=line[i],meters=walkMeters(a,b);
      if(meters>0.01)segments.push({a,b,start:length,meters});
      length+=meters;
    }
  }
  return {segments,length};
}
function nearestWalkPosition(position,segments){
  if(!position)return null;
  let best=null;
  for(const s of segments){
    const q=walkProjection(position,s.a,s.b);
    if(!best||q.distance<best.distance)best={distance:q.distance,along:s.start+s.meters*q.t,position:[s.a[0]+(s.b[0]-s.a[0])*q.t,s.a[1]+(s.b[1]-s.a[1])*q.t]};
  }
  return best;
}
function walkMarkers(doc){
  const result=[];
  const visit=(g,props={})=>{
    if(!g)return;
    if(g.type==='FeatureCollection')g.features.forEach(f=>visit(f));
    else if(g.type==='Feature')visit(g.geometry,g.properties||{});
    else if(g.type==='Point'||g.type==='MultiPoint'){
      const positions=g.type==='Point'?[g.coordinates]:g.coordinates;
      positions.forEach(position=>{
        const str=v=>typeof v==='string'?v.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim():'';
        const name=str(props.name)||str(props.iconCaption)||str(props.balloonContentHeader)||str(props.title);
        const address=str(props.address)||str(props.description)||str(props.balloonContent);
        const key=JSON.stringify([position[0],position[1],name,address]);
        result.push({position:position.slice(0,2),name,address,key,index:result.length});
      });
    }
  };
  visit(doc);return result;
}
function walkAnchor(p,projection,source,marker=null){
  const actual=walkPosition(p);
  return {latitude:projection.position[1],longitude:projection.position[0],source,
    ...(marker?{markerKey:marker.key,markerDistanceM:Math.round(projection.distance)}:{}),
    ...(actual?{reference:{latitude:actual[1],longitude:actual[0]}}:{})};
}
function walkContext(r){
  if(!r?.walkGeoJson)return null;
  try{inspectWalkGeoJson(r.walkGeoJson);return walkSegments(r.walkGeoJson);}catch{return null;}
}
function routeStopPosition(r,p){
  // Старые и не имеющие линии маршруты остаются совместимыми; для нового
  // маршрута с линией публикация требует отдельной опорной точки.
  return (r.walkGeoJson&&walkPosition(p.walkAnchor))||walkPosition(p);
}
function markerMatches(p,m){
  const norm=s=>String(s||'').normalize('NFKC').trim().toLowerCase().replace(/\s+/g,' ');
  const name=norm(m.name),address=norm(m.address);
  return !!((name&&[p.name,p.modernName].some(v=>norm(v)===name))||(address&&norm(p.address)===address));
}
function seedWalkAnchors(r,legacyOnly=false){
  const ctx=walkContext(r);if(!ctx?.segments.length)return 0;
  const markers=walkMarkers(r.walkGeoJson);
  const used=new Set(r.points.map(p=>p.walkAnchor?.markerKey).filter(Boolean));
  let count=0;
  for(const p of r.points){
    if(walkPosition(p.walkAnchor)||(legacyOnly&&Object.hasOwn(p,'walkAnchor')))continue;
    const pos=walkPosition(p);if(!pos)continue;
    const available=markers.filter(m=>!used.has(m.key));
    const named=available.filter(m=>markerMatches(p,m));
    let marker=null;
    if(named.length===1&&r.points.filter(other=>markerMatches(other,named[0])).length===1)marker=named[0];
    else if(!named.length){
      const ranked=available.map(m=>({m,d:walkMeters(pos,m.position)})).sort((a,b)=>a.d-b.d);
      const nearest=ranked[0];
      if(nearest&&nearest.d<=WALK_POINT_MAX_DISTANCE_M&&(!ranked[1]||ranked[1].d-nearest.d>=WALK_MATCH_MARGIN_M)&&
        !r.points.some(other=>other!==p&&walkPosition(other)&&(walkMeters(walkPosition(other),nearest.m.position)<nearest.d+WALK_MATCH_MARGIN_M)))marker=nearest.m;
    }
    const projected=nearestWalkPosition(marker?.position||pos,ctx.segments);
    if(!projected||projected.distance>WALK_POINT_MAX_DISTANCE_M)continue;
    p.walkAnchor=walkAnchor(p,projected,marker?'geojson':'projection',marker);
    if(marker)used.add(marker.key);
    count++;
  }
  return count;
}
function walkAnchorWarning(p){
  const pos=walkPosition(p),anchor=walkPosition(p.walkAnchor);
  if(!pos||!anchor)return '';
  const ref=walkPosition(p.walkAnchor.reference),separation=walkMeters(pos,anchor);
  if(ref&&walkMeters(pos,ref)>WALK_OBJECT_MOVE_M)return 'Координаты объекта изменились. Проверьте привязку.';
  if(separation>WALK_POINT_MAX_DISTANCE_M&&!p.walkAnchor.accepted)return 'Объект далеко от опорной точки. Проверьте привязку.';
  return '';
}
function insertWalkPoint(r,p,ctx){
  const proposed=nearestWalkPosition(walkPosition(p.walkAnchor),ctx.segments);
  if(!proposed)return;
  const others=r.points.filter(v=>v!==p);
  const index=others.findIndex(v=>{
    const q=nearestWalkPosition(walkPosition(v.walkAnchor),ctx.segments);
    return q&&q.along>proposed.along+WALK_ORDER_EPS_M;
  });
  others.splice(index<0?others.length:index,0,p);r.points=others;
}
function anchorSuggestion(r,p){
  const ctx=walkContext(r);
  return ctx&&nearestWalkPosition(walkPosition(p),ctx.segments);
}
function walkDistanceLabel(n){
  return n>=1000?(n/1000).toLocaleString('ru-RU',{maximumFractionDigits:1})+' км':Math.round(n)+' м';
}
function walkCandidates(r){
  const ctx=walkContext(r);if(!ctx?.segments.length)return [];
  const used=new Set(r.points.map(p=>p.walkAnchor?.markerKey).filter(Boolean));
  return walkMarkers(r.walkGeoJson).filter(m=>!used.has(m.key)).map(m=>{
    const projection=nearestWalkPosition(m.position,ctx.segments);
    const possible=r.points.find(p=>!p.walkAnchor?.markerKey&&(markerMatches(p,m)||(walkPosition(p)&&walkMeters(walkPosition(p),m.position)<15)));
    return {...m,projection,possible};
  }).filter(m=>m.projection).sort((a,b)=>a.projection.along-b.projection.along||a.index-b.index);
}
function markerPoint(r,m){
  const p=pointTemplate();
  p.name=m.name||'Остановка '+(m.index+1);
  // Яндекс помещает категорию перед адресом в description.
  p.address=m.address.replace(/^(Музей|Достопримечательность|Баня|Библиотека);\s*/i,'');
  p.latitude=String(m.position[1]);p.longitude=String(m.position[0]);
  p.walkAnchor=walkAnchor(p,m.projection,'geojson',m);
  return p;
}
function addWalkCandidates(r,candidates){
  const ctx=walkContext(r);if(!ctx)return 0;
  const keys=new Set(r.points.map(p=>p.walkAnchor?.markerKey).filter(Boolean));
  const next={...r,points:[...r.points]};let added=0;
  for(const m of candidates){
    if(keys.has(m.key)||m.possible)continue;
    const p=markerPoint(r,m);
    if(next.points.some(q=>normalizedTitle(q.name)===normalizedTitle(p.name)))continue;
    insertWalkPoint(next,p,ctx);keys.add(m.key);added++;
  }
  if(new Blob([JSON.stringify(next)]).size>512*1024)throw new Error('Маршрут превышает лимит документа 512 КБ.');
  r.points=next.points;return added;
}
function walkMapEntries(r,report){
  const candidates=walkCandidates(r);
  const items=[...report.points.map(p=>({...p,kind:'stop',sort:p.valid?p.along:Infinity})),
    ...candidates.map(m=>({kind:'candidate',marker:m,sort:m.projection.along}))].sort((a,b)=>a.sort-b.sort);
  return items.map((item,i)=>({...item,number:i+1}));
}
// Конфигурация карты является временной частью авторизованной сессии.
// Запрашиваем её только при открытии карты; нет ручного ввода, публичного fallback или записи в хранилища.
let editorMapConfig={token:null,state:'idle',key:'',promise:null};
function resetEditorMapConfig(){
  editorMapConfig={token:null,state:'idle',key:'',promise:null};
  editorMapDragging=false;editorMapForceScheme=false;editorShowObjects=true;
}
function editorMapKey(){
  return authState==='authenticated'&&sessionToken&&editorMapConfig.token===sessionToken&&editorMapConfig.state==='ready'?editorMapConfig.key:'';
}
async function ensureEditorMapConfig(){
  if(authState!=='authenticated'||!sessionToken)return '';
  if(editorMapConfig.token!==sessionToken)editorMapConfig={token:sessionToken,state:'idle',key:'',promise:null};
  const config=editorMapConfig;
  if(config.promise)return config.promise;
  if(config.state!=='idle')return editorMapKey();
  config.state='loading';
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),10000);
  config.promise=(async()=>{
    try{
      const data=await authRequest('/v1/admin/config',{signal:controller.signal});
      const key=typeof data.yandexMapsApiKey==='string'?data.yandexMapsApiKey.trim():'';
      config.key=data.mapsEnabled===true?key:'';
      config.state=config.key?'ready':'disabled';
    }catch{config.state='error';config.key='';}
    finally{clearTimeout(timer);config.promise=null;}
    return editorMapConfig===config?editorMapKey():'';
  })();
  return config.promise;
}
let editorWalkMap=null,editorWalkMapPromise=null,editorSdkKey='',editorMapDragging=false,editorMapForceScheme=false,editorShowObjects=true;
let editorObjectOverlays=[];
// Отображаем расхождение только в пределах локальной схемы; дальние ошибки остаются в проверке.
function showWalkObject(item){return !!(item.valid&&item.actual&&item.objectDistance>10&&item.objectDistance<500);}
function walkObjectToggle(){return '<button type="button" class="btn small" data-action="walk-toggle-objects" aria-pressed="'+editorShowObjects+'">'+(editorShowObjects?'Скрыть расположение объектов':'Показать расположение объектов')+'</button>'; }
function toggleWalkObjects(r){
  editorShowObjects=!editorShowObjects;
  if(editorWalkMap){for(const overlay of editorObjectOverlays){if(editorShowObjects)editorWalkMap.geoObjects.add(overlay);else editorWalkMap.geoObjects.remove(overlay);}}
  const fallback=document.querySelector('[data-walk-map-fallback]');if(fallback)fallback.innerHTML=walkAlignmentMap(r,inspectWalkAlignment(r),false,editorShowObjects);
  const toggle=document.querySelector('[data-walk-object-toggle]');if(toggle)toggle.innerHTML=walkObjectToggle();
  const legend=document.querySelector('[data-walk-object-legend]');if(legend)legend.hidden=!editorShowObjects;
}
function editorMapControls(mode){
  if(mode==='map')return button('Показать схему','walk-map-view','small')+button(editorMapDragging?'Завершить перемещение':'Переместить остановки','walk-map-edit','small');
  if(mode==='scheme')return button('Показать карту','walk-map-view','small');
  if(mode==='error')return button('Повторить загрузку карты','walk-map-retry','small');
  return '';
}
function destroyEditorWalkMap(){
  if(editorWalkMap){try{editorWalkMap.destroy();}catch{}editorWalkMap=null;}
  editorObjectOverlays=[];
}
function loadEditorYandexMap(){
  const key=editorMapKey();
  if(!key)return Promise.reject(new Error('Map configuration unavailable'));
  if(editorSdkKey&&editorSdkKey!==key)return Promise.reject(new Error('MAP_KEY_CHANGED'));
  if(window.ymaps){editorSdkKey=key;return new Promise((resolve,reject)=>window.ymaps.ready(()=>resolve(window.ymaps),reject));}
  if(editorWalkMapPromise)return editorWalkMapPromise;
  editorSdkKey=key;
  editorWalkMapPromise=new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.src='https://api-maps.yandex.ru/2.1/?lang=ru_RU&apikey='+encodeURIComponent(key);
    script.async=true;
    let done=false;
    const finish=(error)=>{if(done)return;done=true;clearTimeout(timer);if(error){script.remove();reject(error);}else resolve(window.ymaps);};
    const timer=setTimeout(()=>finish(new Error('Карта не ответила.')),12000);
    script.onerror=()=>finish(new Error('Яндекс Карты недоступны.'));
    script.onload=()=>window.ymaps?window.ymaps.ready(()=>finish(),()=>finish(new Error('Ошибка API карты.'))):finish(new Error('API не загрузился.'));
    document.head.append(script);
  }).catch(error=>{editorWalkMapPromise=null;if(!window.ymaps)editorSdkKey='';throw error;});
  return editorWalkMapPromise;
}
function focusWalkCandidate(index){
  const el=document.getElementById('walk-candidate-'+index);
  if(el){el.scrollIntoView({block:'center',behavior:'smooth'});el.focus({preventScroll:true});}
}
async function hydrateEditorWalkMap(r){
  const host=document.querySelector('[data-walk-map-host]');
  if(!host||editorMapForceScheme)return;
  const status=document.querySelector('[data-walk-map-status]'),fallback=document.querySelector('[data-walk-map-fallback]'),controls=document.querySelector('[data-walk-map-controls]');
  const token=sessionToken;
  const active=()=>host.isConnected&&route()===r&&authState==='authenticated'&&sessionToken===token&&!editorMapForceScheme;
  if(!active())return;
  try{
    const key=await ensureEditorMapConfig();
    if(!active())return;
    if(!key){
      if(status)status.textContent=editorMapConfig.state==='disabled'?'Карта не настроена на сервере. Можно продолжить по схеме.':'Не удалось получить настройки карты. Можно продолжить по схеме.';
      if(controls)controls.innerHTML=editorMapControls('error');
      return;
    }
    if(status)status.textContent='Загружаем Яндекс Карту…';
    const ymaps=await loadEditorYandexMap();
    if(!active())return;
    const report=inspectWalkAlignment(r);if(!report.lines?.length)return;
    const toMap=p=>[p[1],p[0]];
    host.hidden=false;
    const map=new ymaps.Map(host,{center:toMap(report.lines[0][0]),zoom:15,controls:['zoomControl','fullscreenControl']},{suppressMapOpenBlock:true});
    editorWalkMap=map;
    for(const line of report.lines)map.geoObjects.add(new ymaps.Polyline(line.map(toMap),{}, {strokeColor:'#a45d3f',strokeWidth:5,strokeOpacity:0.9}));
    const items=walkMapEntries(r,report);
    for(const item of items){
      if(item.kind==='candidate'){
        const m=item.marker;
        const pin=new ymaps.Placemark(toMap(m.projection.position),{iconContent:String(item.number),hintContent:escapeHTML(m.name||'Новая остановка')},{preset:'islands#orangeCircleIcon',openBalloonOnClick:false});
        pin.events.add('click',()=>focusWalkCandidate(m.index));map.geoObjects.add(pin);continue;
      }
      if(!item.valid)continue;
      const p=item.point,bad=item.tooFar||item.outOfOrder;
      const pin=new ymaps.Placemark(toMap(item.position),{iconContent:String(item.number),hintContent:escapeHTML(p.name||'Остановка')},{preset:bad?'islands#redCircleIcon':'islands#greenCircleIcon',draggable:editorMapDragging,openBalloonOnClick:false});
      pin.events.add('click',()=>{if(editorMapDragging)return;currentPoint=p.id;screen='point';render();window.scrollTo(0,0);});
      pin.events.add('dragend',()=>{
        if(!editorMapDragging||route()!==r)return;
        const coord=pin.geometry.getCoordinates();
        applyWalkAnchor(r,p,[coord[1],coord[0]],'manual');render();
      });
      map.geoObjects.add(pin);
      if(showWalkObject(item)){
        const link=new ymaps.Polyline([toMap(item.position),toMap(item.actual)],{hintContent:'Расстояние до объекта: '+walkDistanceLabel(item.objectDistance)+' (не пешеходный путь)'},{strokeColor:'#777777',strokeWidth:2,strokeStyle:'shortdash'});
        const objectPin=new ymaps.Placemark(toMap(item.actual),{hintContent:escapeHTML('Расположение объекта: '+p.name+' · '+walkDistanceLabel(item.objectDistance)+' от остановки')},{preset:'islands#grayDotIcon',openBalloonOnClick:false,zIndex:50});
        objectPin.events.add('click',()=>{if(editorMapDragging)return;currentPoint=p.id;screen='point';render();window.scrollTo(0,0);});
        editorObjectOverlays.push(link,objectPin);
        if(editorShowObjects){map.geoObjects.add(link);map.geoObjects.add(objectPin);}
      }
    }
    const bounds=map.geoObjects.getBounds();if(bounds)await map.setBounds(bounds,{checkZoomRange:true,zoomMargin:35});
    if(!active()||editorWalkMap!==map)return;
    if(fallback)fallback.hidden=true;
    if(controls)controls.innerHTML=editorMapControls('map');
    if(status)status.textContent=editorMapDragging?'Перетащите остановку — она привяжется к линии.':'Нажмите на остановку, чтобы открыть карточку.';
  }catch(error){
    if(!active())return;
    destroyEditorWalkMap();host.hidden=true;if(fallback)fallback.hidden=false;
    if(status)status.textContent=error.message==='MAP_KEY_CHANGED'?'Настройки карты изменились. Сохраните черновик и обновите страницу.':'Карта недоступна. Можно продолжить по схеме.';
    if(controls)controls.innerHTML=error.message==='MAP_KEY_CHANGED'?'':editorMapControls('error');
  }
}
function anchorEditor(r,p){
  if(!r.walkGeoJson)return '';
  const a=walkPosition(p.walkAnchor),s=anchorSuggestion(r,p),warning=walkAnchorWarning(p);
  const ctx=walkContext(r),nearest=a&&ctx&&nearestWalkPosition(a,ctx.segments);
  const bad=!a||!nearest||nearest.distance>WALK_ANCHOR_TOLERANCE_M;
  const actual=walkPosition(p);
  const options=(ctx?walkMarkers(r.walkGeoJson):[]).filter(m=>!r.points.some(q=>q!==p&&q.walkAnchor?.markerKey===m.key));
  return `<div class="anchor-status ${bad||warning?'review':'good'}"><div class="space"><div><strong>${bad?'Привяжите остановку к маршруту':warning?'Проверьте привязку остановки':'✓ Остановка согласована с маршрутом'}</strong>
  ${warning?`<p>${escapeHTML(warning)}</p>`:''}${a&&actual?`<span class="anchor-distance">Расстояние до объекта: ${walkDistanceLabel(walkMeters(a,actual))}</span>`:''}</div>${button('К маршруту','anchor-walk','small')}</div>
  ${bad&&s?button('Привязать к ближайшей линии','anchor-project:'+escapeHTML(p.id),'primary'):''}
  <details ${bad||warning?'open':''}><summary>Настройки привязки</summary>
    <p class="hint">Координаты остановки не меняются при редактировании адреса или координат объекта.</p>
    <p>Опорная точка: ${a?escapeHTML(a[1].toFixed(7)+', '+a[0].toFixed(7)):'не задана'}</p>
    ${s?`<p>Ближайшее место на линии: ${walkDistanceLabel(s.distance)} от объекта.</p>`:''}
    <div class="actions">${s&&a?button('Перепривязать к ближайшей линии','anchor-project:'+escapeHTML(p.id)):''}${button('Задать вручную','anchor-manual:'+escapeHTML(p.id))}${a&&warning?button('Оставить опорную точку','anchor-keep:'+escapeHTML(p.id)):''}</div>
    ${options.length?`<div class="field"><label>Маркер из GeoJSON</label><select data-anchor-marker="${escapeHTML(p.id)}"><option value="">Выберите маркер…</option>${options.map(m=>`<option value="${m.index}" ${p.walkAnchor?.markerKey===m.key?'selected':''}>${escapeHTML(m.name||m.address||'Маркер '+(m.index+1))}</option>`).join('')}</select></div>`:''}
  </details></div>`;
}
function applyWalkAnchor(r,p,position,source,marker=null){
  const ctx=walkContext(r),projection=ctx&&nearestWalkPosition(position,ctx.segments);
  if(!projection){notice('Нет корректной линии для привязки.');return false;}
  const actual=walkPosition(p),gap=actual?walkMeters(actual,projection.position):0;
  if((projection.distance>WALK_POINT_MAX_DISTANCE_M||gap>WALK_POINT_MAX_DISTANCE_M)&&!confirm('Расстояние до точки на линии велико. Это не маршрут к объекту. Создать привязку для проверки?'))return false;
  const isNew=!walkPosition(p.walkAnchor);
  const previousKey=p.walkAnchor?.markerKey;
  p.walkAnchor=walkAnchor(p,projection,source,marker);
  if(!marker&&previousKey)p.walkAnchor.markerKey=previousKey;
  if(isNew)insertWalkPoint(r,p,ctx);
  persist();return true;
}
function inspectWalkAlignment(r){
  if(!r?.walkGeoJson)return {available:false,issues:[],warnings:[],points:[]};
  const ctx=walkContext(r);
  if(!ctx?.segments.length)return {available:true,issues:['Некорректный GeoJSON или нет ненулевых участков.'],warnings:[],points:[]};
  const lines=walkLines(r.walkGeoJson),issues=[],warnings=[],points=[];
  let previousDistanceAlong=-Infinity;
  for(let i=0;i<r.points.length;i++){
    const p=r.points[i],title='Точка '+(i+1)+' «'+(p.name||'Без названия')+'»',actual=walkPosition(p),position=walkPosition(p.walkAnchor);
    if(!position){
      issues.push(title+': опорная точка не задана.');
      points.push({point:p,index:i,valid:false,actual});continue;
    }
    const best=nearestWalkPosition(position,ctx.segments);
    const tooFar=best.distance>WALK_ANCHOR_TOLERANCE_M;
    const outOfOrder=best.along+WALK_ORDER_EPS_M<previousDistanceAlong;
    if(tooFar)issues.push(title+': опорная точка отстоит от линии на '+Math.round(best.distance)+' м. Перепривяжите её.');
    if(outOfOrder)issues.push(title+': нарушен порядок прохождения.');
    const warning=walkAnchorWarning(p);
    if(warning)warnings.push(title+': '+warning);
    points.push({point:p,index:i,valid:true,position,actual,distance:best.distance,along:best.along,tooFar,outOfOrder,warning,objectDistance:actual?walkMeters(actual,position):null});
    previousDistanceAlong=Math.max(previousDistanceAlong,best.along);
  }
  if(points.length){
    const first=points[0],last=points.at(-1),endLine=lines.at(-1);
    if(first.valid&&walkMeters(first.position,lines[0][0])>WALK_POINT_MAX_DISTANCE_M)issues.push('Начало линии дальше 60 м от первой остановки.');
    if(last.valid&&walkMeters(last.position,endLine.at(-1))>WALK_POINT_MAX_DISTANCE_M)issues.push('Конец линии дальше 60 м от последней остановки.');
  }
  return {available:true,issues,warnings,points,lines,length:ctx.length};
}
function walkAlignmentMap(r,alignment,publicView=false,showObjects=true){
  if(!alignment.lines?.length)return '';
  const linePositions=alignment.lines.flat();
  const mapItems=walkMapEntries(r,alignment);
  const candidates=publicView?[]:mapItems.filter(item=>item.kind==='candidate');
  const positions=[...linePositions,...alignment.points.filter(v=>v.valid).map(v=>v.position),...candidates.map(v=>v.marker.projection.position),...(!publicView&&showObjects?alignment.points.filter(showWalkObject).map(v=>v.actual):[])];
  const latCenter=positions.reduce((sum,p)=>sum+p[1],0)/positions.length;
  const sx=Math.max(0.01,Math.cos(latCenter*Math.PI/180));
  const xs=positions.map(p=>p[0]*sx),ys=positions.map(p=>p[1]);
  const loX=Math.min(...xs),hiX=Math.max(...xs),loY=Math.min(...ys),hiY=Math.max(...ys);
  const width=Math.max(hiX-loX,0.00005),height=Math.max(hiY-loY,0.00005);
  const scale=Math.min(560/width,260/height);
  const project=p=>[300+(p[0]*sx-(loX+hiX)/2)*scale,150-(p[1]-(loY+hiY)/2)*scale];
  const paths=alignment.lines.map(line=>{
    const pairs=line.map(project);
    return `<polyline points="${pairs.map(a=>a.map(v=>v.toFixed(2)).join(',')).join(' ')}" fill="none" stroke="#b36b42" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>`;
  }).join('');
  const markers=alignment.points.filter(p=>p.valid).map(p=>{
    const [x,y]=project(p.position),bad=p.tooFar||p.outOfOrder;
    return `<g><circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="10" fill="${bad?'#ae3939':'#287d62'}" stroke="white" stroke-width="2"/><text x="${x.toFixed(2)}" y="${(y+3.5).toFixed(2)}" font-size="10" fill="white" font-weight="bold" text-anchor="middle">${publicView?p.index+1:(mapItems.find(v=>v.kind==='stop'&&v.point.id===p.point.id)?.number??p.index+1)}</text><title>${escapeHTML((p.point.name||'Точка')+' — '+Math.round(p.distance)+' м от линии')}</title></g>`;
  }).join('');
  const unbound=candidates.map(({marker,number})=>{const [x,y]=project(marker.projection.position);return `<g><circle cx="${x}" cy="${y}" r="9" fill="#c48735" stroke="white" stroke-width="2"/><text x="${x}" y="${y+3.5}" font-size="10" fill="white" text-anchor="middle">${number}</text><title>${escapeHTML(marker.name||'Доступная остановка')}</title></g>`;}).join('');
  const objects=publicView||!showObjects?'':alignment.points.filter(showWalkObject).map(p=>{
    const [x,y]=project(p.actual);
    const link=p.valid?project(p.position):null;
    return `<g>${link?`<line x1="${x}" y1="${y}" x2="${link[0]}" y2="${link[1]}" stroke="#777" stroke-dasharray="4 3"/>`:''}<circle cx="${x}" cy="${y}" r="5" fill="#6b7280" stroke="white" stroke-width="1"/><title>${escapeHTML((p.point.name||'Точка')+' — расположение объекта, '+walkDistanceLabel(p.objectDistance)+' от остановки; пунктир не является пешеходным путём')}</title></g>`;
  }).join('');
  return `<div style="margin:14px 0">${publicView?'<strong>Предпросмотр остановок прогулки</strong><p class="hint">Схема, не карта улиц.</p>':''}<svg viewBox="0 0 600 300" role="img" aria-label="Схема GeoJSON и точек маршрута" style="width:100%;height:auto;max-height:380px;background:#f6f3ef;border:1px solid #d9d4cd;border-radius:10px">${paths}${objects}${unbound}${markers}</svg></div>`;
}
function walkAlignmentPanel(r){
  if(!r.walkGeoJson)return '';
  const report=inspectWalkAlignment(r),available=walkCandidates(r),items=walkMapEntries(r,report);
  const eligible=available.filter(m=>!m.possible&&!r.points.some(p=>normalizedTitle(p.name)===normalizedTitle(m.name)));
  const incomplete=available.length>0;
  // During ongoing import, endpoint warnings are expected; keep full publication validation.
  const relevant=report.issues.filter(t=>!(incomplete&&/^(Начало|Конец) линии/.test(t)));
  const status=relevant.length?`<div class="walk-alert error"><strong>Необходимо проверить маршрут перед публикацией</strong><ul>${relevant.map(t=>'<li>'+escapeHTML(t)+'</li>').join('')}</ul></div>`:
    incomplete?`<div class="walk-alert"><strong>Добавьте оставшиеся остановки или выберите нужные маркеры.</strong></div>`:r.points.length?`<div class="walk-alert success"><strong>✓ Остановки согласованы с линией</strong></div>`:'';
  const warnings=report.warnings.length?`<div class="walk-alert"><strong>Требуют внимания (публикацию не блокируют)</strong><ul>${report.warnings.map(t=>'<li>'+escapeHTML(t)+'</li>').join('')}</ul></div>`:'';
  const rows=items.map(({kind,point:p,index,valid,tooFar,outOfOrder,warning,objectDistance,marker:m,number})=>{
    if(kind==='candidate'){
      const duplicate=m.possible||r.points.find(p=>normalizedTitle(p.name)===normalizedTitle(m.name));
      return `<div class="walk-stop candidate" id="walk-candidate-${m.index}" tabindex="-1"><span class="walk-number pending">${number}</span><div class="walk-stop-text"><strong>${escapeHTML(m.name||'Маркер '+(m.index+1))}</strong><span>${escapeHTML(m.address)}</span>${m.projection.distance>WALK_POINT_MAX_DISTANCE_M?`<span class="walk-review">До линии: ${walkDistanceLabel(m.projection.distance)} — проверьте маршрут</span>`:''}${duplicate?'<span class="walk-review">Возможно, объект уже добавлен. Выберите маркер в его карточке.</span>':''}</div>${duplicate?button('Открыть','anchor-open:'+escapeHTML(duplicate.id),'small'):button('Добавить','anchor-add-marker:'+m.index,'small')}</div>`;
    }
    const bad=!valid||tooFar||outOfOrder;
    return `<div class="walk-stop"><span class="walk-number ${bad?'problem':''}">${number}</span><div class="walk-stop-text"><strong>${escapeHTML(p.name||'Без названия')}</strong><span>${escapeHTML(p.address||'Адрес не указан')}</span><span class="${bad||warning?'walk-review':'walk-ok'}">${bad?'Нужно настроить остановку':warning?'Проверьте координаты':'✓ Согласовано'}${objectDistance!=null?' · '+walkDistanceLabel(objectDistance)+' от объекта':''}</span></div>${button('Открыть','anchor-open:'+escapeHTML(p.id),'small')}</div>`;
  }).join('');
  return `<div class="panel walk-panel"><div class="space walk-map-heading"><h3>Маршрут на карте</h3><div class="actions" data-walk-map-controls>${editorMapControls(editorMapForceScheme?'scheme':'loading')}</div></div>
    <p class="hint" data-walk-map-status role="status">${editorMapForceScheme?'Схема маршрута.':'Подключаем карту…'}</p>
    <div class="walk-map-host" data-walk-map-host hidden></div><div data-walk-map-fallback>${walkAlignmentMap(r,report,false,editorShowObjects)}</div>
    <div class="walk-legend"><span><i class="walk-number"></i>Остановка маршрута</span><span><i class="walk-number pending"></i>Можно добавить</span><span><i class="walk-number problem"></i>Проверить привязку</span>${report.points.some(showWalkObject)?`<div class="walk-object-legend" data-walk-object-legend ${editorShowObjects?'':'hidden'}><span><i class="walk-object-dot"></i>Расположение объекта</span><span><i class="walk-object-link"></i>Расстояние до объекта (не пешеходный путь)</span></div><div data-walk-object-toggle>${walkObjectToggle()}</div>`:''}</div>
    ${status}${warnings}
    <div class="space walk-stops-heading"><h3>Остановки маршрута</h3>${eligible.length?button('Добавить '+(r.points.length?'оставшиеся ':'все ')+'('+eligible.length+')','anchor-add-all','primary'):''}</div>
    <p class="hint">Номера показывают предлагаемую последовательность по линии. Фактический порядок карточек — во вкладке «Точки».</p>${rows||'<p class="muted">Добавьте точку вручную во вкладке «Точки».</p>'}
    ${report.points.some(p=>!p.valid)?button('Привязать недостающие остановки','anchor-seed'):''}
    ${report.points.some(p=>p.outOfOrder)?button('Упорядочить по линии','anchor-sort'):''}
    <details class="walk-technical"><summary>Проверка маршрута</summary>${report.issues.length?`<ul>${report.issues.map(t=>'<li>'+escapeHTML(t)+'</li>').join('')}</ul>`:'<p>Ошибок геометрии нет.</p>'}<p class="hint">Публикация требует опоры на линии и корректного порядка. Проверьте начало и конец, а при петлях — последовательность вручную.</p></details>
  </div>`;
}
function walkGeoJsonPanel(r){
  let details=null;try{if(r.walkGeoJson)details=inspectWalkGeoJson(r.walkGeoJson);}catch{}
  const count=details?.markers||0,remaining=details?walkCandidates(r).length:0,linked=count-remaining;
  return `<div class="panel walk-upload"><h3>Пешеходный путь</h3>
    ${details?`<div class="walk-file-success"><div class="walk-file-icon" aria-hidden="true">✓</div><div class="walk-file-name"><strong>Файл загружен</strong><span>${escapeHTML(r.walkGeoJsonName||'Маршрут.geojson')}</span><small>${details.lines} линий · ${details.vertices} вершин · ${count} маркеров</small></div>${button('Заменить файл','walk-choose-file')}</div>`:`<div class="walk-file-empty"><strong>${r.walkGeoJson?'Файл требует проверки':'Загрузите пешеходный маршрут'}</strong><p>Экспортируйте маршрут из Конструктора Яндекс Карт в формате GeoJSON (до 200 КБ).</p>${button('Выбрать файл','walk-choose-file','primary')}</div>`}
    <input id="walk-geo-file" class="walk-file-input" hidden type="file" accept=".geojson,.json,application/geo+json,application/json" data-walk-geojson aria-label="Загрузить GeoJSON">
    ${count?`<div class="walk-progress"><div class="space"><span>Маркеров добавлено: <strong>${linked} из ${count}</strong></span><span>${remaining?remaining+' осталось':'Все добавлены'}</span></div><progress max="${count}" value="${linked}"></progress></div>`:''}
    ${r.walkGeoJson?`<div class="actions walk-file-actions">${button('Скачать исходный файл','download-geojson','small')}${button('Удалить линию','remove-geojson','small danger')}</div>`:''}
    </div>${walkAlignmentPanel(r)}`;
}
async function loadWalkGeoJson(file,source){
  const r=route();if(!r||!file)return;
  if(!/\.(geojson|json)$/i.test(file.name)){notice('Выберите файл .geojson или .json.');source.value='';return;}
  if(!file.size||file.size>WALK_GEOJSON_MAX_BYTES){notice('Размер GeoJSON должен быть от 1 байта до 200 КБ.');source.value='';return;}
  try{
    const parsed=JSON.parse(await file.text());
    if(route()!==r||savingDraft||publishingRoute||pendingPhotoUploads.size)throw new Error('Маршрут изменился или выполняется сохранение. Повторите импорт.');
    const info=inspectWalkGeoJson(parsed);
    if(!walkSegments(parsed).segments.length)throw new Error('В GeoJSON нет ненулевого участка пути.');
    // В YDB храним GeoJSON в исходной семантике, без зависимости от Object Storage.
    const candidate=JSON.parse(JSON.stringify(r));
    candidate.walkGeoJson=parsed;candidate.walkGeoJsonName=file.name;
    const created=seedWalkAnchors(candidate);
    if(new Blob([JSON.stringify(candidate)]).size>512*1024){
      throw new Error('Маршрут вместе с GeoJSON превышает лимит документа YDB 512 КБ.');
    }
    Object.assign(r,candidate);persist();render();notice(`Файл загружен. Маркеров: ${info.markers}. Проверьте остановки и сохраните черновик.`);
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
function fieldUpdate(target){const path=target.dataset.field;if(!path)return;const obj=screen==='point'?point():route();if(!obj)return;const parts=path.split(':');if(screen==='point'&&CONTEXT_FIELDS.includes(path))updateContextField(obj,path,target.value);else if(parts.length===1)obj[parts[0]]=target.value;else if(parts[0]==='cast')obj.cast[+parts[1]][parts[2]]=target.value;else if(parts[0]==='photo')obj.photos[+parts[1]][parts[2]]=target.value;persist();}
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
  if((savingDraft||publishingRoute)&&(e.target.dataset.audioFile||e.target.dataset.file||e.target.hasAttribute('data-walk-geojson'))){e.target.value='';notice('Дождитесь завершения операции с YDB.');return;}
  if(e.target.hasAttribute('data-coordinates')){
    const p=point();if(!p)return;
    if(!e.target.value.trim()){p.latitude='';p.longitude='';persist();e.target.setCustomValidity('');const details=document.querySelector('[data-anchor-details]');if(details)details.innerHTML=anchorEditor(route(),p);return;}
    const v=parseCoordinates(e.target.value);
    if(!v){e.target.setCustomValidity('Введите две координаты, например: 59.873416, 30.267199');e.target.reportValidity();return;}
    e.target.setCustomValidity('');Object.assign(p,v);e.target.value=`${v.latitude}, ${v.longitude}`;persist();notice(walkAnchorWarning(p)||'Координаты объекта изменены; линия не меняется.');const details=document.querySelector('[data-anchor-details]');if(details)details.innerHTML=anchorEditor(route(),p);return;
  }
  if(e.target.hasAttribute('data-anchor-marker')){
    if(e.target.value==='')return;
    const r=route(),p=r?.points.find(p=>p.id===e.target.dataset.anchorMarker);
    const marker=r&&walkMarkers(r.walkGeoJson)[Number(e.target.value)];
    if(p&&marker&&!r.points.some(q=>q!==p&&q.walkAnchor?.markerKey===marker.key)&&applyWalkAnchor(r,p,marker.position,'geojson',marker))render();
    else e.target.value='';
    return;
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
  if(parts[0]==='cast'&&['avatar','photo'].includes(parts[2])){if(file)void uploadCastPhoto(file,obj.cast?.[Number(parts[1])],parts[2],e.target);return;}
  const filename=file?.name||'';
  if(parts.length===1)obj[parts[0]]=filename;
  else if(parts[0]==='cast' && obj.cast[+parts[1]])obj.cast[+parts[1]][parts[2]]=filename;
  persist();notice('Имя аудио/файла персонажа сохранено; загрузка в облако для этого поля ещё не подключена');
});
document.addEventListener('input',e=>{if(e.target.hasAttribute('data-coordinates'))e.target.setCustomValidity('')});
document.addEventListener('click',e=>{const el=e.target.closest('[data-action]');if(!el)return;if(savingDraft||publishingRoute){notice('Дождитесь завершения операции с YDB.');return;}if(el.dataset.action==='logout'){void logout();return;}if(authState!=='authenticated'||lifecycleBusy)return;const [action,arg]=el.dataset.action.split(':');if(pendingPhotoUploads.size&&['cast-delete','cast-up','cast-down','cast-media-delete','add-cast','tab','delete-point','edit-point','point-up','point-down'].includes(action)){notice('Дождитесь окончания загрузки.');return;}const r=route();switch(action){case'home':if (!leavePendingRoute()) return;screen='home';break;case'routes':if (!leavePendingRoute()) return;screen='routes';void loadCloudRoutes();break;case'refresh-cloud-routes':void loadCloudRoutes();break;case'route-filter':if(['all','published','draft','hidden','archive'].includes(arg))routeFilter=arg;break;case'route-archive':void changeCloudRoute(arg,'archive');return;case'route-restore':void changeCloudRoute(arg,'restore');return;case'route-unpublish':void changeCloudRoute(arg,'unpublish');return;case'open-cloud-draft':if (!leavePendingRoute()) return;void openCloudDraft(arg);return;
case'events':if (!leavePendingRoute()) return;screen='events';break;
case'new-event':{const v=eventTemplate();events.push(v);currentEvent=v.id;persistEvents();screen='event';break}
case'edit-event':currentEvent=arg;screen='event';break;
case'delete-event':if(confirm('Удалить мероприятие из черновиков афиши?')){events=events.filter(v=>v.id!==arg);persistEvents()}break;
case'save-event':{const v=event();if(!v)return;const missing=[['Название',v.title],['Дата',v.date],['Время',v.time],['Площадка',v.venue],['Краткое описание',v.description]].filter(x=>!String(x[1]||'').trim());if(missing.length){notice('Заполните: '+missing.map(x=>x[0]).join(', '));return}if(v.url&& !/^https?:\/\/[^\s]+$/i.test(v.url)){notice('Ссылка должна начинаться с https:// или http://');return}persistEvents();notice('Событие сохранено в этом браузере');return} case'new-route':{if (!leavePendingRoute()) return;const v=routeTemplate();routes.push(v);pendingRouteIds.add(v.id);currentRoute=v.id;screen='route';tab='main';notice('Новый маршрут временный: появится в списке только после успешного сохранения в YDB.');break}case'edit-route':notice('Открывайте маршрут из списка YDB.');return;case'delete-route':if(confirm('Удалить локальный черновик маршрута со всеми точками?')){routes=routes.filter(v=>v.id!==arg);pendingRouteIds.delete(arg);persist()}break;case'back-route':if(pendingPhotoUploads.size){notice('Дождитесь окончания загрузки.');return;}screen='route';tab='points';currentPoint=null;window.scrollTo?.(0,0);break;case'preview':if(pendingPhotoUploads.size){notice('Дождитесь окончания загрузки.');return;}previewReturnScreen=screen;previewPointId=currentPoint;screen='preview';break;case'preview-back':screen=previewReturnScreen;break;case'preview-point':previewPointId=arg;break;case'tab':tab=arg;window.scrollTo?.(0,0);break;case'add-point':{const p=pointTemplate();r.points.push(p);currentPoint=p.id;persist();screen='point';window.scrollTo?.(0,0);break}case'edit-point':currentPoint=arg;screen='point';window.scrollTo?.(0,0);break;case'delete-point':if(confirm('Удалить эту точку из локального черновика?')){r.points=r.points.filter(p=>p.id!==arg);persist()}break;case'point-up':move(r.points,r.points.findIndex(p=>p.id===arg),-1);persist();break;case'point-down':move(r.points,r.points.findIndex(p=>p.id===arg),1);persist();break;case'add-cast':r.cast.push({id:uid(),name:'',shortName:'',lifeDates:'',ageAtEvents:'',text:'',voiceActor:'',avatar:'',photo:'',caption:''});persist();break;case'cast-up':if(pendingPhotoUploads.size){notice('Дождитесь окончания загрузки.');return;}move(r.cast,+arg,-1);persist();break;case'cast-down':if(pendingPhotoUploads.size){notice('Дождитесь окончания загрузки.');return;}move(r.cast,+arg,1);persist();break;case'cast-media-delete':{const [i,field]=arg.split('-');deleteCastPhoto(Number(i),field);return;}case'cast-delete':if(confirm('Удалить персонажа?')){const c=r.cast[+arg];for(const field of ['avatarMedia','photoMedia'])if(c?.[field]){releaseLocalPhotoPreview(c[field]);if(c[field].key)rememberMediaCleanup(c[field].key);}r.cast.splice(+arg,1);persist()}break;case'add-photo':point().photos.push({fileName:'',caption:'',credit:''});persist();break;case'photo-up':if(pendingPhotoUploads.size){notice('Дождитесь окончания загрузки.');return;}move(point().photos,+arg,-1);persist();break;case'photo-down':if(pendingPhotoUploads.size){notice('Дождитесь окончания загрузки.');return;}move(point().photos,+arg,1);persist();break;case'photo-delete':void deletePointPhoto(+arg);return;case'delete-audio':void deleteAudio(arg);return;case'anchor-project':case'anchor-manual':case'anchor-keep':{
 const p=r?.points.find(p=>p.id===arg);if(!p)return;
 if(action==='anchor-keep'){const actual=walkPosition(p);if(!actual||!walkPosition(p.walkAnchor))return;p.walkAnchor.reference={latitude:actual[1],longitude:actual[0]};p.walkAnchor.accepted=true;persist();}
 else{let position=walkPosition(p),source='projection';
 if(action==='anchor-manual'){source='manual';const a=walkPosition(p.walkAnchor)||position;const raw=prompt('Введите координаты опорной точки (широта, долгота). CMS привяжет её к ближайшему участку линии.',a?a[1]+', '+a[0]:'');if(raw===null)return;position=walkPosition(parseCoordinates(raw));if(!position){notice('Некорректные координаты.');return;}}
 if(!applyWalkAnchor(r,p,position,source))return;}
 break;}
case'anchor-walk':screen='route';tab='walk';break;
case'anchor-open':currentPoint=arg;screen='point';break;
case'anchor-seed':{const count=seedWalkAnchors(r);persist();notice('Создано опорных точек: '+count);break;}
case'walk-choose-file':document.getElementById('walk-geo-file')?.click();return;
case'walk-map-retry':
 if(editorMapConfig.state==='error'||editorMapConfig.state==='disabled')resetEditorMapConfig();
 editorMapDragging=false;editorMapForceScheme=false;break;
case'walk-toggle-objects':if(r)toggleWalkObjects(r);return;
case'walk-map-view':editorMapForceScheme=!editorMapForceScheme;editorMapDragging=false;break;
case'walk-map-edit':editorMapDragging=!editorMapDragging;break;
case'anchor-sort':{
 if(!confirm('Упорядочить остановки по линии?'))return;
 const ctx=walkContext(r);if(!ctx)return;
 r.points.sort((a,b)=>(nearestWalkPosition(walkPosition(a.walkAnchor),ctx.segments)?.along??Infinity)-(nearestWalkPosition(walkPosition(b.walkAnchor),ctx.segments)?.along??Infinity));persist();break;}
case'anchor-add-all':{
 const candidates=walkCandidates(r).filter(m=>!m.possible&&!r.points.some(p=>normalizedTitle(p.name)===normalizedTitle(m.name)));
 const far=candidates.filter(m=>m.projection.distance>WALK_POINT_MAX_DISTANCE_M);
 if(far.length&&!confirm('У '+far.length+' остановок расстояние до линии больше 60 м. Добавить их с предупреждением для проверки?'))return;
 try{const n=addWalkCandidates(r,candidates);persist();notice('Добавлено остановок: '+n+'. Проверьте порядок и карточки.');}catch(error){notice(error.message);return;}break;}
case'anchor-add-marker':{
 const m=walkCandidates(r).find(m=>m.index===Number(arg));if(!m||m.possible)return;
 if(m.projection.distance>WALK_POINT_MAX_DISTANCE_M&&!confirm('Маркер далеко от линии. Добавить остановку с предупреждением?'))return;
 try{if(!addWalkCandidates(r,[m])){notice('Возможно, эта остановка уже добавлена.');return;}const p=r.points.find(p=>p.walkAnchor?.markerKey===m.key);currentPoint=p.id;screen='point';persist();}catch(error){notice(error.message);return;}break;}
case'download-geojson':downloadWalkGeoJson();return;case'remove-geojson':if(r?.walkGeoJson&&confirm('Убрать пешеходную линию из черновика маршрута? Данные в опубликованной версии останутся до следующей публикации.')){r.walkGeoJson=null;r.walkGeoJsonName='';r.points.forEach(p=>delete p.walkAnchor);persist();notice('Линия удалена локально. Сохраните черновик.');}break;case'save-next':void saveAndContinue(arg);return;case'save':void saveDraftToCloud();return;case'publish':void publishRouteToCloud();return;case'export-legacy':{const blob=new Blob([JSON.stringify({schemaVersion:2,exportedAt:new Date().toISOString(),routes:legacyRoutes,events},null,2)],{type:'application/json'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='museum-cms-legacy-backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);return}case'export':{const blob=new Blob([JSON.stringify({schemaVersion:2,exportedAt:new Date().toISOString(),routes:routes.filter(r=>!pendingRouteIds.has(r.id)),events},null,2)],{type:'application/json'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='museum-cms-data.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);return}default:return}render()});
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
    resetEditorMapConfig();sessionToken=response.token;sessionStorage.setItem(SESSION_KEY,sessionToken);
    authState='authenticated';screen='home';
  }catch(err){authState='unauthenticated';authError=err.message||'Ошибка входа';}
  render();
});
void checkSession();
