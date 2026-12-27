
const $ = (id) => document.getElementById(id);
const introScreen=$('introScreen'), prologueScreen=$('prologueScreen'), routesScreen=$('routesScreen'), yandexScreen=$('yandexScreen');
const routeTitle=$('routeTitle'), routeText=$('routeText'), mapPointTitle=$('mapPointTitle'), mapPointAddress=$('mapPointAddress'), pointCounter=$('pointCounter'), mapPointText=$('mapPointText');
const pointSheet=$('pointSheet'), sheetPeek=$('sheetPeek'), peekRouteText=$('peekRouteText'), peekPointPin=$('peekPointPin'), peekPointNum=$('peekPointNum'), geoAction=$('geoAction');
const audio=$('routeAudio'), audioPlay=$('audioPlay'), audioSeek=$('audioSeek'), audioCurrent=$('audioCurrent'), audioDuration=$('audioDuration');
const drawer=$('routeDrawer'), drawerList=$('drawerRouteList'), drawerRouteChip=$('drawerRouteChip'), drawerProgressLine=$('drawerProgressLine'), drawerProgressLabel=$('drawerProgressLabel');
const drawerTabs=[...document.querySelectorAll('.drawer-tab')];
const drawerPanels={points:$('drawerPanelPoints'),route:$('drawerPanelRoute'),project:$('drawerPanelProject')};
const prologueMenuDrawer=$('prologueMenuDrawer');
const prologueMenuTabs=[...document.querySelectorAll('.prologue-menu-tab')];
const prologueMenuPanels={project:$('prologueMenuProject'),poster:$('prologueMenuPoster'),contact:$('prologueMenuContact')};
const contactModeButtons=[...document.querySelectorAll('.contact-mode')];
const contactForms={technical:$('technicalContactForm'),feedback:$('feedbackContactForm')};
const posterFilterButtons=[...document.querySelectorAll('.poster-filter-chip')];
const museumEvents=[...document.querySelectorAll('.museum-event')];
const prologueMenuBottomHint=$('prologueMenuBottomHint');
const pointLorem='История этой точки готовится. Посмотрите адрес и продолжайте прогулку; полный рассказ появится здесь после подготовки материалов.';
const routeLorem='<p>Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.</p><p>Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.</p>';
const DIRECTION_PHOTOS=[{"src": "./assets/direction-new-building.jpg", "alt": "Здание Дирекции. Рисунок для «Ежегодника Императорских театров»", "text": "Здание Дирекции. Рисунок для «Ежегодника Императорских театров»"}, {"src": "./assets/direction-new-office.jpg", "alt": "Кабинет В. А. Теляковского в Дирекции", "text": "Кабинет В. А. Теляковского в Дирекции"}, {"src": "./assets/direction-new-apartment.jpg", "alt": "Служебная квартира В. А. Теляковского в Дирекции", "text": "Служебная квартира В. А. Теляковского в Дирекции"}, {"src": "./assets/direction-new-wardrobe.jpg", "alt": "Главный гардероб петербургских императорских театров", "text": "Главный гардероб петербургских императорских театров"}, {"src": "./assets/direction-new-library.jpg", "alt": "Центральная библиотека Дирекции", "text": "Центральная библиотека Дирекции"}, {"src": "./assets/direction-new-rules.jpg", "alt": "Объявление от Дирекции о правилах поведения во время представления", "text": "Объявление от Дирекции о правилах поведения во время представления"}];
const routes=[
 {id:1,colorClass:'c1',color:'#962e2a',name:'Римский-Корсаков — Шаляпин',title:'01. Римский-Корсаков — Шаляпин',shortTitle:'Римский-Корсаков — Шаляпин',blurb:'Маршрут о творческом взаимопонимании, раннем узнавании таланта и прогулке, в которой разговор продолжается на ходу.',longText:routeLorem,points:[
   {id:1,name:'Музей-квартира Н. А. Римского-Корсакова',address:'Загородный проспект, 28',coord:[59.924734,30.340715]},
   {id:2,name:'Театральный музей',address:'площадь Островского, 6',coord:[59.931168,30.336552]}
 ]},
 {id:2,colorClass:'c2',color:'#962e2a',name:'Прогулка с Дягилевым',title:'02. Прогулка с Дягилевым',shortTitle:'Прогулка с Дягилевым',blurb:'Санкт-Петербург. Лето 1901 года\n\nПроменад от бывшей Дирекции Императорских театров к Шереметевскому дворцу в компании Сергея Дягилева, Александра Бенуа и Федора Шаляпина.',contextParagraphs:["Санкт-Петербург. Лето 1901 года","Вас ждет погружение в художественный мир 1900-х годов полный интриг, конфликтов и творческих прорывов, которые определили развитие искусства в XX веке. Узнайте тайны закулисья на прогулке в компании Сергея Дягилева, Александра Бенуа и Федора Шаляпина, только что вернувшегося с триумфальных гастролей в Милане."],longText:routeLorem,points:[
   {"id":1,"images":DIRECTION_PHOTOS,"name":"Дирекция Императорских театров","currentName":"Театральный музей","address":"ул. Зодчего Росси, д. 2, литера А (вход со стороны пл. Островского)","coord":[59.931116,30.336649],"summary":"Тут вершилась история русского театра, а сегодня представлены уникальные театральные артефакты…","story":{"history":["История учреждения, управляющего всеми императорскими театрами России началась в 1766 году, когда Екатерина II своим приказом утверждает в столице Дирекцию придворных театров.","Здание на площади Островского, где с 1836 по 1917 годы располагалась Дирекция — эталон русского классицизма, часть ансамбля Новой Театральной улицы, позже получившей название в честь своего создателя — Карла Росси.","Изначально здание строили как доходный дом Департамента уделов Министерства императорского двора. В 1836 году здание было выкуплено Дирекцией, начались работы по частичной перепланировке и изменению отделки фасадов под руководством архитектора Альберта Кавоса. После завершения работ часть помещений заняло театральное училище (ныне Академия Русского балета имени А. Я. Вагановой).","В 1917 году Российская империя прекратила свое существование, а вместе с ней и Дирекция Императорских театров. 16 мая 1921 года в ее стенах открыл свои двери Театральный музей."],"quote":"В приёмной у директора Императорских театров, князя Волконского, висела огромная картина Айвазовского — «Буря». Сам князь говорил, что она как нельзя лучше передавала обстановку в его ведомстве.","fact":["Театральная улица (ныне улица Зодчего Росси) уникальна своим точным следованием античным канонам — её ширина равна высоте зданий её образующих (22 метра), а длина ровно в десять раз больше — 220 метров. Таким образом, улица Зодчего Росси является самой симметричной в мире."],"context":[],"credit":"","contextDraft":false}},
   {"id":2,"name":"Императорская публичная библиотека","currentName":"Российская национальная библиотека","address":"площадь Островского, 1/3","coord":[59.933492,30.335604],"summary":"Первая общедоступная государственная библиотека России, основанная в 1795 году…","images":[{"src":"./assets/point-photo-pending.png","alt":"Историческое фото библиотеки здание Росси","text":"Историческое фото библиотеки здание Росси"},{"src":"./assets/point-photo-pending.png","alt":"Историческое фото библиотеки здание, построенное Воротиловым в 1901 году, как раз в момент действия","text":"Историческое фото библиотеки здание, построенное Воротиловым в 1901 году, как раз в момент действия"},{"src":"./assets/point-photo-pending.png","alt":"Бюст Стасова в библиотеке","text":"Бюст Стасова в библиотеке"},{"src":"./assets/point-photo-pending.png","alt":"Портрет Ф. И. Шаляпин в роли Мефистофеля (опера Бойто)","text":"Портрет Ф. И. Шаляпин в роли Мефистофеля (опера Бойто)"},{"src":"./assets/point-photo-pending.png","alt":"Портрет Ф. И. Шаляпин в роли Бориса Годунова (опера «Борис Годунов» в постановке Большого театра в Москве)","text":"Портрет Ф. И. Шаляпин в роли Бориса Годунова (опера «Борис Годунов» в постановке Большого театра в Москве)"}],"story":{"history":["В 1795 году указом Екатерины II был одобрен проект строительства здания Императорской Публичной библиотеки. Из‑за смерти императрицы строительство затянулось почти на 20 лет. Торжественное открытие, отложенное из‑за войны с Наполеоном, состоялось 14 января 1814 года.","Сегодня главное здание Библиотеки воспринимается как единое строение, но это четыре самостоятельных корпуса, которые возводились разными архитекторами в течение более чем столетия.","Первый корпус библиотеки был построен по проекту Е. Т. Соколова на углу Невского проспекта и Садовой улицы. Позднее по проекту К. И. Росси было возведено новое библиотечное здание, фасадом выходящее на площадь Островского. В 1862 году был открыт библиотечный корпус по проекту архитектора В. И. Собольщикова с читальным залом на 250 мест. А уже в 1901 году по проекту Е. С. Воротилова открылось новое здание библиотеки с читальным залом на 400 мест — невиданно масштабное решение для того времени."],"quote":"Шаляпин: Стасов ещё года два назад говорил мне: «За границу ехать надо обязательно!» Говорит: «У них ни „Псковитянки“, ни „Бориса Годунова“ нет. Но вы им Грозного покажите — они всё поймут». И ведь поняли!","fact":["Приглядитесь: между колоннами фасада, обращённого к площади Островского, размещены статуи античных мыслителей, поэтов и учёных — среди них Гомер, Платон, Евклид, Гиппократ и Цицерон."],"context":["На рубеже веков библиотека была важной частью живой интеллектуальной среды Петербурга. С её историей связаны имена двух людей из художественного круга Дягилева.","Выдающийся художественный и музыкальный критик Владимир Стасов, извечный оппонент великого импресарио, посвятил библиотеке почти полвека. Он руководил отделением искусств и технологии, организовывал выставки, консультировал художников и музыкантов.","Дмитрий Философов — русский публицист, один из основателей журнала «Мир искусства», двоюродный брат Дягилева, — возглавлял юридическое отделение библиотеки в 1898–1905 годах."],"credit":"","contextDraft":false}},
   {"id":3,"name":"Концертный зал Дворянского собрания","currentName":"Большой зал Филармонии","address":"Михайловская ул. 2/9","coord":[59.936138,30.331758],"summary":"Здесь блистали Лист и Вагнер, звучали премьеры русских композиторов, а балы сменялись маскарадами…","images":[{"src":"./assets/point-photo-pending.png","alt":"Исторические фото самого здания (фасад, вид улицы)","text":"Исторические фото самого здания (фасад, вид улицы)"},{"src":"./assets/point-photo-pending.png","alt":"Историческое фото концертного зала","text":"Историческое фото концертного зала"},{"src":"./assets/point-photo-pending.png","alt":"Портрет Р. Вагнера","text":"Портрет Р. Вагнера"},{"src":"./assets/point-photo-pending.png","alt":"Портрет Ф. Листа","text":"Портрет Ф. Листа"},{"src":"./assets/point-photo-pending.png","alt":"Фото афиши/программки","text":"Фото афиши/программки"},{"src":"./assets/point-photo-pending.png","alt":"Фото Шаляпина 1894-1895 годов","text":"Фото Шаляпина 1894-1895 годов"},{"src":"./assets/point-photo-pending.png","alt":"Фото Шаляпин «Дубинушка»","text":"Фото Шаляпин «Дубинушка»"}],"story":{"history":["Дворянское собрание возникло в Петербурге в конце XVIII века как сословное объединение. Здесь решали общественные вопросы, устраивали деловые встречи, балы, маскарады и благотворительные вечера. В 1839 году собрание получило собственное здание на Михайловской площади.","Архитектурный проект принадлежал Полю Жако, а фасад, обращённый к Михайловской площади, был разработан К. И. Росси как часть единого ансамбля площади и Михайловского дворца. Главным пространством стал трёхсветный Белоколонный зал, рассчитанный более чем на 1500 человек.","После 1917 года, вместе с ликвидацией всех сословий, было ликвидировано и Дворянское собрание. В 1921 году в здании разместилась Петроградская филармония. Именно здесь 9 августа 1942 года в блокадном городе состоялась премьера Седьмой симфонии Д. Шостаковича."],"quote":"Шаляпин: «Когда я вышел на эстраду Дворянского собрания, я был поражен величественным видом зала, его колоннами и массой публики. Сердца коснулся страх, тотчас же сменившийся радостью. Я запел с большим подъемом...»","fact":["Европейские композиторы потрясали петербургскую публику не только своей музыкой, но и манерой выступления. Так, Ференц Лист превратил концерт в Дворянском собрании в настоящее шоу, играя на двух роялях, переходя от одного к другому, чтобы публика могла видеть его руки и лицо. А Рихард Вагнер, выйдя на сцену, поверг всех в шок, встав лицом к оркестру, а к зрителям — спиной. Вскоре так стали поступать и другие дирижёры."],"context":["Концертный зал Дворянского собрания стал одним из главных музыкальных центров столицы. Здесь выступали многие выдающиеся музыканты; были среди них и европейские звёзды: Ференц Лист, Гектор Берлиоз и обожаемый Александром Бенуа и Сергеем Дягилевым Рихард Вагнер.","История этого концертного зала тесно связана и с именем Фёдора Шаляпина: он выступал тут не раз, и его последний концерт в России состоялся 29 июня 1922 года именно здесь, в Большом зале Петроградской филармонии."],"credit":"","contextDraft":false}},
   {"id":5,"name":"Пассаж","currentName":"Торговый дом «Пассаж»","address":"Итальянская ул., 19","coord":[59.936179,30.334836],"summary":"С момента своего открытия Пассаж был не просто торговой галереей, а центром культурной и светской жизни Петербурга…","images":[{"src":"./assets/point-photo-pending.png","alt":"Любые фотографии Пассажа 1900х годов, будем работать с тем, что найдется","text":"Любые фотографии Пассажа 1900х годов, будем работать с тем, что найдется"},{"src":"./assets/point-photo-pending.png","alt":"Фото Альберта Бенуа","text":"Фото Альберта Бенуа"},{"src":"./assets/point-photo-pending.png","alt":"Фото Веры Комиссаржевской","text":"Фото Веры Комиссаржевской"},{"src":"./assets/point-photo-pending.png","alt":"Склад изделий фирмы «Граммофон» в Пассаже","text":"Склад изделий фирмы «Граммофон» в Пассаже"}],"story":{"history":["С момента открытия в 1848 году Пассаж стал местом, где торговля соседствовала с искусством и развлечениями. Здесь работали рестораны и кондитерские, устраивались музыкальные вечера, лекции и театральные представления.","Построенный в 1846–1848 годах по проекту архитектора Рудольфа Желязевича, Пассаж стал новаторским проектом для Петербурга. Образцом послужила Голицынская галерея в Москве, а сама идея отвечала европейской моде на пассажи — торговые пространства, где можно было гулять и делать покупки независимо от погоды.","Пассаж был устроен как многофункциональный дом: на первых двух этажах торговали, третий занимали частные квартиры, а позже — гостиница; в подвале хранили вино и другие товары, которым требовалась прохлада. Внутри здание представляло собой длинный сквозной проход со стеклянной крышей между Невским проспектом и Итальянской улицей протяжённостью 180 метров."],"quote":"«В третьем этаже помещаются частные квартиры, хозяева которых вывешивают под близкий стеклянный потолок клетки с птицами, пением которых постоянно оглашается Пассаж…»","fact":["В 1864 году в Пассаже показывали живого крокодила — за деньги, на потеху публике. Среди петербуржцев, которых заинтересовала эта диковинка, был и Фёдор Достоевский. Увиденное вдохновило писателя на сатирическую повесть «Крокодил. Необыкновенное событие, или Пассаж в Пассаже», в которой человек оказывается проглочен экзотическим животным, но продолжает рассуждать о политике, карьере и общественном устройстве, находясь у него в животе."],"context":["В начале XX века здесь проходили выставки Общества русских акварелистов. С ним был тесно связан Альберт Бенуа — художник, старший брат Александра Бенуа, одного из героев нашей прогулки.","Пассаж был связан и с музыкальной культурой: в 1897 году французская фирма Pathé открыла ателье, где посетители могли прослушивать грампластинки. А в начале XX века здесь находился склад акционерного общества «Граммофон» — одной из крупнейших компаний, выпускавших записи русских артистов, в том числе Фёдора Шаляпина.","В 1904 году в театральном зале Пассажа открылся Драматический театр Веры Комиссаржевской, утвердив Пассаж в статусе одной из заметных культурных площадок Петербурга."],"credit":"А. Ф. Кони «Петербург. Воспоминания старожила»:","contextDraft":false}},
   {"id":6,"name":"Доходный дом П. А. Фокина","currentName":"жилой дом","address":"наб. реки Фонтанки, 5/2","coord":[59.937634,30.342467],"summary":"Доходный дом, облюбованный петербургской богемой…","images":[{"src":"./assets/point-photo-pending.png","alt":"Фото Леонтий Бенуа","text":"Фото Леонтий Бенуа — Автор перестройки здания в 1900м году [Рабочая подпись: требуется подтверждение.]"},{"src":"./assets/point-photo-pending.png","alt":"Фото Мамонт Дальский","text":"Фото Мамонт Дальский — Актер Александринского театра, друг и учитель Шаляпина, сыграл огромную роль в становлении его драматического таланта, жил здесь [Рабочая подпись: требуется подтверждение.]"},{"src":"./assets/point-photo-pending.png","alt":"Фото Леонид Собинов","text":"Фото Леонид Собинов — Друг и коллега Ф. Шаляпина, легендарный оперный тенор, солист Императорских театров [Рабочая подпись: требуется подтверждение.]"}],"story":{"history":["Доходный дом, построенный в 1898–1899 годах для коммерции советника Петра Николаевича Фокина, связывают с двумя архитекторами: Леонтием Бенуа, младшим братом Александра Бенуа, и Михаилом Еремеевым. Здание стало выразительным примером петербургской эклектики конца XIX века: в его облике соединяются мотивы разных исторических эпох, а угловые эркеры, башенки и сложный силуэт делают его одним из самых заметных на набережной Фонтанки.","Фасад особенно интересен деталями, напоминающими архитектуру Северного Возрождения. Вместо строгой симметрии — здесь выступающие объёмы, разнообразные завершения и пластичная игра света и тени.","Леонтий Бенуа был одним из крупнейших представителей архитектурного историзма в Петербурге. Среди его наиболее известных работ — выставочный корпус Русского музея, который позднее получил название корпуса Бенуа."],"quote":"Шаляпин: «Беседуя с Дальским, я не раз говорил ему, что искусство, которому я служу, непонятно мне, не удовлетворяет меня. Я жалел, что не играю в драме, потому что, мне кажется, пение не может выразить так много, как живое слово»","fact":["Владелец здания, Пётр Фокин, разбогател не на недвижимости, а на изготовлении «офицерских вещей» — прежде всего форменного обмундирования и головных уборов. «Фокинские» фуражки, шившиеся исключительно на заказ, стали эталоном стиля в гвардейской кавалерии. В 1881 году предприниматель стал официальным поставщиком Двора императора Александра III."],"context":["В начале XX века в этом доме жили два заметных представителя театрального Петербурга.","Оперный тенор, солист Большого и Мариинского театров, Леонид Собинов. За исключительную музыкальность и выразительность голоса его называли «Орфеем русской сцены».","Знаменитый трагик Мамонт Дальский, десять лет блиставший на сцене Александринского театра. Дальский стал прототипом одного из персонажей романа А. Толстого «Хождение по мукам». Устами одного из героев романа автор называет Дальского «гением» и «великим дерзателем».","Оба были связаны с Фёдором Шаляпиным: Дальский был его старшим товарищем, сыгравшим важную роль в формировании его драматического таланта, а Собинов принадлежал к числу коллег, с которыми Шаляпин часто выступал вместе."],"credit":"","contextDraft":false}},
   {"id":7,"name":"Шереметевский дворец","currentName":"Шереметевский дворец — Музей музыки","address":"наб. реки Фонтанки, 34","coord":[59.936489,30.344605],"summary":"Шереметевский дворец хранит историю древнего рода и лучшую в России коллекцию музыкальных инструментов со всего света…","images":[{"src":"./assets/point-photo-pending.png","alt":"дом Дягилева (наб. Фонтанки, 11)","text":"дом Дягилева (наб. Фонтанки, 11)"}],"story":{"history":["Шереметевский дворец на протяжении двух веков был резиденцией пяти поколений графского рода Шереметевых. В 1712 году Пётр I пожаловал участок земли на берегу Безымянного Ерика (ныне река Фонтанка) своему сподвижнику — фельдмаршалу Борису Петровичу Шереметеву.","Масштабное обустройство усадьбы началось уже при наследнике фельдмаршала — Петре Борисовиче. Архитектором главного усадебного дома стал С. И. Чевакинский. В создании интерьеров и усадебных построек на протяжении нескольких веков участвовали именитейшие архитекторы: Ф. С. Аргунов, И. Д. Старов, Х. Мейер, Д. Квадри, Н. Л. Бенуа, А. К. Серебряков и другие.","В 1917 году дворец национализировали. В разные годы здесь размещались: Музей дворянского быта, Дом занимательной науки, Институт Арктики и Антарктики и жилые квартиры. С 1990 года Шереметевский дворец — один из филиалов Санкт‑Петербургского музея театрального и музыкального искусства с крупнейшим в России собранием музыкальных инструментов."],"quote":"Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.","fact":["С 1823 по 1828 год в Шереметевском дворце жил и работал художник О. Д. Кипренский. Граф Д. Н. Шереметев был известным ценителем искусства и другом художника.","Здесь в 1827 году Кипренский написал один из самых известных портретов А. С. Пушкина. Заказчиком выступил близкий друг поэта — Антон Дельвиг. Поэт откликнулся на работу строками: «Себя, как в зеркале, я вижу, но это зеркало мне льстит». После смерти друга Пушкин выкупил портрет у его вдовы и повесил в своём кабинете на Мойке, 12. В 1916 году внук писателя продал работу Третьяковской галерее."],"context":["Дворец, известный также как Фонтанный дом, был одним из великосветских центров Петербурга, местом встреч выдающихся музыкантов, деятелей культуры и науки. В гостиных дворца выступали Глинка, Лист, Берлиоз, Шуберт. На музыкальных вечерах бывали и члены императорской семьи, что делало их значимыми событиями для всей столицы.","В 1908 году Шереметевский манеж и конюшенный флигель усадьбы переоборудовали в театр по проекту инженера А. А. Максимова. Здесь ставили свои экспериментальные постановки Вс. Мейерхольд, Н. Евреинов, М. Фокин, М. Кузмин. С театром активно сотрудничали художники «Мира искусства»: Л. Бакст, И. Билибин, Б. Кустодиев."],"credit":"Рабочая цитата: текст готовится","contextDraft":true}}
 ]},
 {id:3,colorClass:'c3',color:'#962e2a',name:'Фонтанный дом',title:'03. Фонтанный дом',shortTitle:'Фонтанный дом',blurb:'Маршрут о Фонтанном доме, памяти музыкального салона и дружеской встрече, из которой рождается разговор о прошлом.',longText:routeLorem,points:[
   {id:1,name:'Шереметевский дворец',currentName:'Музей музыки',address:'набережная реки Фонтанки, 34',coord:[59.936471,30.345486]},
   {id:2,name:'Музей-квартира семьи актёров Самойловых',address:'Стремянная улица, 8',coord:[59.931265,30.350453]}
 ]},
 {id:4,colorClass:'c4',color:'#962e2a',name:'Репин — Серов',title:'04. Репин — Серов',shortTitle:'Репин — Серов',blurb:'Маршрут о преемственности, художественном взгляде двух поколений и движении между памятью и ожиданием нового.',longText:routeLorem,points:[
   {id:1,name:'Музей-квартира семьи актёров Самойловых',address:'Стремянная улица, 8',coord:[59.931265,30.350453]},
   {id:2,name:'Музей-квартира Н. А. Римского-Корсакова',address:'Загородный проспект, 28',coord:[59.924734,30.340715]}
 ]}
];
// Локальный пилот карты (включается только параметром ?mapPilot=1).
// Данные из пользовательского GeoJSON, проекция опор совпадает с CMS v24.
// Это тестовые данные, не опубликованный маршрут из YDB.
const mapPilot=new URLSearchParams(location.search).get('mapPilot')==='1';
const demoPassed=mapPilot&&new URLSearchParams(location.search).get('demoPassed')==='1';
if(mapPilot){
 const sample={"lines":[[[59.924606114444046,30.340951636796653],[59.92511237013029,30.339986041551292],[59.92614640021515,30.342432216172856],[59.92508718583982,30.344897986827235],[59.92389694016059,30.347887575648016],[59.92297309744594,30.350167904689968],[59.92336088762054,30.350403939083336],[59.92444883017408,30.35100475390267],[59.92478274595737,30.349137936428292],[59.92582755743351,30.349695835903393],[59.926029076781134,30.349793506239337],[59.92624718913741,30.34750289974059],[59.92779816891051,30.347717476461774],[59.92899366612146,30.347848472882006],[59.930045943269505,30.347869930554086],[59.930670580445216,30.344994602490104],[59.93127368105952,30.342621309475124],[59.932232135597694,30.34337232799933],[59.933115181467734,30.343887312130192],[59.93328748035062,30.342449648098203],[59.93380114765737,30.338096072032513],[59.931130455552335,30.336658408000524]]],"points":[{"id":1,"name":"Санкт-Петербургский государственный музей театрального и музыкального искусства, Музей-квартира Н. А. Римского-Корсакова","address":"Загородный просп., 28Б, Санкт-Петербург","coord":[59.924567,30.340964],"walkCoord":[59.924606114444046,30.340951636796653]},{"id":3,"name":"Доходный дом Алферьевых-Завойко","address":"ул. Марата, 52, Санкт-Петербург","coord":[59.923247,30.350771],"walkCoord":[59.923308157427336,30.350371844048496]},{"id":4,"name":"Ямские бани","address":"ул. Достоевского, 9, Санкт-Петербург","coord":[59.925814,30.349602],"walkCoord":[59.92580314121182,30.349682798338655]},{"id":5,"name":"Доходный дом М.С. Викторовой","address":"Колокольная ул., 2/18, Санкт-Петербург","coord":[59.929087,30.348553],"walkCoord":[59.92909060499907,30.347850449626108]},{"id":6,"name":"Библиотека им. В. В. Маяковского","address":"наб. реки Фонтанки, 44, Санкт-Петербург","coord":[59.932201,30.343447],"walkCoord":[59.93221791713755,30.34336118680637]},{"id":2,"name":"Санкт-Петербургский государственный музей театрального и музыкального искусства","address":"ул. Зодчего Росси, 2, Санкт-Петербург","coord":[59.931116,30.336649],"walkCoord":[59.931130455552335,30.336658408000524]}]};
 const first=routes.find(r=>r.id===1);
 first.walkLines=sample.lines;
 first.points=sample.points;
}
function routeStopCoord(p){return p.walkCoord||p.coord;}
function mapMarkerStatus(r,p){return demoPassed&&r.id===1&&[1,3].includes(p.id)?'passed':statusForPoint(r.id,p.id);}
function mapShortAddress(address){return String(address||'').replace(/,\s*Санкт-Петербург\s*$/i,'');}

function selectedObjectDistance(p){
 if(!p.walkCoord||!p.coord)return null;
 const meters=haversine(p.walkCoord,p.coord);
 return meters>10&&meters<500?Math.round(meters):null;
}
const landmarks=[
 {title:'Думская башня',coord:[59.934684,30.329620],img:'./assets/dumskaya.svg'},
 {title:'Собор Владимирской иконы Божией Матери',coord:[59.928181,30.348258],img:'./assets/vladimir.svg'},
 {title:'Аничков мост',coord:[59.933203,30.343375],img:'./assets/anichkov.svg'}
];
const PROGRESS_STORAGE_KEY=mapPilot?'gm_progress_map_pilot_v1':'gm_progress_v2';
function readProgressState(){
  try{
    const saved=JSON.parse(localStorage.getItem(PROGRESS_STORAGE_KEY)||'null');
    if(saved && saved.version===2) return saved;
  }catch(error){}
  if(mapPilot)return {version:2,selectedRoute:1,selectedPoints:{1:1,2:1,3:1,4:1},passed:[],viewed:[],updatedAt:Date.now()};
  const legacyVisited=JSON.parse(sessionStorage.getItem('gm_visited_routes')||'[]');
  const legacyPassed=JSON.parse(sessionStorage.getItem('gm_passed_routes')||'[]');
  const legacyViewed=JSON.parse(sessionStorage.getItem('gm_viewed_routes')||'[]');
  return {
    version:2,
    selectedRoute:Number(sessionStorage.getItem('gm_current_route')||1),
    selectedPoints:{1:1,2:1,3:1,4:1},
    passed:[],
    viewed:[],
    updatedAt:Date.now()
  };
}
const persistedProgress=readProgressState();
let selectedRoute=Number(persistedProgress.selectedRoute||1);
let selectedPoints={1:1,2:1,3:1,4:1,...(persistedProgress.selectedPoints||{})};
let passed=new Set(persistedProgress.passed||[]);
// TODO before final PWA release: remove these two demonstration completed stops.
passed.add('2:1');
passed.add('2:2');
let viewed=new Set(persistedProgress.viewed||[]);
const HOME_RETURN_KEY=mapPilot?'gm_home_return_map_pilot_v1':'gm_home_return_v1';
let homeReturnState=null;
let routeChoiceExpanded=false,routeDetailOrigin='routes';
let ymap=null, yandexReadyPromise=null, routeObjects=[], routeLine=null, selectedObjectMark=null, selectedObjectLink=null, userMark=null, mapSource='intro', routeListOrigin='intro', geoWatchId=null;
const drawerBottomHint=document.querySelector('.drawer-bottom-hint');
const pointGalleryOverlay=$('pointGalleryOverlay'), pointStoryOverlay=$('pointStoryOverlay');
const pointGalleryBoard=$('pointGalleryBoard'), pointStoryScroll=$('pointStoryScroll');
const storyHeaderKicker=$('storyHeaderKicker'), pointStoryScrollHint=$('pointStoryScrollHint');
const galleryTitle=$('galleryTitle'), galleryHeaderKicker=$('galleryHeaderKicker');
const galleryThumbs=$('galleryThumbs'), galleryMainImage=$('galleryMainImage');
const galleryActiveNumber=$('galleryActiveNumber'), galleryActiveTitle=$('galleryActiveTitle'), galleryActiveText=$('galleryActiveText');
const galleryCounter=$('galleryCounter');
const galleryScrollHint=document.querySelector('.camera-gallery-scroll-hint');
const galleryViewfinder=$('galleryViewfinder'), galleryFullscreen=$('galleryFullscreen'), galleryFullscreenToggle=$('galleryFullscreenToggle'), galleryFullscreenImage=$('galleryFullscreenImage'), galleryFullscreenTitle=$('galleryFullscreenTitle'), galleryFullscreenText=$('galleryFullscreenText');
const galleryState={items:[],activeIndex:0,isSwitching:false,isExpanded:false};
function route(){return routes.find(r=>r.id===selectedRoute)||routes[0]}
function point(){const r=route();return r.points.find(p=>p.id===Number(selectedPoints[r.id]))||r.points[0]}
function pointKey(routeId,pointId){return `${Number(routeId)}:${Number(pointId)}`}
viewed.add(pointKey(selectedRoute,point().id));
function saveState(){
  const state={version:2,selectedRoute,selectedPoints,passed:[...passed],viewed:[...viewed],updatedAt:Date.now()};
  try{localStorage.setItem(PROGRESS_STORAGE_KEY,JSON.stringify(state));}catch(error){}
  if(mapPilot)return;
  sessionStorage.setItem('gm_current_route',String(selectedRoute));
  sessionStorage.setItem('gm_passed_routes',JSON.stringify([...passed]));
  sessionStorage.setItem('gm_viewed_routes',JSON.stringify([...viewed]));
}
function markViewed(routeId,pointId){viewed.add(pointKey(routeId,pointId));saveState();}
function markPassed(routeId,pointId){passed.add(pointKey(routeId,pointId));saveState();}
function statusForPoint(routeId,pointId){const key=pointKey(routeId,pointId);if(passed.has(key))return'passed';if(viewed.has(key))return'viewed';return'unvisited';}
function labelForPoint(routeId,pointId){const st=statusForPoint(routeId,pointId);return st==='passed'?'пройдена':st==='viewed'?'просмотрена':'впереди'}
function exploredCount(){const r=route();return r.points.filter(p=>viewed.has(pointKey(r.id,p.id))||passed.has(pointKey(r.id,p.id))).length}
function show(name,source='intro'){
 hideMapStopHint();
 document.body.classList.toggle('walk-wide',name==='yandex');
 if(name==='intro')requestAnimationFrame(fitCurtainLogo);
 if(name==='routes'){routeListOrigin=source;routeChoiceExpanded=false;}
 if(name!=='prologue') closePrologueMenu();
 introScreen.hidden=name!=='intro'; if(prologueScreen)prologueScreen.hidden=name!=='prologue'; routesScreen.hidden=name!=='routes'; yandexScreen.hidden=name!=='yandex';
 if(name==='prologue' || name==='routes'){
   updateRouteUI();
   requestAnimationFrame(()=>{
     if(name==='prologue') fitPrologueLayout();
     if(name==='routes') fitRouteSelectLayout();
   });
 }
 if(name==='yandex'){
   startGeoWatch();
   mapSource=source;
   closeDrawer();
   closePointOverlay(pointGalleryOverlay);
   closePointOverlay(pointStoryOverlay);
   updateRouteUI();
   closeSheet();
   initMapWhenVisible();
   setTimeout(resizeMapSoon, 120);
   setTimeout(fitSelectedRouteBounds, 240);
 } else {
   stopGeoWatch();
   closePointOverlay(pointGalleryOverlay);
   closePointOverlay(pointStoryOverlay);
 }
}
function updateRouteUI(){
 const r=route();
 const p=point();
 pointSheet.dataset.endpoint=p===r.points[0]?'start':p===r.points.at(-1)?'finish':'';
 const ink='#962e2a';
 [pointSheet,routeDetailModal,$('mapContext')].forEach(el=>el?.style.setProperty('--route-ink',ink));
 routesScreen?.style.setProperty('--active-route-color',r.color);
 routeDetailModal?.style.setProperty('--active-route-color',r.color);pointSheet?.style.setProperty('--active-route-color',r.color);
 routeTitle.textContent=r.title; routeText.textContent=r.blurb;
 pointCounter.textContent=`Точка ${String(r.points.indexOf(p)+1).padStart(2,'0')} из ${String(r.points.length).padStart(2,'0')}`; mapPointTitle.textContent=p.name; if(p.name==='Гостиница «Европа» / Большой зал Филармонии')mapPointTitle.innerHTML='Гостиница «Европа»<br>Большой зал Филармонии'; const now=$('mapPointNow');if(now){now.textContent=p.currentName?`Сегодня: ${p.currentName}`:'';now.hidden=!p.currentName;} const contextRoute=$('contextRoute'),contextAddress=$('contextAddress');if(contextRoute){$('mapContext')?.style.setProperty('--active-route-color',r.color);contextRoute.textContent=String(r.id).padStart(2,'0');contextRoute.style.color=r.color;}if(contextAddress)contextAddress.textContent=mapShortAddress(p.address); mapPointTitle.removeAttribute('data-title-size'); if(mapPointAddress)mapPointAddress.textContent=p.address; mapPointText.textContent=p.summary||pointLorem;
 if(peekRouteText)peekRouteText.textContent=`#${String(r.id).padStart(2,'0')}`; peekPointNum.textContent=String(r.points.indexOf(p)+1).padStart(2,'0'); peekPointPin.className=`peek-pin route-${r.colorClass}`;
 const audioActLabel=$('audioActLabel');if(audioActLabel)audioActLabel.textContent=`Акт ${r.points.indexOf(p)+1}`;
 if(audio){const nextSrc=p.audio||'./assets/1.mp3';if(audio.getAttribute('src')!==nextSrc){audio.src=nextSrc;resetAudio();}}
 document.querySelectorAll('.pin,.tab').forEach(el=>el.classList.toggle('active',Number(el.dataset.route)===r.id));document.querySelectorAll('.route-choice').forEach(el=>{const expanded=routeChoiceExpanded&&Number(el.dataset.route)===r.id;el.classList.toggle('active',expanded);el.setAttribute('aria-expanded',String(expanded));});const activeChoice=document.querySelector(`.route-choice[data-route="${r.id}"]`),choiceList=$('routeChoiceList'),detail=document.querySelector('.route-select-detail');if(activeChoice&&choiceList&&detail&&detail.previousElementSibling!==activeChoice)activeChoice.after(detail);if(detail)detail.hidden=!routeChoiceExpanded;const routeDock=document.querySelector('.route-action-dock');if(routeDock)routeDock.hidden=!routeChoiceExpanded;
 renderDrawerList(); updateMapMarkers();
 if(pointStoryOverlay?.classList.contains('open') && pointStoryScroll.dataset.pointKey!==pointKey(r.id,p.id)) renderPointStory();
 if(routeDetailModal && !routeDetailModal.hidden)renderRouteDetail();
 updatePointNavState();
}

function setSelectedRoute(id){
 selectedRoute=Number(id);
 if(!route().points.some(p=>p.id===Number(selectedPoints[selectedRoute])))selectedPoints[selectedRoute]=1;
 markViewed(selectedRoute,point().id);
 updateRouteUI();
 resetAudio();
 rebuildRouteObjects();
}
function selectPoint(id,{fromMap=false,keepSheetClosed=false}={}){
 if(keepSheetClosed){pointSheet.classList.add('browsing-folded');requestAnimationFrame(()=>requestAnimationFrame(()=>pointSheet.classList.remove('browsing-folded')))}
 selectedPoints[selectedRoute]=Number(id);
 markViewed(selectedRoute,point().id);
 updateRouteUI();
 resetAudio();
 keepSheetClosed?closeSheet():openSheet();
}

function changePoint(step,keepSheetClosed=false){const r=route();const next=r.points[r.points.indexOf(point())+step];if(next)selectPoint(next.id,{keepSheetClosed})}
function updatePointNavState(){
 const p=point(),r=route();
 ['mapBack','peekPrev'].forEach(id=>{const button=$(id);if(button)button.disabled=p===r.points[0]});
 ['nextRoute','peekNext'].forEach(id=>{const button=$(id);if(button)button.disabled=p===r.points.at(-1)});
 const counter=$('peekCounter');if(counter)counter.textContent=`Точка ${String(r.points.indexOf(p)+1).padStart(2,'0')} из ${String(r.points.length).padStart(2,'0')}`;
}
function openSheet(){$('sheetToggle').setAttribute('aria-label','Свернуть карточку');$('sheetToggle').setAttribute('aria-expanded','true');$('sheetToggle').querySelector('.sheet-toggle-caption').textContent='Свернуть';pointSheet.classList.remove('closed');yandexScreen.classList.add('sheet-open');yandexScreen.classList.remove('sheet-closed');updateSelectedObjectMarker();resizeMapSoon(); focusActiveRouteForOpenSheet(); }
function closeSheet({skipFocus=false}={}){$('sheetToggle').setAttribute('aria-label','Развернуть карточку');$('sheetToggle').setAttribute('aria-expanded','false');$('sheetToggle').querySelector('.sheet-toggle-caption').textContent='Развернуть';pointSheet.classList.add('closed');yandexScreen.classList.add('sheet-closed');yandexScreen.classList.remove('sheet-open');updateSelectedObjectMarker();resizeMapSoon(); if(!skipFocus)focusActiveRouteForClosedSheet(); }
function toggleSheet(){pointSheet.classList.contains('closed')?openSheet():closeSheet()}
let mapFocusSequence=0;
function focusActiveRouteForOpenSheet(){
 if(!ymap) return;
 const p=point();
 const coord=routeStopCoord(p);const target=[coord[0]-0.0082,coord[1]];
 const seq=++mapFocusSequence;
 setTimeout(()=>{if(seq===mapFocusSequence&&ymap)ymap.setCenter(target, ymap.getZoom(), {duration:260});},40);
 setTimeout(()=>{if(seq===mapFocusSequence&&ymap)ymap.setCenter(target, ymap.getZoom(), {duration:180});},320);
}
function focusActiveRouteForClosedSheet(){
 if(!ymap) return;
 const p=point();
 const coord=routeStopCoord(p);const target=[coord[0]-0.0011,coord[1]];
 const seq=++mapFocusSequence;
 setTimeout(()=>{if(seq===mapFocusSequence&&ymap)ymap.setCenter(target, ymap.getZoom(), {duration:260});},60);
}
function renderDrawerList(){
 if(!drawerList)return;
 const r=route();
 const completed=exploredCount();
 drawer?.style.setProperty('--active-route-color',r.color);
 drawerRouteChip.style.setProperty('--active-route-color',r.color);drawerRouteChip.innerHTML=`<span>МАРШРУТ <b>${String(selectedRoute).padStart(2,'0')}</b></span><strong>${r.name}</strong>`;
 drawerProgressLabel.textContent=`${Math.min(completed,r.points.length)} / ${r.points.length}`;
 drawerProgressLine.style.width=`${Math.min(completed,r.points.length)/r.points.length*100}%`;drawerProgressLine.style.background=r.color;
 const progressMetaLabel=drawerProgressLabel?.parentElement?.querySelector('span:last-child');if(progressMetaLabel)progressMetaLabel.textContent='точек';
 drawerList.innerHTML=r.points.map(p=>`<button class="route-list-item ${r.colorClass} ${statusForPoint(r.id,p.id)} ${point().id===p.id?'active current-origin':''}" style="--active-route-color:${r.color}" data-point="${p.id}" type="button"><span class="badge">${String(r.points.indexOf(p)+1).padStart(2,'0')}</span><span class="title"><strong>${p.name}</strong><small>${p.address}</small></span><span class="status">${labelForPoint(r.id,p.id)}</span></button>`).join('');
 drawerList.querySelectorAll('[data-point]').forEach(btn=>btn.addEventListener('click',()=>{selectPoint(btn.dataset.point);closeDrawer();}));
 updateStepEstimate();
 updateDrawerHint();
}
function updateStepEstimate(){
 const r=route();
 let distance=0;
 for(let i=1;i<r.points.length;i++){
   if(passed.has(pointKey(r.id,r.points[i-1].id))&&passed.has(pointKey(r.id,r.points[i].id)))distance+=haversine(routeStopCoord(r.points[i-1]),routeStopCoord(r.points[i]))*1.25;
 }
 const steps=Math.round(distance/.75),formatter=new Intl.NumberFormat('ru-RU');
 if($('estimatedSteps'))$('estimatedSteps').textContent=`${formatter.format(steps)} шагов`;
}
function setDrawerTab(tab){
 drawerTabs.forEach(b=>b.classList.toggle('active',b.dataset.tab===tab));
 Object.entries(drawerPanels).forEach(([k,p])=>{p.hidden=k!==tab;p.classList.toggle('active',k===tab)});
 if(tab==='points') renderDrawerList();if(tab==='route'){$('drawerRouteTitle').textContent=route().name;$('drawerRouteText').textContent=route().blurb;}
 updateDrawerHint();
}
function openDrawer(tab='points'){
 $('openDrawer')?.classList.add('is-open');$('openDrawer')?.setAttribute('aria-expanded','true');
 drawer.hidden=false;drawer.removeAttribute('hidden');
 requestAnimationFrame(()=>drawer.classList.add('open'));
 setDrawerTab(tab);
 setTimeout(updateDrawerHint,60);
}
function closeDrawer(){$('openDrawer')?.classList.remove('is-open');$('openDrawer')?.setAttribute('aria-expanded','false');drawer.classList.remove('open');setTimeout(()=>{if(!drawer.classList.contains('open'))drawer.hidden=true},440)}
function updateDrawerHint(){
 const area=$('drawerScrollArea');
 if(!area||!drawerBottomHint||drawer.hidden) return;
 const activePanel=[...area.children].find(node=>!node.hidden);
 const canScroll=!!activePanel && area.scrollHeight>area.clientHeight+8;
 drawerBottomHint.hidden=!canScroll;
 if(canScroll){
   const atTop=area.scrollTop<=2;
   const atBottom=area.scrollTop+area.clientHeight>=area.scrollHeight-2;
   drawerBottomHint.textContent=atTop?'↕ листайте':(atBottom?'↑ наверх':'↕ листайте');
 }
}

function updatePrologueMenuHint(){
 const scroll=$('prologueMenuScroll');
 if(!scroll||!prologueMenuBottomHint||prologueMenuDrawer.hidden) return;

 // Measure only the currently visible section and ignore the extra bottom space
 // reserved for the hint itself. This keeps the hint hidden on compact forms
 // that already fit completely on screen.
 // Keep the reserved hint space stable during scrolling.
 const activePanel=[...scroll.children].find(node=>!node.hidden);
 const contentHeight=activePanel?activePanel.scrollHeight:0;
 const canScroll=contentHeight>scroll.clientHeight+12;

 prologueMenuBottomHint.hidden=!canScroll;
 scroll.classList.add('has-scroll-hint');
 if(!canScroll){
   return;
 }

 const atTop=scroll.scrollTop<=2;
 const contentBottom=activePanel?activePanel.getBoundingClientRect().bottom-scroll.getBoundingClientRect().top+scroll.scrollTop:scroll.scrollHeight;
 const atBottom=scroll.scrollTop+scroll.clientHeight>=contentBottom-12;
 prologueMenuBottomHint.querySelector('span').textContent=atTop?'↓ листайте':(atBottom?'↑ наверх':'↕ листайте');
}
function setPrologueMenuTab(tab){
 prologueMenuTabs.forEach(btn=>btn.classList.toggle('active',btn.dataset.prologueTab===tab));
 Object.entries(prologueMenuPanels).forEach(([key,panel])=>{
   if(!panel) return;
   panel.hidden=key!==tab;
   panel.classList.toggle('active',key===tab);
 });
 const scroll=$('prologueMenuScroll');
 if(scroll) scroll.scrollTop=0;
 setTimeout(updatePrologueMenuHint,30);
}
function setPosterFilter(filter){
 posterFilterButtons.forEach(btn=>btn.classList.toggle('active',btn.dataset.posterFilter===String(filter)));
 museumEvents.forEach(event=>{
   const visible=filter==='all'||event.dataset.venue===String(filter);
   event.hidden=!visible;
 });
 const scroll=$('prologueMenuScroll');
 if(scroll) scroll.scrollTop=0;
 setTimeout(updatePrologueMenuHint,30);
}
function openPrologueMenu(tab='project'){
 if(!prologueMenuDrawer) return;
 prologueMenuDrawer.hidden=false;
 prologueMenuDrawer.removeAttribute('hidden');
 setPrologueMenuTab(tab);
 requestAnimationFrame(()=>prologueMenuDrawer.classList.add('open'));
 setTimeout(updatePrologueMenuHint,80);
}
function closePrologueMenu(){
 if(!prologueMenuDrawer) return;
 prologueMenuDrawer.classList.remove('open');
 setTimeout(()=>{if(!prologueMenuDrawer.classList.contains('open'))prologueMenuDrawer.hidden=true},260);
}
function setContactMode(mode){
 contactModeButtons.forEach(btn=>btn.classList.toggle('active',btn.dataset.contactMode===mode));
 Object.entries(contactForms).forEach(([key,form])=>{
   if(!form) return;
   form.hidden=key!==mode;
   form.classList.toggle('active',key===mode);
 });
 const active=contactForms[mode];
 if(active){
   const status=active.querySelector('.contact-form-status');
   if(status) status.textContent='';
 }
 setTimeout(updatePrologueMenuHint,30);
}

function galleryItemsForRoute(r){
 const shots=[
   {src:'./assets/gallery-photo-canal.png', alt:'Набережная канала в Петербурге', title:'Lorem ipsum dolor', text:'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore.', position:'center center'},
   {src:'./assets/gallery-photo-arcade.png', alt:'Аркада здания в Петербурге', title:'Dolor sit amet', text:'Consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore.', position:'center center'}
 ];
 const titles=[
   ['Lorem ipsum dolor','Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore. Pellentesque habitant morbi tristique senectus et netus.'],
   ['Dolor sit amet','Consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore. Vestibulum congue enim vitae est porttitor, ac vulputate leo facilisis.'],
   ['Consectetur elit','Lorem ipsum dolor sit amet, consectetur adipiscing elit. Integer vitae justo vel augue. Aenean dictum lectus nec ante ultrices, a dapibus odio luctus.'],
   ['Adipiscing elit','Curabitur blandit, velit risus maximus tellus, vitae posuere sapien justo non pretium. Mauris interdum massa nec dui mollis, ac tempus magna iaculis.'],
   ['Sed do eiusmod','Praesent commodo neque at fermentum ultrices. Etiam gravida cursus est at sodales. Duis sit amet erat non tortor tempor sagittis in nec lacus.'],
   ['Tempor incididunt','Aenean feugiat risus eu semper pulvinar. Donec ut pretium nibh, non aliquet nisi. Aliquam at arcu ut neque molestie volutpat non sed lorem.'],
   ['Ut labore','Integer suscipit tortor nec turpis faucibus, vitae auctor purus feugiat. Suspendisse potenti. Fusce sed turpis volutpat, aliquet ante non, facilisis velit.'],
   ['Dolore magna','Morbi feugiat nisi at neque dictum, nec placerat lorem fermentum. Quisque consequat mi sed lectus blandit, sed eleifend orci imperdiet.']
 ];
 return titles.map((entry,index)=>({
   ...shots[index % 2],
   title:entry[0],
   text:entry[1]
 }));
}
function renderGalleryThumbs(){
 if(!galleryThumbs) return;
 galleryThumbs.innerHTML=galleryState.items.map((item,index)=>`<button class="camera-gallery-thumb ${index===galleryState.activeIndex?'active':''}" type="button" data-gallery-index="${index}" aria-label="Открыть фотографию ${index+1}: ${item.title}"><span class="camera-gallery-thumb-image"><img src="${item.src}" alt=""></span><span class="camera-gallery-thumb-copy"><strong>${String(index+1).padStart(2,'0')}. ${item.title}</strong></span></button>`).join('');
}
function getGalleryHiddenThumbCount(){
 if(typeof syncGalleryThumbVisibility==='function') return syncGalleryThumbVisibility().hidden;
 if(!galleryThumbs) return 0;
 const wrapRect=galleryThumbs.getBoundingClientRect();
 const thumbs=[...galleryThumbs.querySelectorAll('.camera-gallery-thumb')];
 let hiddenCount=0;
 thumbs.forEach((thumb)=>{
   const rect=thumb.getBoundingClientRect();
   const hiddenTop=rect.top < wrapRect.top + 1;
   const hiddenBottom=rect.bottom > wrapRect.bottom - 1;
   if(hiddenTop || hiddenBottom) hiddenCount++;
 });
 return hiddenCount;
}
function updateGalleryScrollHint(){
 if(!galleryThumbs || !galleryScrollHint) return;
 const canScroll=galleryThumbs.scrollHeight>galleryThumbs.clientHeight+8;
 if(!canScroll){
   galleryScrollHint.hidden=true;
   galleryThumbs.classList.remove('is-scrollable','needs-hint','single-hidden');
   galleryThumbs.scrollTop=0;
   return;
 }
 const hiddenCount=getGalleryHiddenThumbCount();
 galleryThumbs.classList.add('is-scrollable');
 galleryThumbs.classList.toggle('needs-hint',hiddenCount>=2);
 galleryThumbs.classList.toggle('single-hidden',hiddenCount===1);
 galleryScrollHint.hidden=hiddenCount<2;
 if(hiddenCount<2) return;
 const atTop=galleryThumbs.scrollTop<=2;
 const atBottom=galleryThumbs.scrollTop+galleryThumbs.clientHeight>=galleryThumbs.scrollHeight-2;
 galleryScrollHint.textContent=atBottom?'↑ наверх':(atTop?'↓ листайте':'↕ листайте');
}
function alignGalleryThumbsToActive(){
 if(!galleryThumbs) return;
 const activeThumb=galleryThumbs.querySelector('.camera-gallery-thumb.active');
 const canScroll=galleryThumbs.scrollHeight>galleryThumbs.clientHeight+8;
 if(!activeThumb || !canScroll) return;
 const viewTop=galleryThumbs.scrollTop;
 const maxScroll=Math.max(0,galleryThumbs.scrollHeight-galleryThumbs.clientHeight);
 let target=viewTop;
 if(galleryState.activeIndex<=0){
   target=0;
 }else if(galleryState.activeIndex>=galleryState.items.length-1){
   target=maxScroll;
 }else{
   const itemTop=activeThumb.offsetTop;
   const itemBottom=itemTop+activeThumb.offsetHeight;
   const viewBottom=viewTop+galleryThumbs.clientHeight;
   const thumbGap=parseFloat(galleryThumbs.style.gap || getComputedStyle(galleryThumbs).gap || '4') || 4;
   const thumbHeight=activeThumb.offsetHeight || 0;
   const topInset=Math.max(4, Math.round(Math.max(thumbGap * 0.8, thumbHeight * 0.10)));
   const bottomInset=Math.max(4, Math.round(Math.max(thumbGap * 0.75, thumbHeight * 0.10)));
   if(itemTop < viewTop + topInset){
     target=itemTop-topInset;
   }else if(itemBottom > viewBottom - bottomInset){
     target=itemBottom-galleryThumbs.clientHeight+bottomInset;
   }
   target=Math.max(0,Math.min(maxScroll,target));
 }
 if(Math.abs(target-viewTop) > 1) galleryThumbs.scrollTo({top:target,behavior:'auto'});
}
function updateGalleryView(){
 const item=galleryState.items[galleryState.activeIndex];
 if(!item) return;
 if(galleryMainImage){
   galleryMainImage.alt=item.alt;
   galleryMainImage.decoding='sync';
   galleryMainImage.loading='eager';
   galleryMainImage.style.objectPosition=item.position||'center center';
   galleryMainImage.style.opacity='1';
   galleryMainImage.style.visibility='visible';
   galleryMainImage.style.display='block';
   if(galleryMainImage.getAttribute('src')!==item.src){
     galleryMainImage.setAttribute('src',item.src);
   }else{
     galleryMainImage.src=item.src;
   }
 }
 if(galleryViewfinder){
   galleryViewfinder.style.backgroundImage='none';
   galleryViewfinder.style.backgroundPosition=item.position||'center center';
   galleryViewfinder.style.backgroundSize='cover';
   galleryViewfinder.style.backgroundRepeat='no-repeat';
 }
 if(galleryActiveNumber) galleryActiveNumber.textContent=String(galleryState.activeIndex+1).padStart(2,'0');
 if(galleryActiveTitle) galleryActiveTitle.textContent=item.title;
 if(galleryActiveText) galleryActiveText.textContent=item.text;
 if(galleryCounter) galleryCounter.textContent=`${String(galleryState.activeIndex+1).padStart(2,'0')} / ${String(galleryState.items.length).padStart(2,'0')}`;
 if(galleryFullscreenImage){ galleryFullscreenImage.src=item.src; galleryFullscreenImage.alt=item.alt; }
 if(galleryFullscreenTitle) galleryFullscreenTitle.textContent=item.title;
 if(galleryFullscreenText) galleryFullscreenText.textContent=item.text;
 if(galleryThumbs){
   galleryThumbs.querySelectorAll('[data-gallery-index]').forEach((button,index)=>{
     const active=index===galleryState.activeIndex;
     button.classList.toggle('active',active);
     button.setAttribute('aria-current',active?'true':'false');
   });
   alignGalleryThumbsToActive();
   [0,80,200].forEach(delay=>window.setTimeout(()=>{syncGalleryThumbVisibility(); updateGalleryScrollHint();},delay));
 }
}
function openGalleryFullscreen(){
 if(!galleryFullscreen || !galleryFullscreenImage || !galleryState.items.length) return;
 galleryState.isExpanded=true;
 galleryFullscreen.hidden=false;
 galleryFullscreen.setAttribute('aria-hidden','false');
 requestAnimationFrame(()=>galleryFullscreen.classList.add('open'));
}
function closeGalleryFullscreen(){
 if(!galleryFullscreen) return;
 galleryState.isExpanded=false;
 galleryFullscreen.classList.remove('open');
 galleryFullscreen.setAttribute('aria-hidden','true');
 setTimeout(()=>{ if(!galleryFullscreen.classList.contains('open')) galleryFullscreen.hidden=true; },220);
}
function toggleGalleryFullscreen(){
 if(galleryState.isExpanded) closeGalleryFullscreen();
 else openGalleryFullscreen();
}

function selectGalleryItem(index){
 if(!pointGalleryBoard||galleryState.isSwitching||!galleryState.items.length) return;
 const total=galleryState.items.length;
 const nextIndex=(index+total)%total;
 if(nextIndex===galleryState.activeIndex) return;
 galleryState.isSwitching=true;
 pointGalleryBoard.classList.remove('is-blinking');
 void pointGalleryBoard.offsetWidth;
 pointGalleryBoard.classList.add('is-blinking');
 window.setTimeout(()=>{
   galleryState.activeIndex=nextIndex;
   updateGalleryView();
 },130);
 window.setTimeout(()=>{
   pointGalleryBoard.classList.remove('is-blinking');
   galleryState.isSwitching=false;
 },360);
}
function renderPointGallery(){
 if(!pointGalleryBoard || !galleryTitle || !galleryHeaderKicker) return;
 const r=route();
 galleryHeaderKicker.textContent=`Маршрут ${String(r.id).padStart(2,'0')}`;
 galleryTitle.textContent=r.shortTitle;
 galleryState.items=galleryItemsForRoute(r);
 galleryState.activeIndex=0;
 galleryState.isSwitching=false;
 renderGalleryThumbs();
 updateGalleryView();
 window.setTimeout(()=>{fitGalleryLayout();updateGalleryScrollHint();}, 90);
}

function updatePointStoryHint(){
 if(!pointStoryScroll || !pointStoryScrollHint) return;
 const canScroll=pointStoryScroll.scrollHeight>pointStoryScroll.clientHeight+8;
 pointStoryScrollHint.hidden=!canScroll;
 if(!canScroll){const back=$('pointStoryBottomBack');if(back)back.hidden=false;return;}
 const atTop=pointStoryScroll.scrollTop<=3;
 const atBottom=pointStoryScroll.scrollTop+pointStoryScroll.clientHeight>=pointStoryScroll.scrollHeight-4;
 pointStoryScrollHint.querySelector('span').textContent=atBottom?'↑ наверх':(atTop?'↓ листайте':'↕ листайте');const back=$('pointStoryBottomBack');if(back)back.hidden=!atBottom;
}
function renderPointStory(){
 if(!pointStoryScroll) return;
 const r=route();
 const locationTitle=(r.shortTitle.split('→')[0]||r.shortTitle).trim();
 if(storyHeaderKicker) storyHeaderKicker.textContent=`Маршрут ${String(r.id).padStart(2,'0')}`;
 pointStoryScroll.innerHTML=`
   <article class="story-article">
     <div class="story-opening-meta story-opening-meta-compact">
       <span>Маршрут ${String(r.id).padStart(2,'0')}</span>
       <i></i>
       <b>${locationTitle} <span class="story-address-note">(адрес точки)</span></b>
     </div>

     <div class="story-rule story-rule-first"><span>История места</span><i></i></div>

     <section class="story-section">
       <h6>Lorem ipsum dolor sit amet, consectetur adipiscing elit</h6>
       <div class="story-columns">
         <p>Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed nec mi nec massa tincidunt hendrerit. Integer ac dui at orci accumsan gravida. Maecenas feugiat nisl sed lectus dignissim, non faucibus odio tempor.</p>
         <p>Vestibulum ante ipsum primis in faucibus orci luctus et ultrices posuere cubilia curae. Donec sodales ligula id sapien sagittis, in posuere enim pellentesque. Aenean feugiat risus eu semper pulvinar.</p>
       </div>
     </section>

     <blockquote class="story-quote">
       <span class="story-quote-mark">“</span>
       <p>Lorem ipsum dolor sit amet, consectetur adipiscing elit. Pellentesque habitant morbi tristique senectus et netus et malesuada fames.</p>
       <cite>— Lorem ipsum, dolor sit amet</cite>
     </blockquote>

     <figure class="story-image-band">
       <img src="./assets/gallery-photo-arcade.png" alt="Lorem ipsum dolor sit amet">
       <figcaption><p>Lorem ipsum dolor sit amet, consectetur adipiscing elit.</p></figcaption>
     </figure>

     <div class="story-rule story-rule-second"><span>Контекст</span><i></i></div>

     <section class="story-section story-section-accent story-context-section">
       <h6>Praesent commodo neque at fermentum ultrices</h6>
       <div class="story-context-copy">
         <p>Phasellus efficitur neque vel nibh mollis, vitae porta lectus suscipit. Aliquam erat volutpat. Etiam gravida cursus est, at sodales augue tristique sit amet. Nunc commodo, justo ac luctus consequat, augue erat fermentum ipsum, non gravida est erat a magna.</p>
         <p>Lorem ipsum dolor sit amet, consectetur adipiscing elit. Vivamus at orci vitae arcu posuere luctus. Morbi feugiat nisi at neque dictum, nec placerat lorem fermentum. Praesent sit amet luctus lectus.</p>
       </div>
       <div class="story-end-mark" aria-hidden="true"><span></span><i></i><span></span></div>
     </section>
   </article>`;
 pointStoryScroll.scrollTo({top:0,behavior:"instant"});
 requestAnimationFrame(()=>{updatePointStoryHint();observeStorySections(pointStoryScroll);updateReadingPosition();normalizeArrowButtons(pointStoryScroll);});
}
function closePointOverlay(overlay){
 if(!overlay) return;
 if(overlay===pointGalleryOverlay) closeGalleryFullscreen();
 if(overlay===pointStoryOverlay) closeInfoGalleryFullscreen();
 overlay.classList.remove('open');
 setTimeout(()=>{if(!overlay.classList.contains('open')) overlay.hidden=true},260);
}
function openPointOverlay(overlay){
 if(!overlay) return;
 [pointGalleryOverlay,pointStoryOverlay].forEach(item=>{if(item&&item!==overlay) closePointOverlay(item)});
 overlay.hidden=false;
 if(overlay===pointGalleryOverlay) renderPointGallery();
 if(overlay===pointStoryOverlay) renderPointStory();
 requestAnimationFrame(()=>{
  if(overlay.hidden)return;
  if(overlay===pointStoryOverlay)pointStoryScroll.scrollTo({top:0,behavior:'instant'});
  overlay.classList.add('open');
  if(overlay===pointGalleryOverlay)fitGalleryLayout();
  fitPrologueLayout();
  if(overlay===pointStoryOverlay){updatePointStoryHint();updateReadingPosition();}
 });
}

const walkGuideModal=$('walkGuideModal'),routeDetailModal=$('routeDetailModal');
function openContentModal(modal){if(!modal)return;modal.hidden=false;modal.removeAttribute('hidden');modal.setAttribute('aria-hidden','false');if(modal.id==='walkGuideModal')modal.querySelector('.walk-guide-scroll').scrollTop=0;requestAnimationFrame(()=>modal.classList.add('open'));}
function closeContentModal(modal){if(!modal)return;modal.classList.remove('open');modal.setAttribute('aria-hidden','true');setTimeout(()=>{if(!modal.classList.contains('open'))modal.hidden=true},460);}
function renderRouteDetail(){const r=route();routeDetailModal?.style.setProperty('--active-route-color',r.color);$('routeDetailKicker').textContent=`Маршрут ${String(r.id).padStart(2,'0')}`;$('routeDetailTitle').innerHTML=r.id===1?'Римский-Корсаков<br>— Шаляпин':r.id===2?'Прогулка<br>с Дягилевым':r.name;$('routeDetailSubtitle').textContent=r.id===2?r.blurb:r.blurb.split(',')[0].replace(/\.$/,'')+'.';$('routeStart').textContent=r.points[0].name;$('routeEnd').textContent=r.points.at(-1).name;$('routeDetailLong').innerHTML='';$('routeContextCopy').innerHTML=(r.contextParagraphs||[r.blurb]).map(text=>'<p>'+text+'</p>').join('');renderRouteCast();requestAnimationFrame(()=>observeStorySections(routeDetailModal));}
let infoGalleryVariant='v2';
let quoteVariantMode='v2';
const quoteTypingJobs=new WeakMap();
function prepareQuoteTyping(quote){
 if(quote.dataset.typingReady)return;
 const p=quote.querySelector('p');if(!p)return;
 quote.dataset.typingReady='true';quote.dataset.quoteVariant=quoteVariantMode;
 const full=p.textContent;quote.dataset.fullText=full;p.textContent='';
 const accessible=document.createElement('span');accessible.className='visually-hidden';accessible.textContent=full;
 const layout=document.createElement('span');layout.className='quote-layout';layout.setAttribute('aria-hidden','true');layout.textContent=full;
 const typed=document.createElement('span');typed.className='quote-typed';typed.setAttribute('aria-hidden','true');
 const text=document.createElement('span');text.className='quote-typed-text';text.append(document.createTextNode(''));
 const caret=document.createElement('i');caret.className='quote-typing-caret';typed.append(text,caret);p.append(accessible,layout,typed);
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 100 100');svg.setAttribute('preserveAspectRatio','none');svg.setAttribute('aria-hidden','true');svg.classList.add('quote-outline');
 const path=document.createElementNS(svg.namespaceURI,'path');path.setAttribute('d','M98 2H2V91H62V99L76 91');svg.append(path);quote.prepend(svg);
 pointStoryScroll.querySelectorAll('.quote-compare button[data-quote-variant]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.quoteVariant===quoteVariantMode)));
}
function completeQuoteTyping(quote){
 if(!quote)return;
 const wasPlaying=quote.classList.contains('quote-is-typing'),old=quoteTypingJobs.get(quote);
 quoteTypingJobs.delete(quote);if(old?.animation)old.animation.cancel();
 const text=quote.querySelector('.quote-typed-text');if(text)text.textContent=quote.dataset.fullText||'';
 quote.classList.add('quote-outline-drawn');quote.classList.remove('quote-is-typing');quote.dataset.typed='true';
 if(wasPlaying){quote.classList.remove('quote-imprinted');void quote.offsetWidth;quote.classList.add('quote-imprinted');}
 const button=pointStoryScroll.querySelector('[data-quote-complete]');if(button)button.hidden=true;
}
function playQuoteTyping(quote,replay=false){
 if(!quote)return;prepareQuoteTyping(quote);if(quote.dataset.typed&&!replay)return;
 const old=quoteTypingJobs.get(quote);quoteTypingJobs.delete(quote);if(old?.animation)old.animation.cancel();
 quote.classList.remove('quote-imprinted','quote-outline-drawn');delete quote.dataset.typed;
 const text=quote.querySelector('.quote-typed-text');text.textContent='';
 const lead=document.createElement('span'),tail=document.createElement('span');
 lead.className='quote-reveal-lead';tail.className='quote-reveal-tail';
 lead.textContent=tail.textContent=quote.dataset.fullText||'';text.append(lead,tail);
 const line=parseFloat(getComputedStyle(quote.querySelector('.quote-layout')).lineHeight)||32;
 quote.style.setProperty('--quote-lead-height',(line*2)+'px');
 const outline=quote.querySelector('.quote-outline path'),box=quote.getBoundingClientRect();
 const length=box.width*1.56+box.height*.97+Math.hypot(box.width*.14,box.height*.08);
 outline.style.strokeDasharray=length+' '+length;outline.style.strokeDashoffset=String(length);
 quote.classList.add('quote-is-typing');void quote.offsetWidth;quote.classList.add('quote-outline-drawn');
 const button=pointStoryScroll.querySelector('[data-quote-complete]');if(button)button.hidden=false;
 // The first two lines are readable immediately. The rest clears as one layer,
 // without reflow or waiting for individual characters, including on mobile.
 if(!tail.animate){completeQuoteTyping(quote);return;}
 const animation=tail.animate([{opacity:.18,filter:'blur(2px)'},{opacity:1,filter:'blur(0px)'}],{
  duration:1100,delay:quote.dataset.quoteVariant==='v2'?450:180,easing:'cubic-bezier(.2,.6,.3,1)',fill:'both'
 });
 const job={animation};quoteTypingJobs.set(quote,job);
 animation.finished.then(()=>{if(quoteTypingJobs.get(quote)===job)completeQuoteTyping(quote)}).catch(()=>{});
}

const infoGalleryState={items:[],activeIndex:0,touchStartX:null};
function storyGalleryItems(p){
 const source=p.images||[{src:'./assets/gallery-photo-arcade.png',alt:'Иллюстрация прототипа',text:'Материалы для этой точки готовятся.'}];
 return source.map((item,index)=>({src:item.src,alt:item.alt||p.name,title:p.name,text:item.text||item.alt||p.name}));
}
function renderInfoGallery(){
 const item=infoGalleryState.items[infoGalleryState.activeIndex];if(!item||!pointStoryScroll)return;
 const main=pointStoryScroll.querySelector('#infoGalleryMainImage'),full=document.getElementById('infoGalleryFullscreenImage');
 if(main){main.src=item.src;main.alt=item.alt;const orient=()=>{const frame=main.closest('.info-gallery-frame');frame?.classList.toggle('portrait',main.naturalHeight>main.naturalWidth);if(frame&&main.naturalWidth)frame.style.setProperty('--photo-ratio',main.naturalWidth/main.naturalHeight);};main.onload=orient;if(main.complete)orient();}if(full){full.src=item.src;full.alt=item.alt;}const fullCaption=document.getElementById('infoGalleryFullscreenCaption');if(fullCaption)fullCaption.textContent=item.text;
 const counter=pointStoryScroll.querySelector('#infoGalleryCounter');if(counter)counter.textContent=`${String(infoGalleryState.activeIndex+1).padStart(2,'0')} / ${String(infoGalleryState.items.length).padStart(2,'0')}`;
 const caption=pointStoryScroll.querySelector('#infoGalleryCaption');if(caption)caption.textContent=item.text;const v2Counter=pointStoryScroll.querySelector("#infoGalleryV2Counter");const countFrame=pointStoryScroll.querySelector(".info-gallery-frame");if(countFrame)countFrame.dataset.photoCount=`${infoGalleryState.activeIndex+1} из ${infoGalleryState.items.length}`;if(v2Counter)v2Counter.textContent=`${infoGalleryState.activeIndex+1} из ${infoGalleryState.items.length}`;
 pointStoryScroll.querySelectorAll('[data-info-gallery-index]').forEach((button,index)=>{button.classList.toggle('active',index===infoGalleryState.activeIndex);button.setAttribute('aria-current',index===infoGalleryState.activeIndex?'true':'false');if(index===infoGalleryState.activeIndex){const strip=button.parentElement;const box=button.getBoundingClientRect(),track=strip.getBoundingClientRect();strip.scrollBy({left:box.left+box.width/2-track.left-track.width/2,behavior:'smooth'});}});
}
function selectInfoGalleryItem(index){const total=infoGalleryState.items.length;if(!total)return;infoGalleryState.activeIndex=(Number(index)+total)%total;const frame=pointStoryScroll?.querySelector('.info-gallery-frame');if(frame){frame.classList.remove('switching');void frame.offsetWidth;frame.classList.add('switching');setTimeout(()=>frame.classList.remove('switching'),300);}renderInfoGallery();takePhotoEffect(frame);}
function closeInfoGalleryFullscreen(){
 const full=document.getElementById('infoGalleryFullscreen');
 pointStoryOverlay?.classList.remove('photo-open');
 if(full){full.classList.remove('open');setTimeout(()=>{if(!full.classList.contains('open'))full.hidden=true;},220);}
}
function renderPointStory(){
 if(!pointStoryScroll)return;document.getElementById('infoGalleryFullscreen')?.remove();const r=route(),p=point();if(storyHeaderKicker)storyHeaderKicker.textContent=`Маршрут ${String(r.id).padStart(2,'0')} · точка ${String(r.points.indexOf(p)+1).padStart(2,'0')}`;if($('storyHeaderAddress'))$('storyHeaderAddress').textContent=p.address;
 infoGalleryState.items=storyGalleryItems(p);infoGalleryState.activeIndex=0;
 pointStoryScroll.dataset.pointKey=pointKey(r.id,p.id);
 const story=p.story;
 const intro=story?.history||['Материалы об этой точке готовятся. Здесь появится полный рассказ об истории места.'];
 const context=story?.context||['Дополнительный исторический контекст будет добавлен вместе с материалами этой точки.'];
 pointStoryScroll.innerHTML=`<article class="story-article info-story-article">
   <div class="story-rule story-rule-first"><span>История места</span><i></i></div>
   <section class="story-section"><div class="story-columns">${intro.map((t,index)=>`<p class="story-prose-block">${t}</p>`).join('')}</div></section>
   ${story?.quote?`<div class="gallery-compare quote-compare" aria-label="Показ цитаты"><button type="button" data-quote-complete hidden>Показать целиком</button></div><blockquote class="story-quote"><span class="story-quote-mark">“</span><p>${story.credit?story.credit+' <br>':''}${story.quote}</p></blockquote>`:''}
   <div class="story-rule"><span>Галерея</span><i></i></div>
   <figure class="story-image-band story-image-slider" data-gallery-variant="${infoGalleryVariant}" aria-label="Фотографии точки">
     <div class="gallery-v2-top"><span>Архив</span><span id="infoGalleryV2Counter">1 из ${infoGalleryState.items.length}</span></div>
     <div class="info-gallery-thumbs" aria-label="Миниатюры фотографий">${infoGalleryState.items.map((item,index)=>`<button type="button" data-info-gallery-index="${index}" class="info-gallery-thumb ${index===0?'active':''}" aria-label="Фото ${index+1}: ${item.alt}"><img src="${item.src}" alt=""></button>`).join('')}</div>
     <div class="info-gallery-body"><div class="info-gallery-frame" data-photo-count="1 из ${infoGalleryState.items.length}"><button class="info-gallery-main" id="infoGalleryOpen" type="button" aria-label="Открыть фотографию в полном размере"><img id="infoGalleryMainImage" src="${infoGalleryState.items[0].src}" alt="${infoGalleryState.items[0].alt}"></button><button type="button" class="gallery-examine" data-gallery-examine aria-label="Открыть фотографию в полном размере"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="6.5"/><path d="m15 15 6 6"/></svg></button><button class="story-gallery-prev" data-info-gallery-step="-1" type="button" aria-label="Предыдущая фотография">←</button><button class="story-gallery-next" data-info-gallery-step="1" type="button" aria-label="Следующая фотография">→</button></div>
     <figcaption><div class="gallery-caption-top"><span>Архивные материалы</span><span id="infoGalleryCounter">01 / ${String(infoGalleryState.items.length).padStart(2,'0')}</span></div><p id="infoGalleryCaption">${infoGalleryState.items[0].text}</p></figcaption></div>
     <div class="gallery-v3-stage"><div class="gallery-v3-grid">${infoGalleryState.items.map((item,index)=>`<figure class="gallery-v3-item"><button type="button" data-gallery-open-index="${index}" aria-label="Рассмотреть: ${item.alt}"><span class="gallery-v3-photo"><img src="${item.src}" alt="${item.alt}" loading="lazy"><span class="gallery-v3-loupe" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="10" cy="10" r="6.5"/><path d="m15 15 6 6"/></svg></span></span></button><figcaption><span class="gallery-v3-number">${String(index+1).padStart(2,'0')}</span><span>${item.text}</span></figcaption></figure>`).join('')}</div></div>
     <div class="gallery-v3-captions">${infoGalleryState.items.map((item,index)=>`<button type="button" data-gallery-open-index="${index}"><span>${String(index+1).padStart(2,'0')}</span>${item.text}<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="6.5"/><path d="m15 15 6 6"/></svg></button>`).join('')}</div>
   </figure>
   ${context.length?`<div class="story-rule story-rule-second"><span>Контекст</span><i></i></div>
   <section class="story-section story-context-section"><div class="story-context-copy">${context.map((t,i)=>`<p>${story?.contextDraft&&i===context.length-1?'<small class="editorial-note">Рабочий абзац: текст дорабатывается.</small>':''}${t}</p>`).join('')}</div></section>`:''}
   ${story?.fact?.length?`<aside class="story-fact"><span>Интересный факт</span>${story.fact.map(t=>`<p>${t}</p>`).join('')}</aside>`:''}
   <div class="info-gallery-fullscreen" id="infoGalleryFullscreen" role="dialog" aria-modal="true" aria-label="Фотография" hidden><img class="info-gallery-fullscreen-photo" id="infoGalleryFullscreenImage" src="${infoGalleryState.items[0].src}" alt="${infoGalleryState.items[0].alt}"><p class="info-gallery-full-caption" id="infoGalleryFullscreenCaption">${infoGalleryState.items[0].text}</p><button class="info-gallery-close-zone" type="button" id="infoGalleryClose" aria-label="Закрыть фотографию"><span class="info-gallery-close-glyph" aria-hidden="true"></span></button></div>
 </article>`;
 const fullscreen=document.getElementById('infoGalleryFullscreen');
 const fullscreenClose=pointStoryScroll.querySelector('#infoGalleryClose');
 if(fullscreen)document.body.append(fullscreen);
 if(fullscreenClose)fullscreenClose.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();closeInfoGalleryFullscreen();});
 if(fullscreen)fullscreen.addEventListener('click',e=>{if(e.target===fullscreen||e.target.id==='infoGalleryFullscreenImage'){e.preventDefault();e.stopPropagation();closeInfoGalleryFullscreen();}});
 pointStoryScroll.scrollTo({top:0,behavior:"instant"});const firstImage=pointStoryScroll.querySelector('#infoGalleryMainImage');if(firstImage){const orient=()=>{const frame=firstImage.closest('.info-gallery-frame');frame?.classList.toggle('portrait',firstImage.naturalHeight>firstImage.naturalWidth);if(frame&&firstImage.naturalWidth)frame.style.setProperty('--photo-ratio',firstImage.naturalWidth/firstImage.naturalHeight);};firstImage.onload=orient;if(firstImage.complete)orient();}requestAnimationFrame(()=>{updatePointStoryHint();observeStorySections(pointStoryScroll);updateReadingPosition();normalizeArrowButtons(pointStoryScroll);});
}

async function pilotMapKey(){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);
 try{
  const response=await fetch('https://d5da4j7dsofk4f65fd87.fovt0b64.apigw.yandexcloud.net/v1/config',{cache:'no-store',signal:controller.signal});
  if(!response.ok)throw Error('Map config unavailable');
  const config=await response.json();
  if(config.mapsEnabled!==true||typeof config.yandexMapsApiKey!=='string'||!config.yandexMapsApiKey.trim())throw Error('Map config missing');
  return config.yandexMapsApiKey.trim();
 }finally{clearTimeout(timer);}
}
function loadYandex(){
 if(window.ymaps) return Promise.resolve(window.ymaps);
 if(yandexReadyPromise) return yandexReadyPromise;
 yandexReadyPromise=(mapPilot?pilotMapKey():Promise.resolve(document.querySelector('meta[name="yandex-maps-api-key"]')?.content?.trim()||window.YANDEX_MAPS_API_KEY||'')).then(apiKey=>new Promise((resolve,reject)=>{
   const existing=document.querySelector('script[data-yandex-api="true"]');
   if(existing){
     existing.addEventListener('load',()=>window.ymaps?window.ymaps.ready(()=>resolve(window.ymaps)):reject(new Error('ymaps missing')));
     existing.addEventListener('error',reject);
     return;
   }
   const s=document.createElement('script');
   s.src=`https://api-maps.yandex.ru/2.1/?lang=ru_RU${apiKey?`&apikey=${encodeURIComponent(apiKey)}`:''}`;
   s.async=true;
   s.dataset.yandexApi='true';
   s.onload=()=>window.ymaps?window.ymaps.ready(()=>resolve(window.ymaps)):reject(new Error('ymaps missing'));
   s.onerror=reject;
   document.head.appendChild(s);
 })).catch(error=>{
  yandexReadyPromise=null;
  document.querySelector('script[data-yandex-api="true"]')?.remove();
  throw error;
 });
 return yandexReadyPromise;
}
function initMapWhenVisible(){
 const loader=$('mapLoader');
 if(loader){loader.textContent='Загрузка карты…';loader.classList.add('hidden');setTimeout(()=>{if(!ymap&&!yandexScreen.hidden)loader.classList.remove('hidden');},4500);}
 // the screen must be visible before Yandex reads container dimensions
 requestAnimationFrame(()=>setTimeout(initYandexMap,120));
}
function initYandexMap(){
 if(ymap){resizeMapSoon();return;}
 const el=$('ymap');
 if(!el || yandexScreen.hidden || el.offsetWidth<20 || el.offsetHeight<20){
   setTimeout(initYandexMap,180);
   return;
 }
 loadYandex().then(()=>{
   const el=$('ymap');
   if(!el || yandexScreen.hidden || el.offsetWidth<20 || el.offsetHeight<20){
     setTimeout(initYandexMap,180);
     return;
   }
   let savedMapView=null;
  try{savedMapView=JSON.parse(localStorage.getItem(mapPilot?'gm_map_view_pilot_v1':'gm_map_view_v1')||'null');}catch(error){}
  const initialCenter=Array.isArray(savedMapView?.center)?savedMapView.center:[59.931,30.3405];
  const initialZoom=Number(savedMapView?.zoom)||14;
  ymap=new ymaps.Map(el,{center:initialCenter,zoom:initialZoom,controls:['zoomControl']},{suppressMapOpenBlock:true,yandexMapDisablePoiInteractivity:true});
  let saveMapTimer=0;
  ymap.events.add('boundschange',()=>{
    window.clearTimeout(saveMapTimer);
    saveMapTimer=window.setTimeout(()=>{
      try{localStorage.setItem(mapPilot?'gm_map_view_pilot_v1':'gm_map_view_v1',JSON.stringify({center:ymap.getCenter(),zoom:ymap.getZoom(),updatedAt:Date.now()}));}catch(error){}
    },400);
  });
   ymap.controls.get('zoomControl').options.set({size:'small',position:{left:12,top:112}});
   installMapStopHints();
   rebuildRouteObjects();
   // Auxiliary landmarks are intentionally omitted: only the selected route stays on the map.
   if(!savedMapView) fitSelectedRouteBounds();
   const loader=$('mapLoader');
   if(loader) loader.classList.add('hidden');
   updateMapMarkers();
   resizeMapSoon();
 }).catch((err)=>{
   const loader=$('mapLoader');
   if(loader){
    loader.textContent=location.protocol==='file:'?'Карта не загрузилась. Откройте приложение по HTTPS или через локальный сервер.':'Карта Яндекса не загрузилась. ';
    if(location.protocol!=='file:'){
     const retry=document.createElement('button');retry.type='button';retry.className='map-retry';
     retry.textContent='Повторить';retry.addEventListener('click',initMapWhenVisible,{once:true});loader.append(retry);
    }
    loader.classList.remove('hidden');
   }
   console.error('Yandex Maps failed');
 });
}
function createRouteLayout(p,index,r){
 const st=mapMarkerStatus(r,p);
 const color=r.color;
 const activeClass = point().id===p.id ? 'active' : '';
 return ymaps.templateLayoutFactory.createClass(`<div class="route-pin-layout ${r.colorClass} ${st} ${activeClass}" style="--route-color:${color};opacity:1;filter:none;" data-point="${p.id}"><span class="pulse-ring ring-a"></span><span class="pulse-ring ring-b"></span><div class="pin-badge" style="background:${color};color:${color};opacity:1;filter:none;"><span class="num">${String(index+1).padStart(2,'0')}</span></div>${st==='passed'?'<span class="route-complete-check" aria-hidden="true">✓</span>':''}</div>`);
}
function createLandmarkLayout(l){return ymaps.templateLayoutFactory.createClass(`<div class="landmark-layout"><img src="${l.img}" alt=""></div>`)}

function updateStaticMapMarkers(){}
function setRouteStatus(message=''){
 const status=$('routeStatus');if(!status)return;
 const error=Boolean(message)&&!message.startsWith('Строим');
 status.textContent=error?message:'';status.hidden=!error;status.classList.toggle('error',error);
}
function makeQuietRouteLine(lines,color){
 const layer=new ymaps.GeoObjectCollection();
 // Draw the warm outline below the wine-red dashed line to separate it from street labels.
 for(const line of lines)layer.add(new ymaps.Polyline(line,{},{strokeColor:'#f8eddd',strokeWidth:8,strokeOpacity:.80,openHintOnHover:false,openBalloonOnClick:false}));
 for(const line of lines)layer.add(new ymaps.Polyline(line,{},{strokeColor:color,strokeWidth:4,strokeOpacity:.88,strokeStyle:'shortdash',openHintOnHover:false,openBalloonOnClick:false}));
 return layer;
}
function createConditionalRouteLine(r){
 return makeQuietRouteLine([r.points.map(routeStopCoord)],r.color);
}
function rebuildRouteObjects(){
 if(!ymap||!window.ymaps)return;
 ++mapFocusSequence;
 routeObjects.forEach(obj=>ymap.geoObjects.remove(obj));routeObjects=[];
 if(routeLine)ymap.geoObjects.remove(routeLine);
 clearSelectedObjectMarker();
 hideMapStopHint();
 const r=route();
 setRouteStatus('Строим пешеходный маршрут…');
 if(r.walkLines?.length){
   routeLine=makeQuietRouteLine(r.walkLines,r.color);
   setRouteStatus('');
 }else if(ymaps.multiRouter?.MultiRoute){
   const pedestrianRoute=new ymaps.multiRouter.MultiRoute({referencePoints:r.points.map(routeStopCoord),params:{routingMode:'pedestrian',results:1}}, {
     boundsAutoApply:false,wayPointVisible:false,viaPointVisible:false,pinVisible:false,
     routeStrokeColor:r.color,routeStrokeOpacity:.15,routeStrokeWidth:3,routeStrokeStyle:'shortdash',
     routeActiveStrokeColor:r.color,routeActiveStrokeOpacity:.88,routeActiveStrokeWidth:4,routeActiveStrokeStyle:'shortdash',
     routePedestrianSegmentStrokeColor:r.color,routePedestrianSegmentStrokeStyle:'shortdash',
     routeActivePedestrianSegmentStrokeColor:r.color,routeActivePedestrianSegmentStrokeWidth:4,routeActivePedestrianSegmentStrokeStyle:'shortdash',
     routeMarkerVisible:false,routeActiveMarkerVisible:false
   });
   routeLine=pedestrianRoute;
   pedestrianRoute.events.once('update',()=>{if(routeLine===pedestrianRoute)setRouteStatus('');});
   pedestrianRoute.model.events.add('requestfail',()=>{
     if(routeLine!==pedestrianRoute)return;
     ymap.geoObjects.remove(pedestrianRoute);
     routeLine=createConditionalRouteLine(r);
     ymap.geoObjects.add(routeLine);
     setRouteStatus('');
   });
 }else{
   routeLine=createConditionalRouteLine(r);
   setRouteStatus('');
 }
 if(routeLine)ymap.geoObjects.add(routeLine);
 routeObjects=r.points.map((p,index)=>{
   const pm=new ymaps.Placemark(routeStopCoord(p),{},{openHintOnHover:false,openBalloonOnClick:false,iconLayout:createRouteLayout(p,index,r),iconShape:{type:'Rectangle',coordinates:[[-24,-58],[24,0]]},zIndex:120});
   pm.pointId=p.id;
   pm.events.add('mouseenter',evt=>showSdkStopHint(r,p,evt));
   pm.events.add('mouseleave',hideMapStopHint);
   pm.events.add('click',()=>{hideMapStopHint();selectPoint(p.id,{fromMap:true});});
   ymap.geoObjects.add(pm);return pm;
 });
 updateSelectedObjectMarker();
 fitSelectedRouteBounds();
}
function fitSelectedRouteBounds(){
 if(!ymap)return;const r=route(),coords=[...r.points.map(routeStopCoord),...(r.walkLines||[]).flat()];if(!coords.length)return;
 if(coords.length===1){ymap.setCenter(coords[0],15);return;}
 const lats=coords.map(c=>c[0]),lons=coords.map(c=>c[1]);
 const bounds=[[Math.min(...lats),Math.min(...lons)],[Math.max(...lats),Math.max(...lons)]];
 ymap.setBounds(bounds,{checkZoomRange:true,zoomMargin:[116,38,170,38]});
}
function updateMapMarkers(){hideMapStopHint();if(!routeObjects.length||!window.ymaps){updateSelectedObjectMarker();return;}const r=route();routeObjects.forEach((obj,index)=>{const p=r.points.find(x=>x.id===obj.pointId);if(p){obj.options.set('iconLayout',createRouteLayout(p,index,r));obj.options.set('iconShape',{type:'Rectangle',coordinates:point().id===p.id?[[-24,-58],[24,0]]:[[-22,-22],[22,22]]});obj.options.set('zIndex',point().id===p.id?140:110);}});updateSelectedObjectMarker();}
function clearSelectedObjectMarker(){
 if(ymap&&selectedObjectMark)ymap.geoObjects.remove(selectedObjectMark);
 if(ymap&&selectedObjectLink)ymap.geoObjects.remove(selectedObjectLink);
 selectedObjectMark=null;
 selectedObjectLink=null;
}
function focusSelectedObject(){
 const p=point(),r=route();if(!ymap||selectedObjectDistance(p)===null)return;
 hideMapStopHint();closeSheet({skipFocus:true});
 const seq=++mapFocusSequence;
 const a=routeStopCoord(p),b=p.coord;
 const bounds=[[Math.min(a[0],b[0]),Math.min(a[1],b[1])],[Math.max(a[0],b[0]),Math.max(a[1],b[1])]];
 setTimeout(()=>{
   if(seq!==mapFocusSequence||route()!==r||point()!==p||!ymap)return;
   ymap.setBounds(bounds,{checkZoomRange:true,zoomMargin:[145,65,190,65],duration:250});
 },120);
}
function updateSelectedObjectMarker(){
 const p=point(),meters=selectedObjectDistance(p);
 let objectButton=$('mapObjectButton');
 if(!objectButton&&mapPilot&&meters!==null){
   objectButton=document.createElement('button');objectButton.id='mapObjectButton';objectButton.type='button';objectButton.className='map-object-button';
   objectButton.addEventListener('click',focusSelectedObject);
   $('contextAddress')?.after(objectButton);
 }
 if(objectButton){
   objectButton.hidden=meters===null;
   objectButton.disabled=!ymap;
   objectButton.textContent=meters===null?'':'Здание · '+meters+' м по прямой ↗';
   objectButton.setAttribute('aria-label',meters===null?'Расположение здания':'Показать здание, '+meters+' метров от остановки по прямой');
 }
 let info=$('pilotObjectHint');
 if(!info&&mapPilot&&meters!==null){
   info=document.createElement('p');info.id='pilotObjectHint';info.className='point-now';info.setAttribute('role','status');
   $('mapPointNow')?.after(info);
 }
 if(info){info.hidden=meters===null;info.textContent=meters===null?'':'Объект — в '+meters+' м от остановки по прямой. Тонкая линия связывает остановку со зданием, но не показывает пешеходный путь.';}
 clearSelectedObjectMarker();
 if(!ymap||!window.ymaps||meters===null)return;
 // The connector shows the spatial relationship, not a walkable leg.
 // Start at the assigned route anchor, even when it was set manually.
 selectedObjectLink=new ymaps.Polyline([routeStopCoord(p),p.coord],{},{
   strokeColor:'#75644e',strokeWidth:2,strokeOpacity:.92,strokeStyle:'solid',
   zIndex:100,interactiveZIndex:false,openHintOnHover:false,openBalloonOnClick:false
 });
 ymap.geoObjects.add(selectedObjectLink);
 selectedObjectMark=new ymaps.Placemark(p.coord,{},{iconLayout:ymaps.templateLayoutFactory.createClass('<span class="map-object-emblem" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9 12 4l9 5M5 10h14M6 11v7m4-7v7m4-7v7m4-7v7M4 19h16"/></svg></span>'),iconShape:{type:'Circle',coordinates:[0,0],radius:12},zIndex:145,openBalloonOnClick:false,openHintOnHover:false,interactiveZIndex:false});
 selectedObjectMark.events.add('click',focusSelectedObject);
 ymap.geoObjects.add(selectedObjectMark);
}
// A restrained card within the map; SDK events are used because Yandex
// may intercept DOM events on a separate hit-test layer.
let mapHintNode=null,mapHintArea=null,lastMapPointer='';
function hideMapStopHint(){if(mapHintNode)mapHintNode.hidden=true;}
function installMapStopHints(){
 const host=$('ymap');if(!host||host.dataset.stopHints)return;
 host.dataset.stopHints='1';
 const area=$('mapArea')||host;
 const tip=document.createElement('div');tip.className='map-stop-hover';tip.hidden=true;tip.setAttribute('role','tooltip');
 const title=document.createElement('strong'),address=document.createElement('span'),state=document.createElement('small');
 tip.append(title,address,state);area.append(tip);mapHintNode=tip;mapHintArea=area;
 const notePointer=ev=>{lastMapPointer=ev.pointerType||'';if(lastMapPointer&&lastMapPointer!=='mouse')hideMapStopHint();};
 host.addEventListener('pointermove',notePointer,true);
 host.addEventListener('pointerdown',notePointer,true);
 host.addEventListener('pointerleave',hideMapStopHint);
 for(const type of ['pointerdown','pointercancel','wheel'])host.addEventListener(type,hideMapStopHint,true);
}
function showSdkStopHint(r,p,evt){
 if(!mapHintNode||!mapHintArea||route()!==r)return;
 if(lastMapPointer&&lastMapPointer!=='mouse')return;
 if(!lastMapPointer&&!window.matchMedia?.('(hover: hover) and (pointer: fine)').matches)return;
 const cp=evt?.get('clientPixels');if(!Array.isArray(cp)||!cp.every(Number.isFinite))return;
 const [title,address,state]=mapHintNode.children;
 title.textContent=p.name;address.textContent=mapShortAddress(p.address);
 const completed=mapMarkerStatus(r,p)==='passed';
 state.hidden=!completed;state.textContent=completed?'✓ Пройдено':'';
 mapHintNode.hidden=false;
 const box=mapHintArea.getBoundingClientRect(),width=mapHintNode.offsetWidth,height=mapHintNode.offsetHeight;
 const px=cp[0]-box.left,py=cp[1]-box.top;
 const x=px+14+width>box.width-10?px-width-14:px+14;
 const y=py+18+height>box.height-10?py-height-14:py+18;
 mapHintNode.style.left=Math.max(8,Math.min(x,box.width-width-8))+'px';
 mapHintNode.style.top=Math.max(8,Math.min(y,box.height-height-8))+'px';
}
function resizeMapSoon(){if(!ymap)return; [50,250,500].forEach(t=>setTimeout(()=>ymap.container.fitToViewport(),t))}
function haversine(a,b){
 const toRad=v=>v*Math.PI/180;
 const R=6371000;
 const dLat=toRad(b[0]-a[0]);
 const dLon=toRad(b[1]-a[1]);
 const lat1=toRad(a[0]);
 const lat2=toRad(b[0]);
 const h=Math.sin(dLat/2)**2+Math.cos(lat1)*Math.cos(lat2)*Math.sin(dLon/2)**2;
 return 2*R*Math.asin(Math.sqrt(h));
}
let geoRequested=false,geoLastPosition=null,geoPendingSuccess=null,geoPendingError=null;
let geoGatePending=false;
const GEO_PERMISSION_KEY='theatre-geolocation-choice-v1';
function rememberGeoChoice(value){try{localStorage.setItem(GEO_PERMISSION_KEY,value)}catch(e){}}
async function startGeoWatch(){
 if($('yandexScreen')?.hidden || geoWatchId!==null||geoRequested||geoGatePending||!navigator.geolocation)return;
 geoGatePending=true;
 let remembered=null;try{remembered=localStorage.getItem(GEO_PERMISSION_KEY)}catch(e){}
 let permission=null;try{permission=await navigator.permissions?.query({name:'geolocation'})}catch(e){}
 if(permission?.state==='denied'){rememberGeoChoice('denied');geoGatePending=false;return;}
 if(remembered && permission?.state!=='granted'){geoGatePending=false;return;}
 if($('yandexScreen')?.hidden){geoGatePending=false;return;}
 geoRequested=true;geoGatePending=false;rememberGeoChoice('asked');
 geoWatchId=navigator.geolocation.watchPosition(position=>{
  rememberGeoChoice('granted');geoLastPosition=position;
  if(geoPendingSuccess){geoPendingSuccess(position);geoPendingSuccess=null;geoPendingError=null;}
  if($('yandexScreen')?.hidden)return;
  const coords=[position.coords.latitude,position.coords.longitude],r=route();let changed=false;
  for(const p of r.points){if(haversine(coords,routeStopCoord(p))<=220&&!passed.has(pointKey(r.id,p.id))){passed.add(pointKey(r.id,p.id));changed=true;}}
  if(changed){saveState();renderDrawerList();updateMapMarkers();}
 },error=>{if(error.code===1)rememberGeoChoice('denied');if(geoPendingError)geoPendingError(error);geoPendingSuccess=null;geoPendingError=null;}, {enableHighAccuracy:true,maximumAge:30000,timeout:12000});
}
function stopGeoWatch(){/* One shared watch per page prevents repeated permission prompts on navigation. */}
function sharedLocation(success,error){
 if(geoLastPosition){success(geoLastPosition);return;}
 if(geoPendingSuccess)return;
 if(geoRequested&&geoWatchId===null){error({code:1});return;}
 geoPendingSuccess=success;geoPendingError=error;startGeoWatch();
 setTimeout(()=>{if(geoPendingError){geoPendingError({code:3});geoPendingSuccess=null;geoPendingError=null;}},12000);
}
window.addEventListener('pagehide',()=>{if(geoWatchId!==null)navigator.geolocation?.clearWatch(geoWatchId)});
function locateUser(){
 if(!ymap||!navigator.geolocation){geoAction.classList.add('error');setTimeout(()=>geoAction.classList.remove('error'),1000);return}
 geoAction.classList.add('active');
 sharedLocation(pos=>{
   const coords=[pos.coords.latitude,pos.coords.longitude];
   if(userMark)ymap.geoObjects.remove(userMark);
   userMark=new ymaps.Placemark(coords,{},{openHintOnHover:false,iconLayout:ymaps.templateLayoutFactory.createClass('<div class="route-pin-layout user-layout active" style="--route-color:#962e2a;opacity:1;filter:none;"><div class="pin-badge" style="background:#962e2a;color:#962e2a;opacity:1;filter:none;"><span class="num">◎</span></div></div>'),iconShape:{type:'Rectangle',coordinates:[[-24,-58],[24,0]]},zIndex:140});
   ymap.geoObjects.add(userMark);
   const r=route();r.points.forEach(p=>{if(haversine(coords,routeStopCoord(p))<=220)markPassed(r.id,p.id)});
   ymap.setCenter(coords,15,{duration:300});
   geoAction.classList.remove('active');
   updateRouteUI();
 },()=>{geoAction.classList.remove('active');geoAction.classList.add('error');setTimeout(()=>geoAction.classList.remove('error'),1200)},{enableHighAccuracy:true,timeout:8000,maximumAge:60000})
}
function formatTime(s){if(!isFinite(s))return'00:00';return`${String(Math.floor(s/60)).padStart(2,'0')}:${String(Math.floor(s%60)).padStart(2,'0')}`}
function resetAudio(){audio.pause();audio.currentTime=0;audioPlay.classList.remove('playing');audioSeek.value=0;audioCurrent.textContent='00:00'}
function toggleAudio(){audio.paused?audio.play():audio.pause()}
function safeOn(id,ev,fn){const el=$(id);if(el)el.addEventListener(ev,fn)}
function startSelectedRoute(){$('fullRouteAudio')?.pause();closeContentModal(routeDetailModal);show('yandex','routes');setTimeout(()=>{updateRouteUI();closeSheet();},180);}
function rememberHomeOrigin(){
 homeReturnState={routeId:selectedRoute,pointId:point().id,sheetOpen:!pointSheet.classList.contains('closed')};
 try{sessionStorage.setItem(HOME_RETURN_KEY,JSON.stringify(homeReturnState));}catch(error){}
 const button=$('returnToRoute');if(button){button.hidden=false;button.querySelector('span').textContent=`Маршрут ${String(selectedRoute).padStart(2,'0')} · точка ${route().points.indexOf(point())+1}`;}
 show('intro');
}
function restoreHomeOrigin(){
 if(!homeReturnState){try{homeReturnState=JSON.parse(sessionStorage.getItem(HOME_RETURN_KEY)||'null');}catch(error){homeReturnState=null;}}
 if(!homeReturnState)return;
 selectedRoute=Number(homeReturnState.routeId)||selectedRoute;selectedPoints[selectedRoute]=Number(homeReturnState.pointId)||1;markViewed(selectedRoute,point().id);
 show('yandex','intro');setTimeout(()=>{updateRouteUI();homeReturnState.sheetOpen?openSheet():closeSheet();},180);
}
try{homeReturnState=JSON.parse(sessionStorage.getItem(HOME_RETURN_KEY)||'null');}catch(error){homeReturnState=null;}
if(homeReturnState){const button=$('returnToRoute'),r=routes.find(r=>r.id===Number(homeReturnState.routeId));if(button&&r){button.hidden=false;const n=r.points.findIndex(p=>p.id===Number(homeReturnState.pointId));button.querySelector('span').textContent=`Маршрут ${String(r.id).padStart(2,'0')} · точка ${Math.max(0,n)+1}`;}}
safeOn('chooseRoute','click',()=>{guideStep=0;renderGuideStep();openContentModal(walkGuideModal)});
safeOn('goMapFromIntro','click',()=>show('routes'));
safeOn('returnToRoute','click',restoreHomeOrigin);
safeOn('openRouteMap','click',startSelectedRoute);
safeOn('routeStartInline','click',startSelectedRoute);
safeOn('backToIntro','click',()=>show('intro'));
safeOn('openPrologueMenu','click',()=>openPrologueMenu('project'));
safeOn('openIntroMenu','click',()=>openPrologueMenu('project'));
safeOn('closePrologueMenu','click',closePrologueMenu);
safeOn('goRouteSelect','click',()=>show('routes'));
safeOn('backToPrologue','click',()=>{if(routeListOrigin==='yandex'){show('yandex','routes');setTimeout(openSheet,180)}else show('intro');});
safeOn('mapLogoHome','click',rememberHomeOrigin);
safeOn('goHome','click',rememberHomeOrigin);
safeOn('menuGoRouteSelect','click',()=>{closePrologueMenu();show('routes');});
safeOn('drawerGoRouteSelect','click',()=>{closeDrawer();show('routes','yandex');});
safeOn('openWalkGuide','click',()=>openContentModal(walkGuideModal));
safeOn('closeWalkGuide','click',()=>closeContentModal(walkGuideModal));
safeOn('guideRouteSelect','click',()=>{closeContentModal(walkGuideModal);show('routes','intro');});
function openRouteDetailFrom(origin){routeDetailOrigin=origin;$('startRouteFromDetail').textContent=origin==='drawer'?'Продолжить прогулку':'Начать прогулку';renderRouteDetail();openContentModal(routeDetailModal)}
safeOn('openRouteDetail','click',()=>openRouteDetailFrom('routes'));
let guideStep=0,guideCatSeen=false;
function renderGuideStep(){
 if(guideStep>=0&&guideStep<3)guideCatSeen=false;
 if(guideStep===3)guideCatSeen=true;
 const cat=walkGuideModal.querySelector('.guide-kept-cat');if(cat)cat.hidden=!guideCatSeen;
 document.querySelectorAll('[data-walk-section]').forEach(section=>{
  const open=Number(section.dataset.walkSection)===guideStep;
  section.classList.toggle('is-open',open);
  section.querySelector('.walk-step-trigger').setAttribute('aria-expanded',String(open));
  section.querySelector('.walk-step-panel').hidden=!open;
 });
}
document.querySelectorAll('[data-walk-step]').forEach(button=>button.addEventListener('click',()=>{
 const next=Number(button.dataset.walkStep);if(next<3)guideCatSeen=false;
 guideStep=guideStep===next?-1:next;renderGuideStep();
 if(guideStep>=0)requestAnimationFrame(()=>revealGuidePanel(button.closest('.walk-step')));
}));
renderGuideStep();

safeOn('closeRouteDetail','click',()=>{$('fullRouteAudio')?.pause();if(routeDetailOrigin==='drawer'){openDrawer('points');setTimeout(()=>closeContentModal(routeDetailModal),160)}else closeContentModal(routeDetailModal)});
safeOn('startRouteFromDetail','click',startSelectedRoute);
safeOn('openDrawer','click',()=>openDrawer('points'));
safeOn('drawerRouteDetail','click',()=>{closeDrawer();openRouteDetailFrom('drawer');});
safeOn('openRouteList','click',()=>openDrawer('points'));
safeOn('openPointStory','click',(e)=>{e.preventDefault();e.stopPropagation();openPointOverlay(pointStoryOverlay);});
safeOn('pointReadMore','click',(e)=>{e.preventDefault();e.stopPropagation();openPointOverlay(pointStoryOverlay);});
safeOn('closePointGallery','click',(e)=>{e.preventDefault();e.stopPropagation();closePointOverlay(pointGalleryOverlay);});
safeOn('closePointStory','click',(e)=>{e.preventDefault();e.stopPropagation();closePointOverlay(pointStoryOverlay);});safeOn('pointStoryBottomBack','click',()=>closePointOverlay(pointStoryOverlay));safeOn('pointStoryScrollHint','click',()=>{const atBottom=pointStoryScroll.scrollTop+pointStoryScroll.clientHeight>=pointStoryScroll.scrollHeight-10;pointStoryScroll.scrollTo({top:atBottom?0:pointStoryScroll.scrollHeight,behavior:'smooth'});});
safeOn('closeDrawer','click',closeDrawer);
safeOn('geoAction','click',locateUser);
safeOn('sheetToggle','click',(e)=>{e.stopPropagation();toggleSheet();});
safeOn('sheetPeek','click',openSheet);
pointSheet.addEventListener('click',e=>{ if(pointSheet.classList.contains('closed')) openSheet(); });
safeOn('peekPrev','click',e=>{e.stopPropagation();changePoint(-1,true)});
safeOn('peekNext','click',e=>{e.stopPropagation();changePoint(1,true)});
safeOn('mapBack','click',()=>changePoint(-1));
safeOn('nextRoute','click',()=>changePoint(1));
drawer.addEventListener('click',e=>{if(e.target===drawer)closeDrawer()});
drawerTabs.forEach(b=>b.addEventListener('click',()=>{if(b.dataset.tab==='route'){closeDrawer();openRouteDetailFrom('drawer');return;}setDrawerTab(b.dataset.tab)}));
prologueMenuTabs.forEach(b=>b.addEventListener('click',()=>setPrologueMenuTab(b.dataset.prologueTab)));
posterFilterButtons.forEach(b=>b.addEventListener('click',()=>setPosterFilter(b.dataset.posterFilter)));
contactModeButtons.forEach(b=>b.addEventListener('click',()=>setContactMode(b.dataset.contactMode)));
if(prologueMenuDrawer) prologueMenuDrawer.addEventListener('click',e=>{if(e.target===prologueMenuDrawer)closePrologueMenu()});
if(pointGalleryOverlay) pointGalleryOverlay.addEventListener('click',e=>{if(e.target===pointGalleryOverlay)closePointOverlay(pointGalleryOverlay)});
if(pointGalleryBoard) pointGalleryBoard.addEventListener('click',e=>{
 const thumb=e.target.closest('[data-gallery-index]');
 if(!thumb||!pointGalleryBoard.contains(thumb)) return;
 e.preventDefault();
 e.stopPropagation();
 selectGalleryItem(Number(thumb.dataset.galleryIndex));
});
if(pointStoryOverlay) pointStoryOverlay.addEventListener('click',e=>{if(e.target===pointStoryOverlay)closePointOverlay(pointStoryOverlay)});
if(walkGuideModal)walkGuideModal.addEventListener('click',e=>{if(e.target===walkGuideModal)closeContentModal(walkGuideModal)});
if(walkGuideModal)walkGuideModal.addEventListener('click',e=>{
 const toggle=e.target.closest('[data-guide-toggle]');if(!toggle)return;
 const card=toggle.closest('.guide-feature');const willOpen=!card.classList.contains('active');
 const composition=card.closest('.guide-composition');
 walkGuideModal.querySelectorAll('.guide-feature').forEach(item=>{item.classList.remove('active');const button=item.querySelector('[data-guide-toggle]');if(button){button.setAttribute('aria-expanded','false');const sign=button.querySelector('b');if(sign)sign.textContent='+';}});
 if(composition)composition.classList.remove('guide-step-0','guide-step-1','guide-step-2','guide-step-3','guide-step-4');
 if(willOpen){card.classList.add('active');toggle.setAttribute('aria-expanded','true');const sign=toggle.querySelector('b');if(sign)sign.textContent='−';if(composition)composition.classList.add(`guide-step-${[...composition.querySelectorAll('.guide-feature')].indexOf(card)+1}`);}
 else if(composition)composition.classList.add('guide-step-0');
});
if(routeDetailModal)routeDetailModal.addEventListener('click',e=>{if(e.target===routeDetailModal){$('fullRouteAudio')?.pause();closeContentModal(routeDetailModal)}});
const fullRouteAudio=$('fullRouteAudio'),fullRoutePlay=$('fullRoutePlay'),fullRouteSeek=$('fullRouteSeek');
if(fullRouteAudio&&fullRoutePlay&&fullRouteSeek){
 const syncFullRouteAudio=()=>{fullRoutePlay.querySelector('span').textContent=fullRouteAudio.paused?'▶':'Ⅱ';fullRoutePlay.setAttribute('aria-label',fullRouteAudio.paused?'Воспроизвести':'Пауза');$('fullRouteCurrent').textContent=formatTime(fullRouteAudio.currentTime);$('fullRouteDuration').textContent=formatTime(fullRouteAudio.duration);if(fullRouteAudio.duration){fullRouteSeek.value=String(fullRouteAudio.currentTime/fullRouteAudio.duration*100);fullRouteSeek.style.setProperty('--played',`${fullRouteSeek.value}%`)}};
 fullRoutePlay.addEventListener('click',()=>{if(fullRouteAudio.paused){audio.pause();fullRouteAudio.play().catch(()=>{});}else fullRouteAudio.pause();});
 ['loadedmetadata','timeupdate','play','pause','ended'].forEach(event=>fullRouteAudio.addEventListener(event,syncFullRouteAudio));
 fullRouteSeek.addEventListener('input',()=>{fullRouteSeek.style.setProperty('--played',`${fullRouteSeek.value}%`);if(fullRouteAudio.duration)fullRouteAudio.currentTime=Number(fullRouteSeek.value)/100*fullRouteAudio.duration});
}
if(pointStoryScroll){
 pointStoryScroll.addEventListener('click',e=>{

   const variantButton=e.target.closest('.gallery-compare [data-gallery-variant]');if(variantButton){infoGalleryVariant=variantButton.dataset.galleryVariant;localStorage.setItem('theatre-gallery-variant-v55',infoGalleryVariant);pointStoryScroll.querySelector('.story-image-slider').dataset.galleryVariant=infoGalleryVariant;pointStoryScroll.querySelectorAll('.gallery-compare button').forEach(b=>b.setAttribute('aria-pressed',String(b===variantButton)));observeStorySections(pointStoryScroll);return;}
   const openIndex=e.target.closest('[data-gallery-open-index]');if(openIndex){selectInfoGalleryItem(Number(openIndex.dataset.galleryOpenIndex));const full=document.getElementById('infoGalleryFullscreen');full.classList.remove('gallery-zoomed');full.hidden=false;pointStoryOverlay.classList.add('photo-open');requestAnimationFrame(()=>full.classList.add('open'));return;}
   const quoteVariant=e.target.closest('.quote-compare button[data-quote-variant]');if(quoteVariant){quoteVariantMode=quoteVariant.dataset.quoteVariant;localStorage.setItem('theatre-quote-variant',quoteVariantMode);const quote=pointStoryScroll.querySelector('.story-quote');quote.dataset.quoteVariant=quoteVariantMode;pointStoryScroll.querySelectorAll('.quote-compare button[data-quote-variant]').forEach(b=>b.setAttribute('aria-pressed',String(b===quoteVariant)));playQuoteTyping(quote,true);return;}
   if(e.target.closest('[data-quote-complete]')){completeQuoteTyping(pointStoryScroll.querySelector('.story-quote'));return;}
   const indexButton=e.target.closest('[data-info-gallery-index]');if(indexButton){selectInfoGalleryItem(indexButton.dataset.infoGalleryIndex);return;}
   const stepButton=e.target.closest('[data-info-gallery-step]');if(stepButton){selectInfoGalleryItem(infoGalleryState.activeIndex+Number(stepButton.dataset.infoGalleryStep));return;}
   if(e.target.closest('#infoGalleryOpen,[data-gallery-examine]')){const full=document.getElementById('infoGalleryFullscreen');if(full){pointStoryOverlay.classList.add('photo-open');full.hidden=false;requestAnimationFrame(()=>full.classList.add('open'));}return;}
   if(e.target.closest('#infoGalleryClose')||e.target.id==='infoGalleryFullscreen'||e.target.id==='infoGalleryFullscreenImage'){closeInfoGalleryFullscreen();}
 });
 pointStoryScroll.addEventListener('pointerdown',e=>{if(e.target.closest('.info-gallery-frame'))infoGalleryState.touchStartX=e.clientX;});
 pointStoryScroll.addEventListener('pointerup',e=>{if(infoGalleryState.touchStartX===null)return;const delta=e.clientX-infoGalleryState.touchStartX;infoGalleryState.touchStartX=null;if(Math.abs(delta)>42)selectInfoGalleryItem(infoGalleryState.activeIndex+(delta<0?1:-1));});
}
if(galleryViewfinder) galleryViewfinder.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();toggleGalleryFullscreen();});
if(galleryFullscreenToggle) galleryFullscreenToggle.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();toggleGalleryFullscreen();});
if(galleryFullscreen) galleryFullscreen.addEventListener('click',e=>{
 const rect=galleryFullscreen.getBoundingClientRect();
 if(e.target===galleryFullscreen||e.target===galleryFullscreenImage||e.clientY<=rect.top+96) closeGalleryFullscreen();
});
safeOn('galleryPrev','click',(e)=>{e.preventDefault();e.stopPropagation();selectGalleryItem(galleryState.activeIndex-1);});
safeOn('galleryNext','click',(e)=>{e.preventDefault();e.stopPropagation();selectGalleryItem(galleryState.activeIndex+1);});
document.querySelectorAll('.demo-contact-form').forEach(form=>form.addEventListener('submit',e=>{
 e.preventDefault();
 const status=form.querySelector('.contact-form-status');
 if(status) status.textContent='Спасибо! Интерфейс формы готов; отправку подключим к серверу на следующем этапе.';
}));
document.querySelectorAll('.contact-field select').forEach((select,index)=>{
 const holder=document.createElement('div');holder.className='contact-picker';
 const trigger=document.createElement('button');trigger.type='button';trigger.className='contact-picker-trigger';trigger.setAttribute('aria-haspopup','listbox');trigger.setAttribute('aria-expanded','false');
 const list=document.createElement('div');list.className='contact-picker-options';list.setAttribute('role','listbox');list.hidden=true;list.id=`contact-picker-${index}`;trigger.setAttribute('aria-controls',list.id);
 const sync=()=>{trigger.innerHTML=`<span>${select.selectedOptions[0]?.textContent||'Выберите вариант'}</span><b aria-hidden="true">⌄</b>`;trigger.classList.toggle('placeholder',!select.value)};
 [...select.options].filter(option=>!option.disabled).forEach(option=>{
   const item=document.createElement('button');item.type='button';item.className='contact-picker-option';item.textContent=option.textContent;item.setAttribute('role','option');
   item.addEventListener('click',()=>{select.value=option.value;select.dispatchEvent(new Event('change',{bubbles:true}));sync();list.hidden=true;trigger.setAttribute('aria-expanded','false');trigger.focus();});list.append(item);
 });
 trigger.addEventListener('click',()=>{document.querySelectorAll('.contact-picker-options').forEach(other=>{if(other!==list)other.hidden=true});const open=list.hidden;list.hidden=!open;trigger.setAttribute('aria-expanded',String(open));if(open)list.querySelector('button')?.focus();});
 list.addEventListener('keydown',e=>{const items=[...list.querySelectorAll('button')],at=items.indexOf(document.activeElement);if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();items[(at+(e.key==='ArrowDown'?1:-1)+items.length)%items.length]?.focus();}if(e.key==='Escape'){list.hidden=true;trigger.setAttribute('aria-expanded','false');trigger.focus();}});
 select.classList.add('contact-native-select');select.after(holder);holder.append(select,trigger,list);sync();
 select.addEventListener('invalid',e=>{e.preventDefault();trigger.focus();trigger.setAttribute('aria-invalid','true');});
 select.addEventListener('change',()=>trigger.removeAttribute('aria-invalid'));
});
document.addEventListener('click',e=>{if(e.target.closest('.contact-picker'))return;document.querySelectorAll('.contact-picker-options').forEach(list=>list.hidden=true);document.querySelectorAll('.contact-picker-trigger').forEach(button=>button.setAttribute('aria-expanded','false'));});
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'){
   const infoFull=document.querySelector('#infoGalleryFullscreen.open');
   if(infoFull){closeInfoGalleryFullscreen();return;}
   closePrologueMenu();closeDrawer();closePointOverlay(pointGalleryOverlay);closePointOverlay(pointStoryOverlay);closeContentModal(walkGuideModal);closeContentModal(routeDetailModal);
 }
 if(pointGalleryOverlay && !pointGalleryOverlay.hidden && pointGalleryOverlay.classList.contains('open')){
   if(e.key==='ArrowLeft') selectGalleryItem(galleryState.activeIndex-1);
   if(e.key==='ArrowRight') selectGalleryItem(galleryState.activeIndex+1);
 }
 if(pointStoryOverlay && !pointStoryOverlay.hidden && pointStoryOverlay.classList.contains('open') && !pointStoryOverlay.classList.contains('photo-open')){
   if(e.key==='ArrowLeft')selectInfoGalleryItem(infoGalleryState.activeIndex-1);
   if(e.key==='ArrowRight')selectInfoGalleryItem(infoGalleryState.activeIndex+1);
 }
});
document.addEventListener('pointerup',e=>{
 const dismiss=e.target.closest?.('#infoGalleryClose');
 const infoFull=document.querySelector('#infoGalleryFullscreen.open');
 const topStrip=infoFull&&e.clientY<=infoFull.getBoundingClientRect().top+Math.max(92,window.innerHeight*.14);
 if(!dismiss&&!topStrip)return;
 e.preventDefault();e.stopPropagation();closeInfoGalleryFullscreen();
},{capture:true});
$('drawerScrollArea').addEventListener('scroll',updateDrawerHint);
const prologueMenuScroll=$('prologueMenuScroll');
if(prologueMenuScroll) prologueMenuScroll.addEventListener('scroll',updatePrologueMenuHint);
window.addEventListener('resize',()=>{updateDrawerHint();updatePrologueMenuHint();});
document.querySelectorAll('.route-choice').forEach(el=>el.addEventListener('click',()=>{const next=Number(el.dataset.route);routeChoiceExpanded=!(routeChoiceExpanded&&selectedRoute===next);setSelectedRoute(next);el.scrollIntoView({block:'nearest',behavior:'smooth'});}));
document.querySelectorAll('.museum-event').forEach(event=>event.addEventListener('click',e=>e.preventDefault()));
audio.addEventListener('play',()=>audioPlay.classList.add('playing'));audio.addEventListener('pause',()=>audioPlay.classList.remove('playing'));audio.addEventListener('loadedmetadata',()=>audioDuration.textContent=formatTime(audio.duration));audio.addEventListener('timeupdate',()=>{audioCurrent.textContent=formatTime(audio.currentTime);if(audio.duration)audioSeek.value=String(audio.currentTime/audio.duration*100)});audioSeek.addEventListener('input',()=>{if(audio.duration)audio.currentTime=Number(audioSeek.value)/100*audio.duration});audioPlay.addEventListener('click',toggleAudio);
markViewed(selectedRoute,point().id); updateRouteUI(); renderDrawerList(); closeSheet();

window.addEventListener('pagehide',()=>{
  if(!ymap) return;
  try{localStorage.setItem(mapPilot?'gm_map_view_pilot_v1':'gm_map_view_v1',JSON.stringify({center:ymap.getCenter(),zoom:ymap.getZoom(),updatedAt:Date.now()}));}catch(error){}
});

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', async () => {
    const hadController = Boolean(navigator.serviceWorker.controller);
    let reloadingForUpdate = false;

    try {
      const registration = await navigator.serviceWorker.register('./sw.js', {
        updateViaCache: 'none'
      });

      if (hadController) {
        navigator.serviceWorker.addEventListener('controllerchange', () => {
          if (reloadingForUpdate) return;
          reloadingForUpdate = true;
          window.location.reload();
        });
      }

      let lastUpdateCheck = 0;
      const checkForUpdate = () => {
        const now = Date.now();
        if (now - lastUpdateCheck < 15 * 60 * 1000) return;
        lastUpdateCheck = now;
        registration.update().catch(() => {});
      };

      checkForUpdate();
      window.setInterval(checkForUpdate, 30 * 60 * 1000);
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') checkForUpdate();
      });
      window.addEventListener('focus', checkForUpdate);
    } catch (error) {
      // The app remains usable even when service workers are unavailable.
    }
  });
}

if(galleryThumbs) galleryThumbs.addEventListener('scroll', ()=>{ syncGalleryThumbVisibility(); updateGalleryScrollHint(); }, {passive:true});
if(pointStoryScroll) pointStoryScroll.addEventListener('scroll', updatePointStoryHint, {passive:true});
window.addEventListener('resize', ()=>window.requestAnimationFrame(()=>{fitGalleryLayout();fitPrologueLayout();fitRouteSelectLayout();updateGalleryScrollHint();}));
window.addEventListener('load', ()=>window.requestAnimationFrame(()=>{fitGalleryLayout();fitPrologueLayout();fitRouteSelectLayout();updateGalleryScrollHint();}));

function syncGalleryThumbVisibility(){
 if(!galleryThumbs) return {hidden:0,total:0};
 const wrapRect=galleryThumbs.getBoundingClientRect();
 const thumbs=[...galleryThumbs.querySelectorAll('.camera-gallery-thumb')];
 let hidden=0;
 thumbs.forEach((thumb)=>{
   const rect=thumb.getBoundingClientRect();
   const fullyVisible=rect.top>=wrapRect.top-1 && rect.bottom<=wrapRect.bottom+1;
   thumb.classList.toggle('is-outside', !fullyVisible);
   thumb.setAttribute('aria-hidden', fullyVisible ? 'false' : 'true');
   if(!fullyVisible) hidden++;
 });
 return {hidden,total:thumbs.length};
}

function fitGalleryLayout(){
 const scene=document.querySelector('.camera-gallery-scene');
 const artboard=document.querySelector('.camera-gallery-artboard');
 const desc=document.querySelector('.camera-gallery-description');
 const descNum=document.querySelector('.camera-gallery-number');
 const descTitle=document.getElementById('galleryActiveTitle');
 const descText=document.getElementById('galleryActiveText');
 const descDivider=document.querySelector('.camera-gallery-divider');
 const prevBtn=document.querySelector('.camera-gallery-prev');
 const nextBtn=document.querySelector('.camera-gallery-next');
 const viewfinder=document.querySelector('.camera-gallery-viewfinder');
 const scrollHint=document.querySelector('.camera-gallery-scroll-hint');
 const bg=artboard?.querySelector('.camera-gallery-background');
 if(!scene || !galleryThumbs || !artboard || pointGalleryOverlay?.hidden) return;
 const rect=scene.getBoundingClientRect();
 if(rect.width<40 || rect.height<40) return;
 const w=rect.width, h=rect.height;
 const shortScreen=h<700;
 const tallScreen=h>=900;
 const narrow=w<345;
 const sidePad=narrow?8:10;
 const topAir=shortScreen?7:(tallScreen?11:9);
 const bottomAir=shortScreen?3:(tallScreen?7:5);
 const rowGap=shortScreen?4:(tallScreen?6:5);
 const visibleCount=7;

 const assetW=(bg && bg.naturalWidth) || 1086;
 const assetH=(bg && bg.naturalHeight) || 947;
 const assetRatio=assetW/assetH;
 const camBottom=shortScreen?2:6;
 const camW=Math.min(w*(narrow?1.03:1.06), narrow?342:(tallScreen?404:392));
 const camH=Math.round(camW/assetRatio);
 const camLeft=(w-camW)/2;
 const cameraTop=h-camBottom-camH;
 artboard.style.setProperty('width',`${camW}px`,'important');
 artboard.style.setProperty('height',`${camH}px`,'important');
 artboard.style.setProperty('left','50%','important');
 artboard.style.setProperty('bottom',`${camBottom}px`,'important');
 artboard.style.setProperty('transform','translateX(-50%)','important');
 artboard.style.setProperty('aspect-ratio',`${assetW} / ${assetH}`,'important');
 scene.style.setProperty('--cam-w',`${camW}px`);
 scene.style.setProperty('--cam-h',`${camH}px`);
 scene.style.setProperty('--cam-bottom',`${camBottom}px`);

 const thumbs=[...galleryThumbs.querySelectorAll('.camera-gallery-thumb')];
 const listTop=Math.round(topAir);
 const listBottom=Math.max(listTop+140, Math.round(cameraTop-bottomAir));
 const listHeight=Math.max(140, listBottom-listTop);
 let rowHeight=Math.floor((listHeight-rowGap*(visibleCount-1))/visibleCount);
 rowHeight=Math.max(shortScreen?27:31, Math.min(tallScreen?58:50,rowHeight));
 const exactHeight=(rowHeight*visibleCount)+(rowGap*(visibleCount-1));
 const railTop=Math.max(listTop,listBottom-exactHeight);
 const railHeight=Math.min(listHeight,exactHeight);
 const listLeft=Math.round(w*(narrow?0.405:0.415));
 const descWidth=Math.round(w*(narrow?0.305:0.31));

 galleryThumbs.style.setProperty('position','absolute','important');
 galleryThumbs.style.setProperty('left',`${listLeft}px`,'important');
 galleryThumbs.style.setProperty('right',`${sidePad}px`,'important');
 galleryThumbs.style.setProperty('top',`${railTop}px`,'important');
 galleryThumbs.style.setProperty('height',`${railHeight}px`,'important');
 galleryThumbs.style.setProperty('bottom','auto','important');
 galleryThumbs.style.setProperty('overflow-y','auto','important');
 galleryThumbs.style.setProperty('overflow-x','hidden','important');
 galleryThumbs.style.setProperty('padding','0','important');
 galleryThumbs.style.setProperty('gap',`${rowGap}px`,'important');
 galleryThumbs.style.setProperty('-webkit-mask-image','none','important');
 galleryThumbs.style.setProperty('mask-image','none','important');
 galleryThumbs.style.setProperty('clip-path','none','important');
 galleryThumbs.style.setProperty('scroll-padding-top','0px','important');
 galleryThumbs.style.setProperty('scroll-padding-bottom','0px','important');
 galleryThumbs.style.setProperty('scroll-snap-type','y proximity','important');

 thumbs.forEach((thumb,index)=>{
   const portrait=index%2===1;
   const img=thumb.querySelector('.camera-gallery-thumb-image');
   const strong=thumb.querySelector('.camera-gallery-thumb-copy strong');
   const imageW=Math.round(rowHeight*(portrait?0.76:1.08));
   const imageH=Math.round(rowHeight*(portrait?1.08:0.78));
   thumb.style.setProperty('position','relative','important');
   thumb.style.setProperty('grid-template-columns',`${Math.max(28,imageW+5)}px minmax(0,1fr)`,'important');
   thumb.style.setProperty('gap',narrow?'5px':'6px','important');
   thumb.style.setProperty('height',`${rowHeight}px`,'important');
   thumb.style.setProperty('min-height',`${rowHeight}px`,'important');
   thumb.style.setProperty('align-items','center','important');
   thumb.style.setProperty('scroll-snap-align','start','important');
   if(img){
     img.style.setProperty('width',`${imageW}px`,'important');
     img.style.setProperty('height',`${imageH}px`,'important');
     img.style.setProperty('margin-left',portrait?'3px':'0','important');
   }
   if(strong){
     strong.style.setProperty('font-size',`${Math.max(7.2,Math.min(10,rowHeight*0.235))}px`,'important');
     strong.style.setProperty('line-height','1.08','important');
   }
 });

 const descTop=railTop + (shortScreen?12:14);
 const descHeight=Math.max(104, railHeight - (shortScreen?34:36));
 if(desc){
   desc.style.setProperty('position','absolute','important');
   desc.style.setProperty('left',`${sidePad}px`,'important');
   desc.style.setProperty('top',`${descTop}px`,'important');
   desc.style.setProperty('width',`${descWidth}px`,'important');
   desc.style.setProperty('height',`${descHeight}px`,'important');
   desc.style.setProperty('min-height','0','important');
   desc.style.setProperty('padding',narrow?'9px 8px':'12px 10px 10px','important');
   desc.style.setProperty('box-sizing','border-box','important');
   desc.style.setProperty('overflow','hidden','important');
 }
 if(descNum){descNum.style.setProperty('font-size',narrow?'9px':'10px','important');descNum.style.setProperty('margin-bottom','8px','important');}
 if(descTitle){descTitle.style.setProperty('font-size',narrow?'15px':'18px','important');descTitle.style.setProperty('line-height','1.02','important');descTitle.style.setProperty('margin','0','important');}
 if(descText){descText.style.setProperty('font-size',narrow?'8.2px':'10px','important');descText.style.setProperty('line-height','1.29','important');descText.style.setProperty('margin','0','important');}
 if(descDivider) descDivider.style.setProperty('margin',narrow?'7px 0':'9px 0','important');

 if(viewfinder){
   const vfSize=Math.round(camW*0.372);
   viewfinder.style.setProperty('width',`${vfSize}px`,'important');
   viewfinder.style.setProperty('height',`${vfSize}px`,'important');
   viewfinder.style.setProperty('left','50%','important');
   // The viewfinder lives inside the camera artboard, so its coordinates
   // must be local to the artboard rather than relative to the whole scene.
   viewfinder.style.setProperty('top',`${Math.round(camH*0.642)}px`,'important');
   viewfinder.style.setProperty('transform','translate(-50%,-50%)','important');
   viewfinder.style.setProperty('z-index','20','important');
 }

 const navWidth=narrow?58:68;
 const navHeight=narrow?25:28;
 // Navigation buttons are also children of the camera artboard.
 const navTop=Math.round(camH*0.805-navHeight/2);
 const prevLeft=Math.round(camW*0.035);
 const nextLeft=Math.round(camW-navWidth-camW*0.035);
 [prevBtn,nextBtn].forEach(btn=>{
   if(!btn) return;
   btn.style.setProperty('width',`${navWidth}px`,'important');
   btn.style.setProperty('height',`${navHeight}px`,'important');
   btn.style.setProperty('top',`${navTop}px`,'important');
   btn.style.setProperty('bottom','auto','important');
   btn.style.setProperty('right','auto','important');
   btn.style.setProperty('position','absolute','important');
 });
 if(prevBtn) prevBtn.style.setProperty('left',`${prevLeft}px`,'important');
 if(nextBtn) nextBtn.style.setProperty('left',`${nextLeft}px`,'important');
 if(scrollHint){
   scrollHint.style.setProperty('right','5px','important');
   scrollHint.style.setProperty('top',`${railTop+8}px`,'important');
 }
 updateGalleryView();
 syncGalleryThumbVisibility();
 updateGalleryScrollHint();
}

function fitPrologueLayout(){
 const screen=document.querySelector('.prologue-screen:not([hidden])');
 if(!screen) return;
 const main=screen.querySelector('.prologue-main');
 const intro=screen.querySelector('.prologue-intro-card');
 const rules=screen.querySelector('.prologue-rules-card');
 const hero=screen.querySelector('.prologue-hero');
 if(!main||!intro||!rules) return;
 const h=screen.getBoundingClientRect().height||window.innerHeight;
 const w=screen.getBoundingClientRect().width||window.innerWidth;
 const shortScreen=h<710;
 const tall=h>=810;
 const veryTall=h>=900;
 const minIntro=shortScreen?0.72:0.82;
 const minRules=shortScreen?0.72:0.82;
 const maxIntro=veryTall?1.52:(tall?1.42:1.24);
 const maxRules=veryTall?1.58:(tall?1.48:1.28);
 let introScale=shortScreen?0.90:(tall?1.14:1.02);
 let rulesScale=shortScreen?0.90:(tall?1.16:1.04);
 let gap=shortScreen?10:(tall?16:13);
 let topGap=shortScreen?4:(tall?12:8);
 const targetFree=shortScreen?12:(tall?54:28);
 main.style.display='flex';
 main.style.flexDirection='column';
 main.style.justifyContent='flex-start';
 main.style.alignItems='stretch';
 main.style.overflow='hidden';
 intro.style.flex='0 0 auto';
 rules.style.flex='0 0 auto';
 intro.style.minHeight='0';
 rules.style.minHeight='0';
 intro.style.height='auto';
 rules.style.height='auto';
 function apply(){
   main.style.setProperty('--prologue-intro-scale',String(introScale));
   main.style.setProperty('--prologue-rules-scale',String(rulesScale));
   main.style.setProperty('--prologue-gap',`${Math.round(gap)}px`);
   main.style.setProperty('--prologue-top-gap',`${Math.round(topGap)}px`);
   main.style.setProperty('--prologue-intro-width',w<350?'68%':(tall?'72%':'70%'));
   if(hero){
     hero.style.height=shortScreen?'43%':(tall?'57%':'51%');
     hero.style.right=w<350?'-54px':'-44px';
   }
 }
 function metrics(){
   const contentBottom=rules.offsetTop+rules.offsetHeight;
   return {free:main.clientHeight-contentBottom,overflow:main.scrollHeight-main.clientHeight};
 }
 apply();
 let guard=0;
 while((metrics().overflow>1 || metrics().free<10) && guard<60){
   introScale=Math.max(minIntro,introScale-0.025);
   rulesScale=Math.max(minRules,rulesScale-0.028);
   gap=Math.max(8,gap-0.5);
   topGap=Math.max(2,topGap-0.3);
   apply();
   guard++;
 }
 guard=0;
 while(metrics().free>targetFree && guard<60){
   const canGrowIntro=introScale<maxIntro;
   const canGrowRules=rulesScale<maxRules;
   if(!canGrowIntro && !canGrowRules){
     if(gap<28) gap+=1.5;
     else if(topGap<22) topGap+=1;
     else break;
   }else{
     if(canGrowIntro) introScale=Math.min(maxIntro,introScale+0.02);
     if(canGrowRules) rulesScale=Math.min(maxRules,rulesScale+0.023);
   }
   apply();
   const m=metrics();
   if(m.overflow>1 || m.free<10){
     introScale=Math.max(minIntro,introScale-0.02);
     rulesScale=Math.max(minRules,rulesScale-0.023);
     apply();
     break;
   }
   guard++;
 }
}

function fitRouteSelectLayout(){
 const screen=document.querySelector('.route-select-screen:not([hidden])');
 if(!screen) return;
 const h=screen.getBoundingClientRect().height||window.innerHeight;
 const w=screen.getBoundingClientRect().width||window.innerWidth;
 const compact=h<720||w<350;
 const tall=h>=820;
 const scale=compact?0.90:(tall?1.08:1.0);
 screen.style.setProperty('--route-scale',String(scale));
 screen.style.setProperty('--route-card-h',`${Math.round((compact?78:(tall?96:88))*scale)}px`);
 screen.style.setProperty('--route-detail-h',`${Math.round((compact?145:(tall?195:170))*scale)}px`);
}

// v29 minor story header cleanup

// Fit the actual card, including desktop review frame and mobile browser chrome.
// ResizeObserver reacts to browser bars, rotation, resizing and modal opening.
// Accordion content flows naturally; no card-height measurement is needed.
function fitGuideCard(){}

// Refresh map dimensions when a tablet rotates or its viewport changes.
window.addEventListener("resize",()=>{if(!yandexScreen.hidden)resizeMapSoon();});

// Match the logo to the curtain edge after object-fit:cover and bottom cropping.
function fitCurtainLogo(){
 const screen=$('introScreen'),bg=screen?.querySelector('.intro-bg'),header=screen?.querySelector('.intro-topbar');
 if(!header||screen.hidden||!bg.naturalWidth)return;
 const w=screen.clientWidth,h=screen.clientHeight,scale=Math.max(w/bg.naturalWidth,h/bg.naturalHeight);
 const cropX=Math.max(0,bg.naturalWidth*scale-w)*.67,cropY=Math.max(0,bg.naturalHeight*scale-h);
 const sourceY=(cropY+header.offsetTop)/scale;
 // Conservative curtain boundary in the approved 941x1672 illustration.
 const edge=[[0,582],[20,590],[40,597],[60,609],[80,615],[100,640],[120,683],[160,733],[220,799],[300,813],[500,860],[900,910],[1672,940]];
 let sourceX=edge.at(-1)[1];
 for(let i=1;i<edge.length;i++)if(sourceY<=edge[i][0]){const a=edge[i-1],b=edge[i];sourceX=a[1]+(b[1]-a[1])*(sourceY-a[0])/(b[0]-a[0]);break;}
 const skyRight=sourceX*scale-cropX-10,available=Math.min(w-14-44-20,skyRight)-14;
 header.style.setProperty('--brand-h',Math.floor(Math.max(14,Math.min(34,(available-10)/9.502)))+'px');
}
window.addEventListener('resize',fitCurtainLogo,{passive:true});
window.addEventListener('load',fitCurtainLogo);
new ResizeObserver(fitCurtainLogo).observe(document.getElementById('app'));
fitCurtainLogo();

// Reveal once, without changing scroll height; each scroll surface has its own observer.
const storyObservers=new WeakMap();
const archiveStartObservers=new WeakMap(),archiveFocusJobs=new WeakMap();
function setArchiveVisibility(stage,visible){
 const slider=stage.closest('.story-image-slider');slider.classList.toggle('gallery-motion-visible',visible);
 let job=archiveFocusJobs.get(stage);
 if(!job){job={frame:0,elapsed:0,last:0,index:-1,paint:0};archiveFocusJobs.set(stage,job)}
 if(job.frame){cancelAnimationFrame(job.frame);job.frame=0}job.last=0;
 if(!visible)return;
 const grid=stage.querySelector('.gallery-v3-grid'),tiles=[...stage.querySelectorAll('.gallery-v3-item')];
 const spans=[[1,5,0,3],[5,7,1,3],[0,3,3,6],[3,6,3,6],[6,8,3,5],[1,3,6,8]];
 grid.style.removeProperty('grid-template-columns');grid.style.removeProperty('grid-template-rows');
 // Shared coordinates keep tiles in the mosaic: no overlap, raised card or clone.
 const measure=()=>{job.width=grid.clientWidth};measure();
 if(!job.resize){job.resize=new ResizeObserver(measure);job.resize.observe(grid)}
 const expandAxis=(value,start,end,amount)=>{
  const length=end-start;
  // Neighbouring tracks always retain at least 70% of their normal size.
  const growth=Math.min(.7,.3*(8-length)/length)*amount;
  const outsideScale=1-growth*length/(8-length);
  if(value<=start)return value*outsideScale;
  if(value>=end)return 8-(8-value)*outsideScale;
  return start*outsideScale+(value-start)*(1+growth);
 };

 const tick=now=>{
  if(!stage.isConnected||!slider.classList.contains('gallery-motion-visible')){job.frame=0;return;}
  const paused=document.hidden||pointStoryOverlay.classList.contains('photo-open');
  if(job.last&&!paused)job.elapsed+=Math.min(80,now-job.last);job.last=now;
  {job.paint=now;
   const duration=11000,index=Math.floor(job.elapsed/duration)%tiles.length,phase=(job.elapsed%duration)/duration;
   let amount=phase<.32?phase/.32:phase<.62?1:phase<.96?1-(phase-.62)/.34:0;
   amount=Math.max(0,Math.min(1,amount));const eased=amount*amount*(3-2*amount);
   const width=job.width,unit=width/8,[left,right,top,bottom]=spans[index];
   tiles.forEach((tile,i)=>{
    const [x1,x2,y1,y2]=spans[i];
    const x=expandAxis(x1,left,right,eased)*unit;
    const y=expandAxis(y1,top,bottom,eased)*unit;
    const w=(expandAxis(x2,left,right,eased)-expandAxis(x1,left,right,eased))*unit-4;
    const h=(expandAxis(y2,top,bottom,eased)-expandAxis(y1,top,bottom,eased))*unit-4;
    tile.style.left=x+'px';tile.style.top=y+'px';tile.style.width=w+'px';tile.style.height=h+'px';
    tile.style.setProperty('--tile-cover',Math.hypot(w,h)+4+'px');
   });
   if(index!==job.index){job.index=index;tiles.forEach((tile,i)=>tile.classList.toggle('gallery-v3-active',i===index));}
  }
  job.frame=requestAnimationFrame(tick);
 };job.frame=requestAnimationFrame(tick);
}
function observeArchiveStart(surface){
 archiveStartObservers.get(surface)?.disconnect();if(!('IntersectionObserver' in window))return;
 const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{const slider=entry.target.closest('.story-image-slider');if(entry.isIntersecting){slider.classList.add('gallery-motion-started')}setArchiveVisibility(entry.target,entry.isIntersecting)}),{root:surface,threshold:.15});
 surface.querySelectorAll('.story-image-slider[data-gallery-variant="v3"] .gallery-v3-stage').forEach(stage=>observer.observe(stage));
 surface.querySelectorAll('.story-image-slider:not([data-gallery-variant="v3"]) .gallery-v3-stage').forEach(stage=>setArchiveVisibility(stage,false));
 archiveStartObservers.set(surface,observer);
}
function observeStorySections(surface){
 if(!surface)return;observeArchiveStart(surface);surface.querySelectorAll('.info-story-article .story-quote').forEach(prepareQuoteTyping);if(!('IntersectionObserver' in window)){surface.querySelectorAll('.story-quote').forEach(completeQuoteTyping);return;}
 storyObservers.get(surface)?.disconnect();
 const readingRoot=surface.classList.contains('content-modal')?surface.querySelector('.content-modal-scroll'):surface;
 if(readingRoot && !readingRoot.dataset.readingReady){
  readingRoot.dataset.readingReady='true';readingRoot.classList.add('reading-surface');
  
  let pending=false;const update=()=>{pending=false;const length=readingRoot.scrollHeight-readingRoot.clientHeight;readingRoot.style.setProperty('--reading-progress',length>0?Math.min(1,readingRoot.scrollTop/length):1)};
  readingRoot.addEventListener('scroll',()=>{if(!pending){pending=true;requestAnimationFrame(update)}},{passive:true});update();
 }
 surface.querySelectorAll('.info-story-article .story-quote').forEach(prepareQuoteTyping);
 surface.querySelectorAll('.info-story-article .story-fact').forEach(fact=>{if(!fact.querySelector('.fact-reveal-cover')){const cover=document.createElement('span');cover.className='fact-reveal-cover';cover.setAttribute('aria-hidden','true');fact.append(cover)}});
 // Keep normal reading static. Animate only the two editorial accents in a point story.
 surface.querySelectorAll('.story-reveal').forEach(el=>{el.classList.remove('story-reveal');el.classList.add('story-visible')});
 const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{
  if(entry.isIntersecting){entry.target.classList.add('accent-visible');if(entry.target.matches('.story-quote')&&!quoteTypingJobs.has(entry.target))playQuoteTyping(entry.target);observer.unobserve(entry.target);}
 }),{root:readingRoot,rootMargin:`0px 0px -${Math.round((readingRoot?.clientHeight||innerHeight)*.42)}px 0px`,threshold:0});
 surface.querySelectorAll('.info-story-article .story-quote,.info-story-article .story-fact,.story-image-slider[data-gallery-variant="v3"]').forEach(el=>{
  if(el.classList.contains('accent-visible'))return;
  el.classList.add('accent-ready');observer.observe(el);
 });
 storyObservers.set(surface,observer);
}

// Refit after font loading changes glyph metrics inside a previously hidden card.
if(document.fonts){document.fonts.ready.then(fitGuideCard);document.fonts.addEventListener('loadingdone',()=>requestAnimationFrame(fitGuideCard));}

// SVG arrows have a geometric centre independent of font metrics.
function normalizeArrowButtons(surface=document){
 surface.querySelectorAll('button').forEach(button=>{
  const direction=button.textContent.trim();
  if(direction!=='←'&&direction!=='→')return;
  button.classList.add('arrow-only');
  if(!button.hasAttribute('aria-label'))button.setAttribute('aria-label',direction==='←'?'Назад':'Далее');
  button.innerHTML=`<svg class="arrow-glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${direction==='←'?'M19 12H5m6-6-6 6 6 6':'M5 12h14m-6-6 6 6-6 6'}"/></svg>`;
 });
}
normalizeArrowButtons();

// v68 — Caviar is now the single approved heading face, including saved sessions.
document.body.classList.remove('type-original');document.body.dataset.heading='caviar';
localStorage.setItem('theatre-heading-v45','caviar');syncTextAlignment();
const projectRevealObserver=new MutationObserver(()=>{
 document.querySelectorAll('.project-story,.drawer-project-essay').forEach(article=>{
  if(article.getBoundingClientRect().height && article.getClientRects().length){
   const scroll=article.closest('.drawer-scroll,.content-modal-scroll,.prologue-menu-scroll')||article.parentElement;
   if(!article.dataset.revealReady){article.dataset.revealReady='true';observeStorySections(scroll)}
  }
 });
});
projectRevealObserver.observe(document.body,{subtree:true,attributes:true,attributeFilter:['hidden','class']});

// Route information is also reachable from the contextual route badge.
safeOn('contextRouteLink','click',()=>openDrawer('points'));
function takePhotoEffect(frame){
 if(!frame)return;
 frame.classList.remove('photo-exposure');void frame.offsetWidth;frame.classList.add('photo-exposure');
 setTimeout(()=>frame.classList.remove('photo-exposure'),650);
}

// Fit the standing hero below actual text bounds after either font has loaded.
function fitIntroComposition(){
 const screen=$('introScreen'),hero=screen?.querySelector('.hero'),copy=screen?.querySelector('.intro-copy');
 if(!hero||!copy||screen.hidden)return;
 const bg=screen.querySelector('.intro-bg'),header=screen.querySelector('.intro-topbar');
 if(!bg.naturalWidth||!bg.naturalHeight)return;
 const scale=Math.max(screen.clientWidth/bg.naturalWidth,screen.clientHeight/bg.naturalHeight)||1;
 const cropY=Math.max(0,bg.naturalHeight*scale-screen.clientHeight);
 const gateTop=720*scale-cropY;
 const heading=copy.querySelector('h1'),width=copy.clientWidth;
 if(heading){
  const preferred=screen.clientHeight<650?42:screen.clientWidth<=347?45:53;
  heading.style.setProperty('font-size',preferred+'px','important');
  const largest=Math.max(...[...heading.children].map(line=>line.scrollWidth));
  if(largest>width)heading.style.setProperty('font-size',Math.max(28,Math.floor(preferred*width/largest))+'px','important');
 }
 const normalTop=screen.clientWidth>=443?Math.min(132,screen.clientHeight*.14):Math.min(155,screen.clientHeight*.17);
 const minTop=header.offsetTop+header.offsetHeight+14;
 const room=gateTop-20-minTop;
 // Width alone is insufficient: a 467px frame may have much less sky vertically.
 if(heading&&room>=68&&copy.offsetHeight>room){
  const current=parseFloat(getComputedStyle(heading).fontSize);
  heading.style.setProperty('font-size',Math.max(20,Math.floor(current*room/copy.offsetHeight))+'px','important');
 }
 copy.style.setProperty('top',Math.max(minTop,Math.min(normalTop,gateTop-copy.offsetHeight-20))+'px','important');
 // Keep the complete man-and-cat cutout inside its own column.
 hero.style.removeProperty('height');
 const top=copy.getBoundingClientRect().bottom-screen.getBoundingClientRect().top;
 hero.style.setProperty('max-height',Math.max(60,Math.min(screen.clientHeight*.48,screen.clientHeight-20-top-14))+'px','important');


}
window.addEventListener('resize',()=>requestAnimationFrame(fitIntroComposition));
new ResizeObserver(()=>requestAnimationFrame(fitIntroComposition)).observe($('introScreen').querySelector('.intro-copy'));
new MutationObserver(()=>requestAnimationFrame(fitIntroComposition)).observe(document.body,{attributes:true,attributeFilter:['class']});
document.fonts?.addEventListener('loadingdone',fitIntroComposition);document.fonts?.ready.then(fitIntroComposition);requestAnimationFrame(fitIntroComposition);

// Estimate the reading position from a viewport anchor; do not track the user's gaze.
function updateReadingPosition(){
 if(!pointStoryScroll||!pointStoryOverlay.classList.contains('open'))return;
 const distance=pointStoryScroll.scrollHeight-pointStoryScroll.clientHeight;
 const fraction=distance>0?Math.min(1,Math.max(0,pointStoryScroll.scrollTop/distance)):1;
 const meter=document.querySelector('.story-reading-meter');
 if(meter){meter.setAttribute('aria-valuenow',String(Math.round(fraction*100)));meter.firstElementChild.style.transform='scaleX('+fraction+')'}
 const root=pointStoryScroll.getBoundingClientRect(),anchor=root.top+root.height*.42;
 const heading=pointStoryScroll.querySelector('.story-rule-first>span');
 const paragraphs=[...pointStoryScroll.querySelectorAll('.story-columns p')];
 const target=paragraphs.find(p=>/^В 1917 году/.test(p.textContent.replace(/\s+/g,' ').trim()))||paragraphs[paragraphs.length-1];
 paragraphs.forEach(p=>p.toggleAttribute('data-history-finale',p===target));
 const targetRect=target?.getBoundingClientRect();
 const headingRect=heading?.getBoundingClientRect();
 const targetActive=!!targetRect&&targetRect.top<root.bottom-24&&targetRect.bottom>root.top+12;
 paragraphs.forEach(paragraph=>paragraph.classList.toggle('reading-current',paragraph===target&&targetActive));
 heading?.classList.toggle('reading-heading-current',!targetActive&&!!headingRect&&headingRect.bottom>root.top&&headingRect.top<root.bottom);

}
let readingFramePending=false;
pointStoryScroll?.addEventListener('scroll',()=>{if(!readingFramePending){readingFramePending=true;requestAnimationFrame(()=>{readingFramePending=false;updateReadingPosition()})}},{passive:true});
new MutationObserver(()=>requestAnimationFrame(updateReadingPosition)).observe(pointStoryOverlay,{attributes:true,attributeFilter:['class','hidden']});
window.addEventListener('resize',()=>requestAnimationFrame(updateReadingPosition));

const blueRouteCast=[{"id": "diaghilev", "name": "Сергей Павлович Дягилев", "short": "Сергей Дягилев", "meta": "1872–1929 · 29 лет", "text": "Бывший чиновник по особым поручениям Дирекции Императорских театров, лидер объединения «Мир искусства», будущий создатель легендарных «Русских сезонов».", "extra": "Уволен из Дирекции из-за конфликта в процессе работы над балетом «Сильвия»."}, {"id": "benois", "name": "Александр Николаевич Бенуа", "short": "Александр Бенуа", "meta": "1870–1960 · 31 год", "text": "Художник, искусствовед, участник объединения «Мир искусства», идейный вдохновитель постановки и соавтор декораций балета «Сильвия», ближайший друг Сергея Дягилева.", "extra": ""}, {"id": "chaliapin", "name": "Фёдор Иванович Шаляпин", "short": "Фёдор Шаляпин", "meta": "1873–1938 · 28 лет", "text": "Оперный певец, солист Императорских театров, уже прогремевший на всю Россию после триумфального дебюта в «Борисе Годунове» и «Псковитянке», друг Дягилева и Бенуа, будущая звезда первых «Русских сезонов».", "extra": ""}, {"id": "stasov", "name": "Владимир Васильевич Стасов", "short": "Владимир Стасов", "meta": "1824–1906 · 77 лет", "text": "Художественный и музыкальный критик, историк искусства. Заведует Художественным отделением Публичной библиотеки. Идеолог «Могучей кучки» и защитник передвижников, непримиримый противник «Мира искусства» и академизма.", "extra": ""}, {"id": "volkonsky", "name": "Князь Сергей Михайлович Волконский", "short": "Князь Сергей Волконский", "meta": "1860–1937 · 41 год", "text": "Директор Императорских театров в 1899–1901 годах. За двухлетнее правление Дирекцией успел привлечь к работе Дягилева и «мирискусников» и со скандалом с ними расстаться. Подал в отставку из-за конфликта с балериной Кшесинской.", "extra": ""}, {"id": "kshesinskaya", "name": "Матильда Феликсовна Кшесинская", "short": "Матильда Кшесинская", "meta": "1872–1971 · 29 лет", "text": "Прима-балерина Мариинского театра. Бывшая фаворитка цесаревича Николая, ныне — фаворитка великого князя Сергея Михайловича. Пользуясь покровительством Романовых, имела монополию на лучшие роли.", "extra": ""}, {"id": "telyakovsky", "name": "Владимир Аркадьевич Теляковский", "short": "Владимир Теляковский", "meta": "1860–1924 · 41 год", "text": "Полковник Конной гвардии, ставший в 1898 году управляющим Московской конторой Императорских театров. В 1901, сменив князя Волконского, стал последним директором Императорских театров.", "extra": ""}];

function renderRouteCast(){
 const list=$('routeCastList');if(!list)return;
 if(route().id!==2){list.innerHTML='<p class="cast-pending">Состав действующих лиц готовится.</p>';return;}
 list.innerHTML=blueRouteCast.map((person,index)=>`<details class="cast-person"><summary><span class="cast-avatar"><img src="./assets/cast-avatar-${person.id}.png" alt=""></span><span class="cast-name">${person.name}</span><span class="cast-chevron" aria-hidden="true">›</span></summary><div class="cast-person-body"><h4>${person.short}</h4><p class="cast-person-meta">${person.meta}</p><p>${person.text}</p>${person.extra?`<p>${person.extra}</p>`:''}<figure class="cast-archive-photo"><button type="button" data-cast-photo="${index}" aria-label="Открыть фотографию: ${person.short}"><img src="./assets/cast-photo-${person.id}.jpg" alt="${person.short}" loading="lazy"><span>Рассмотреть <svg class="magnify-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="6.5"/><path d="m15 15 6 6"/></svg></span></button><figcaption>${person.short}</figcaption></figure></div></details>`).join('');
}
const castPhotoDialog=$('castPhotoDialog');let castPhotoTrigger=null;
routeDetailModal.addEventListener('click',event=>{
 const button=event.target.closest('[data-cast-photo]');if(!button)return;
 const person=blueRouteCast[Number(button.dataset.castPhoto)];castPhotoTrigger=button;
 const image=castPhotoDialog.querySelector('img');image.src=`./assets/cast-photo-${person.id}.jpg`;image.alt=person.short;
 castPhotoDialog.querySelector('p').textContent=person.short;castPhotoDialog.showModal();
});
castPhotoDialog.querySelector('button').addEventListener('click',()=>castPhotoDialog.close());
castPhotoDialog.addEventListener('click',event=>{if(event.target===castPhotoDialog)castPhotoDialog.close()});
castPhotoDialog.addEventListener('close',()=>castPhotoTrigger?.focus());
document.querySelectorAll('[data-project-instruction]').forEach(button=>button.addEventListener('click',event=>{event.preventDefault();closePrologueMenu();closeDrawer();guideStep=0;renderGuideStep();openContentModal(walkGuideModal)}));
// Escape closes the foreground photo only; keep the underlying route page open.
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&castPhotoDialog.open)event.stopImmediatePropagation()},true);

function syncTextAlignment(){
 const justify=document.body.dataset.heading==='ricordi'&&localStorage.getItem('theatre-ricordi-align')==='justify';
 document.body.dataset.textAlignment=justify?'justify':'left';
 const control=document.getElementById('alignmentPreviewControl');if(control)control.hidden=document.body.dataset.heading!=='ricordi';
 const select=document.getElementById('alignmentPreviewToggle');if(select)select.value=justify?'justify':'left';
 document.querySelectorAll('p,figcaption,.gallery-caption-text').forEach(el=>{
  el.style.setProperty('text-align',justify?'justify':'left','important');el.style.setProperty('text-align-last','left','important');el.style.setProperty('hyphens','none','important');
 });
 polishProse();
}
function polishProse(){
 document.querySelectorAll('p,figcaption,h1,h2,h3,h4,.cast-name,.walk-step-title').forEach(el=>{
  const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);let node;
  while(node=walker.nextNode()){
   if(node.parentElement.closest('script,style,select'))continue;
   const old=node.nodeValue;
   const next=old.replace(/([\S])[ \t]+([—–])(?=[ \t])/g,'$1\u00a0$2').replace(/(^|[ \t])([А-Яа-яЁё])[ \t]+(?=[А-Яа-яЁё])/g,'$1$2\u00a0').replace(/([А-ЯЁ]\.)[ \t]+(?=[А-ЯЁ])/g,'$1\u00a0');
   if(next!==old)node.nodeValue=next;
  }
 });
}
new MutationObserver(syncTextAlignment).observe(document.body,{childList:true,subtree:true});
syncTextAlignment();
document.getElementById('alignmentPreviewToggle')?.addEventListener('change',event=>{
 localStorage.setItem('theatre-ricordi-align',event.target.value);syncTextAlignment();scheduleProjectFit();
});
// Reserve only the bottom of the paragraph for the figure; keep its feet grounded.
let projectFitScheduled=false;
function fitProjectFloats(){
 projectFitScheduled=false;
 document.querySelectorAll('.project-story-v44 .project-story-scene:not(.project-cat-scene)').forEach(scene=>{
  if(!scene.getClientRects().length)return;
  const wrap=scene.querySelector('.project-figure-wrap'),text=scene.querySelector('p');if(!wrap||!text)return;
  wrap.style.setProperty('--project-float-height','0px');
  let height=Math.max(188,text.getBoundingClientRect().height),reservedHeight=height;
  for(let n=0;n<8;n++){
   wrap.style.setProperty('--project-float-height',height+'px');
   const next=Math.max(188,text.getBoundingClientRect().height);
   reservedHeight=Math.max(reservedHeight,next);if(Math.abs(next-height)<1)break;height=next;
  }
  wrap.style.setProperty('--project-float-height',reservedHeight+'px');
 });
}
function scheduleProjectFit(){requestAnimationFrame(fitProjectCats);if(!projectFitScheduled){projectFitScheduled=true;requestAnimationFrame(fitProjectFloats)}}
new MutationObserver(scheduleProjectFit).observe(document.body,{subtree:true,attributes:true,attributeFilter:['hidden','class','data-heading'],childList:true});
window.addEventListener('resize',scheduleProjectFit,{passive:true});
document.fonts.addEventListener('loadingdone',scheduleProjectFit);scheduleProjectFit();

window.addEventListener('resize',()=>{if(pointStoryOverlay?.classList.contains('open'))requestAnimationFrame(()=>observeStorySections(pointStoryScroll))},{passive:true});

function revealGuidePanel(section){
 const root=walkGuideModal.querySelector('.walk-guide-scroll'),panel=section.querySelector('.walk-step-panel'),copy=panel?.querySelector('.walk-step-copy');if(!root||!copy)return;
 const paragraphs=[...panel.querySelectorAll('.walk-step-copy p')];if(!paragraphs.length)return;const box=root.getBoundingClientRect(),heading=section.querySelector('.walk-step-trigger').getBoundingClientRect(),first=paragraphs[0].getBoundingClientRect(),last=paragraphs.at(-1).getBoundingClientRect(),text={top:first.top,bottom:last.bottom};
 const cat=guideStep===3?walkGuideModal.querySelector('.guide-kept-cat'):null;
 const bottom=cat&&!cat.hidden?cat.getBoundingClientRect().bottom:text.bottom;
 const end=bottom-box.top+root.scrollTop+8,start=heading.top-box.top+root.scrollTop-8;
 const top=Math.max(0,end-root.clientHeight);
 root.scrollTo({top,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
}

// Reveal and one-shot collage motion adapted from the supplied visual references:
// https://codepen.io/v777999/pen/jOWQdbb
// https://codepen.io/v777999/pen/JjaGZav

// v72 — one approved home illustration; ignore old saved blur preferences.
$('introScreen').querySelector('.intro-bg').src='./assets/intro-palace-soft.png';
$('introScreen').dataset.background='approved';
try{localStorage.removeItem('theatre-intro-background')}catch{}

// v73: the curtain reaches the paragraph baseline; only its real footprint wraps text.
function fitProjectCats(){
 document.querySelectorAll('.project-cat-scene').forEach(scene=>{
  if(!scene.offsetWidth)return;
  const wrap=scene.querySelector('.project-figure-wrap'),p=scene.querySelector('p'),img=wrap.querySelector('img');
  const key=scene.clientWidth+'|'+getComputedStyle(p).font+'|'+p.textContent;
  if(scene._catFitKey===key)return;scene._catFitKey=key;
  const preferred=scene.clientWidth<280?100:115;
  let best=null;
  // Small width adjustments avoid an extra empty line caused by discrete word wraps.
  for(let width=preferred;width>=84;width-=4){
   const imageHeight=width*2;
   wrap.style.setProperty('width',width+'px','important');img.style.setProperty('width',width+'px','important');
   wrap.style.setProperty('--cat-height',imageHeight+'px');wrap.style.setProperty('height','0px','important');
   let lo=imageHeight,hi=Math.max(imageHeight,p.offsetHeight+imageHeight*2);
   for(let i=0;i<12;i++){
    const mid=(lo+hi)/2;wrap.style.setProperty('height',mid+'px','important');
    if(p.offsetHeight>mid+.5)lo=mid;else hi=mid;
   }
   const height=Math.ceil(hi);wrap.style.setProperty('height',height+'px','important');
   const gap=height-p.offsetHeight;
   if(!best||gap<best.gap)best={width,height,gap};
   if(gap<18)break;
  }
  wrap.style.setProperty('width',best.width+'px','important');img.style.setProperty('width',best.width+'px','important');
  wrap.style.setProperty('--cat-height',best.width*2+'px');wrap.style.setProperty('height',best.height+'px','important');
 });
}
// Address wrapping changes on small screens; expanded stories must start below it.
function fitMapPanelSpace(){
 const context=$('mapContext'),screen=$('yandexScreen');if(screen.hidden||!context.offsetHeight)return;
 screen.style.setProperty('--map-content-top',Math.ceil(context.offsetTop+context.offsetHeight+8)+'px');
}
new ResizeObserver(fitMapPanelSpace).observe($('mapContext'));
window.addEventListener('resize',fitMapPanelSpace,{passive:true});

// v74: drag down from the header, or from content already scrolled to its top.
(()=>{
 let gesture=null,suppressClickUntil=0;
 const content=pointSheet.querySelector('.point-content');
 const interactive='button,a,input,audio,select,textarea';
 function start(x,y,target){
  if(pointSheet.classList.contains('closed')||target.closest(interactive)&&!target.closest('#sheetToggle'))return;
  if(target.closest('.point-content')&&content.scrollTop>1)return;
  gesture={x,y,dy:0,dragging:false};
 }
 function move(x,y,event){
  if(!gesture)return;
  const dy=y-gesture.y,dx=x-gesture.x;
  if(!gesture.dragging&&(Math.abs(dx)>15||dy< -10)){gesture=null;return}
  if(dy>2&&Math.abs(dy)>Math.abs(dx)*1.2){
   gesture.dragging=true;gesture.dy=dy;
   if(event.cancelable)event.preventDefault();
   pointSheet.classList.add('is-dragging');
   pointSheet.style.setProperty('--sheet-drag',Math.min(dy,260)+'px');
  }
 }
 function end(){
  if(!gesture)return;
  const g=gesture;gesture=null;
  pointSheet.classList.remove('is-dragging');pointSheet.style.removeProperty('--sheet-drag');
  if(g.dragging){suppressClickUntil=Date.now()+400;if(g.dy>60)closeSheet()}
 }
 pointSheet.addEventListener('touchstart',e=>{if(e.touches.length===1)start(e.touches[0].clientX,e.touches[0].clientY,e.target)},{passive:true});
 pointSheet.addEventListener('touchmove',e=>{if(e.touches.length===1)move(e.touches[0].clientX,e.touches[0].clientY,e)},{passive:false});
 pointSheet.addEventListener('touchend',end);pointSheet.addEventListener('touchcancel',()=>{gesture=null;pointSheet.classList.remove('is-dragging');pointSheet.style.removeProperty('--sheet-drag')});
 pointSheet.querySelector('.sheet-topbar').addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'){start(e.clientX,e.clientY,e.target);if(gesture)(e.target.closest('#sheetToggle')||e.currentTarget).setPointerCapture(e.pointerId)}});
 pointSheet.addEventListener('pointermove',e=>{if(e.pointerType==='mouse')move(e.clientX,e.clientY,e)});
 pointSheet.addEventListener('pointerup',e=>{if(e.pointerType==='mouse')end()});
 pointSheet.addEventListener('click',e=>{if(Date.now()<suppressClickUntil){e.preventDefault();e.stopImmediatePropagation()}},true);
})();

// Refine visual brand fitting after image decode and mobile browser chrome changes.
$('introScreen').querySelectorAll('.intro-topbar img,.intro-bg').forEach(img=>img.addEventListener('load',fitCurtainLogo));
window.visualViewport?.addEventListener('resize',()=>{fitCurtainLogo();fitIntroComposition()},{passive:true});

window.addEventListener('load',fitIntroComposition);
$('introScreen').querySelector('.intro-bg').addEventListener('load',()=>requestAnimationFrame(fitIntroComposition));

const vtbLogoPreview=$('vtbLogoPreview');
if(vtbLogoPreview){
 let signed=false;
 try{signed=localStorage.getItem('theatre-vtb-signed')==='1'}catch{}
 const update=()=>{
  introScreen.dataset.vtbSigned=String(signed);
  vtbLogoPreview.setAttribute('aria-pressed',String(signed));
  vtbLogoPreview.textContent=signed?'ВТБ: с подписью':'ВТБ: без подписи';
 };
 vtbLogoPreview.addEventListener('click',()=>{
  signed=!signed;update();
  try{localStorage.setItem('theatre-vtb-signed',signed?'1':'0')}catch{}
 });
 update();
}
