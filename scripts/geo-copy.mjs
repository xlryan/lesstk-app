import { locales } from './messages.mjs';

// Same order as the language switcher. Keep report strings out of the global app bundle.
const copy = {
  name:['GEO checker','GEO 检测','GEO 檢測','GEO チェック','GEO 검사','Análisis GEO','Audit GEO','GEO-Check'],
  lead:[
    'Can AI search read your page? Check crawler rules, page content and structured data. Get a free report with fixes.',
    'AI 搜索能读懂你的网页吗？输入网址，免费获取抓取规则、页面内容和结构化数据的检查结果与改进建议。',
    'AI 搜尋能讀懂你的網頁嗎？輸入網址，免費取得抓取規則、頁面內容與結構化資料的檢查結果和改善建議。',
    'AI 検索はページを読めますか？クロール設定、本文、構造化データを確認し、改善案を無料でお届けします。',
    'AI 검색이 페이지를 읽을 수 있을까요? 크롤링 규칙, 본문, 구조화 데이터를 분석한 무료 보고서와 개선안을 받아 보세요.',
    '¿Puede la búsqueda con IA leer tu página? Revisa rastreo, contenido y datos estructurados en un informe gratuito con sugerencias.',
    'Les moteurs de recherche IA peuvent-ils lire votre page ? Obtenez un rapport gratuit sur l’exploration, le contenu et les données structurées, avec des conseils.',
    'Kann die KI-Suche deine Seite lesen? Prüfe Crawling, Inhalte und strukturierte Daten und erhalte einen kostenlosen Bericht mit konkreten Tipps.'
  ],
  url:['Public page URL','公开网页地址','公開網頁網址','公開ページの URL','공개 페이지 URL','URL pública','URL publique','Öffentliche URL'],
  submit:['Run check','生成报告','產生報告','レポートを作成','보고서 만들기','Generar informe','Lancer l’audit','Seite prüfen'],
  example:['Try lesstk.app','试试 lesstk.app','試試 lesstk.app','lesstk.app で試す','lesstk.app으로 테스트','Probar lesstk.app','Essayer lesstk.app','lesstk.app testen'],
  hint:['HTTPS only. We drop query parameters and fragments.','只检测公开 HTTPS 页面，自动去除参数和片段。','只檢查公開的 HTTPS 頁面，自動移除參數與片段。','HTTPS のみ。クエリとフラグメントは削除します。','HTTPS만 지원하며 쿼리와 해시는 제외합니다.','Solo HTTPS. Se omiten parámetros y fragmentos.','HTTPS uniquement, sans paramètres ni fragments.','Nur HTTPS. Parameter und Fragmente entfallen.'],
  question:['What does GEO measure here?','这份 GEO 报告能告诉我什么？','這份 GEO 報告能告訴我什麼？','GEO の何を確認できますか？','무엇을 검사하나요?','¿Qué mide este análisis GEO?','Que mesure cet audit GEO ?','Was prüft der GEO-Check?'],
  scope:[
    'Generative engine optimization (GEO) helps AI search find and understand a page. This check reads the original HTML without JavaScript, robots.txt and one sitemap. Only the selected page is tested.',
    'GEO（生成式引擎优化）帮助 AI 搜索发现和理解网页。工具检查指定页面的原始 HTML、robots.txt 和一份站点地图，不运行页面脚本，也不遍历全站。',
    'GEO（生成式引擎最佳化）協助 AI 搜尋發現並理解網頁。工具檢查指定頁面的原始 HTML、robots.txt 和一份網站地圖，不執行指令碼或遍歷全站。',
    'GEO（生成エンジン最適化）は AI 検索による発見と理解を助けます。指定ページの初期 HTML、robots.txt、サイトマップ 1 件を確認し、JavaScript は実行しません。',
    '생성형 엔진 최적화(GEO)는 AI 검색이 페이지를 찾고 이해하도록 돕습니다. 자바스크립트를 실행하지 않고 지정한 페이지의 초기 HTML, robots.txt와 사이트맵 하나를 확인합니다.',
    'La optimización para motores generativos (GEO) ayuda a la IA a encontrar y entender una página. Revisamos el HTML inicial de una sola página sin JavaScript, robots.txt y un mapa del sitio.',
    'Le GEO aide les moteurs génératifs à trouver et comprendre une page. Nous lisons le HTML initial de la page choisie sans JavaScript, le fichier robots.txt et un plan du site.',
    'GEO hilft generativen Suchmaschinen, eine Seite zu finden und zu verstehen. Wir prüfen das HTML einer Seite ohne JavaScript sowie robots.txt und eine Sitemap.'
  ],
  limitation:[
    'Each pass counts once. These checks cannot verify indexing, AI citations or rankings.',
    '每项通过计一次。检测无法确认是否已被收录、被 AI 引用或取得排名。',
    '每項通過計一次。檢查無法確認是否已被收錄、被 AI 引用或取得排名。',
    '合格した項目を数えます。インデックス登録、AI による引用、順位は確認できません。',
    '통과 항목 수를 표시합니다. 색인 여부, AI 인용, 순위는 확인할 수 없습니다.',
    'Cada prueba superada cuenta una vez. No se verifica la indexación, las citas de IA ni el posicionamiento.',
    'Chaque test réussi compte une fois. L’indexation, les citations IA et le classement ne sont pas vérifiés.',
    'Jeder bestandene Test zählt einmal. Indexierung, KI-Zitate und Rankings lassen sich so nicht nachweisen.'
  ],
  storage:['How can I track changes?','如何跟踪变化？','如何追蹤變化？','変更を比較するには？','변화를 추적하려면?','¿Cómo comparo cambios?','Comment suivre les changements ?','Wie vergleiche ich Änderungen?'],
  privacy:[
    'Our server fetches the public URL. We do not save URLs or reports in analytics. Save a comparison in this browser to see changes when you check the same page again. Avoid private links.',
    '服务器会访问提交的公开网址。网址和报告不写入统计库。可在本浏览器保存对照记录，复测同一页面时查看变化。请勿提交私密链接。',
    '伺服器會存取提交的公開網址。網址與報告不寫入統計資料庫。可在此瀏覽器儲存對照紀錄，再次檢查同一頁面時查看變化。請勿提交私人連結。',
    'サーバーが公開 URL を取得します。URL と結果はアクセス解析に保存しません。このブラウザーに比較用の記録を保存し、同じページで再検査できます。秘密のリンクは入力しないでください。',
    '서버가 공개 URL을 요청합니다. 통계에 URL이나 보고서를 저장하지 않습니다. 이 브라우저에 기준을 저장하고 같은 페이지를 다시 확인해 보세요. 비공개 링크는 입력하지 마세요.',
    'El servidor consulta la URL pública. No guardamos URL ni informes en las estadísticas. Guarda una referencia en este navegador y vuelve a probar la misma página. Evita enlaces privados.',
    'Le serveur consulte l’URL publique. Ni l’URL ni le rapport ne figurent dans nos statistiques. Enregistrez une référence dans ce navigateur et testez à nouveau la même page. Évitez les liens privés.',
    'Unser Server ruft die öffentliche URL ab. URL und Bericht werden nicht in der Statistik gespeichert. Speichere den Vergleich im Browser und prüfe dieselbe Seite erneut. Vermeide private Links.'
  ],
  loading:['Reading the page…','正在读取网页…','正在讀取網頁…','確認中…','확인 중…','Leyendo la página…','Lecture en cours…','Seite wird geprüft…'],
  report:['GEO report','GEO 报告','GEO 報告','GEO レポート','GEO 보고서','Informe GEO','Rapport GEO','GEO-Bericht'],
  pass:['Passed','通过','通過','合格','통과','Correcto','Réussi','Bestanden'],
  warn:['Review','建议检查','建議檢查','要確認','검토','Revisar','À vérifier','Prüfen'],
  unknown:['Unverified','未确认','未確認','未確認','미확인','Sin verificar','Non vérifié','Ungeprüft'],
  save:['Save for comparison','保存为对照','儲存為對照','比較用に保存','비교용으로 저장','Guardar referencia','Garder comme référence','Vergleich speichern'],
  remove:['Remove comparison','删除对照','刪除對照','記録を削除','기준 삭제','Borrar referencia','Effacer la référence','Vergleich löschen'],
  since:['Compared with','对比记录','對照紀錄','比較対象','비교 기준','Comparado con','Comparaison du','Vergleich mit'],
  changed:['Changed','有变化','有變化','変更あり','변경됨','Cambios','Modifié','Geändert'],
  unavailable:['Browser storage unavailable','浏览器存储不可用','瀏覽器儲存空間不可用','保存できません','저장할 수 없습니다','Almacenamiento no disponible','Stockage indisponible','Speicher nicht verfügbar'],
  print:['Print / PDF','打印 / 保存 PDF','列印 / 儲存 PDF','印刷 / PDF','인쇄 / PDF','Imprimir / PDF','Imprimer / PDF','Drucken / PDF'],
  download:['Download .txt','下载文本报告','下載文字報告','テキストで保存','텍스트 다운로드','Descargar .txt','Télécharger .txt','.txt herunterladen'],
  noBlock:['No blocking rule found','未发现限制规则','未發現限制規則','制限なし','제한 없음','Sin bloqueo detectado','Aucun blocage détecté','Keine Sperre gefunden'],
  missing:['Not found','未找到','找不到','見つかりません','찾을 수 없음','No se encontró','Introuvable','Nicht gefunden'],
  multiple:['Multiple entries','有多项声明','有多項宣告','複数の指定','여러 항목','Varias entradas','Plusieurs déclarations','Mehrfach vorhanden'],
  broken:['Invalid format','格式异常','格式異常','形式エラー','잘못된 형식','Formato incorrecto','Format incorrect','Formatfehler'],
  mapIndex:['Sitemap index only','仅查到站点地图索引','只查到網站地圖索引','サイトマップ索引のみ','사이트맵 색인만 확인','Solo índice de mapas','Index de plans uniquement','Nur Sitemap-Index'],
  included:['URL listed','已列出该网址','已列出該網址','URL 掲載あり','URL 포함됨','URL incluida','URL présente','URL enthalten'],
  absent:['URL absent in this file','此文件未列出该网址','此檔案未列出該網址','このファイルに URL なし','이 파일에 URL 없음','URL ausente en el archivo','URL absente de ce fichier','URL fehlt in dieser Datei'],
  index:['Indexing directives','索引指令','索引指令','インデックス設定','색인 지시문','Directivas de indexación','Directives d’indexation','Indexierung'],
  snippet:['Snippet directives','摘要展示指令','摘要顯示指令','スニペット設定','스니펫 지시문','Directivas de fragmentos','Directives d’extrait','Snippet-Regeln'],
  heading:['Main heading (H1)','主标题 H1','主標題 H1','見出し H1','주제목 H1','Título H1','Titre H1','Haupttitel H1'],
  sections:['Sections (H2)','分节标题 H2','分節標題 H2','小見出し H2','소제목 H2','Secciones H2','Sections H2','Abschnitte H2'],
  paragraph:['HTML paragraph','正文段落','正文段落','本文の段落','본문 문단','Párrafo HTML','Paragraphe HTML','HTML-Absatz'],
  sitemap:['Sitemap','站点地图','網站地圖','サイトマップ','사이트맵','Mapa del sitio','Plan du site','Sitemap'],
  botFix:[
    'If you want this crawler to read the page, review the matching rule in robots.txt.',
    '如希望该爬虫读取此页，请调整 robots.txt 中命中的规则。','若希望該爬蟲讀取此頁，請調整 robots.txt 中的對應規則。',
    '許可する場合は robots.txt の該当ルールを見直してください。','이 봇을 허용하려면 robots.txt 규칙을 확인하세요.',
    'Para permitir este rastreador, revisa la regla de robots.txt.','Pour autoriser ce robot, vérifiez la règle dans robots.txt.','Prüfe die Regel in robots.txt, falls dieser Bot Zugriff haben soll.'
  ],
  directiveFix:[
    'Review the robots meta tag and X-Robots-Tag header for intentional restrictions.',
    '检查 robots 元标签和 X-Robots-Tag 响应头，确认是否有意限制。','檢查 robots 中繼標籤與 X-Robots-Tag 回應標頭，確認是否有意限制。',
    'robots メタタグと X-Robots-Tag の制限を確認してください。','robots 메타 태그와 X-Robots-Tag 제한을 확인하세요.',
    'Comprueba las restricciones de meta robots y X-Robots-Tag.','Vérifiez les restrictions de meta robots et X-Robots-Tag.','Prüfe die Einschränkungen in Meta-Robots und X-Robots-Tag.'
  ],
  canonicalFix:['Check which URL should represent this page and set one canonical link.','确认应收录的主网址，只保留一条对应的 canonical 链接。','確認主要網址，只保留一條對應的 canonical 連結。','代表 URL を確認し canonical を 1 つ指定します。','대표 URL을 정하고 canonical 링크를 하나만 지정하세요.','Define una única URL canónica para esta página.','Définissez une seule URL canonique pour cette page.','Lege genau eine kanonische URL für die Seite fest.'],
  titleFix:['Write one title naming the subject and site.','用一个页面标题说明主题和网站名称。','用一個頁面標題說明主題與網站名稱。','主題とサイト名を含むタイトルを 1 つ設定します。','주제와 사이트명을 담은 제목을 하나 작성하세요.','Incluye tema y sitio en un único título.','Indiquez le sujet et le site dans un seul titre.','Nenne Thema und Website in einem einzigen Titel.'],
  descriptionFix:['Summarize the page in one meta description.','用一条 meta description 概括本页内容。','用一條 meta description 概括本頁內容。','meta description を 1 つ設定します。','메타 설명 하나로 내용을 요약하세요.','Añade un resumen en una sola meta description.','Résumez la page dans une seule meta description.','Fasse die Seite in einer Meta-Beschreibung zusammen.'],
  langFix:['Set the page language on the html element.','在 html 标签上声明页面语言。','在 html 標籤上宣告頁面語言。','html 要素に言語を指定します。','html 태그에 언어를 지정하세요.','Indica el idioma en la etiqueta html.','Déclarez la langue sur la balise html.','Gib die Sprache am HTML-Element an.'],
  headingFix:['Use a clear H1 to identify the page topic.','用一个清楚的 H1 点明本页主题。','用一個明確的 H1 點出本頁主題。','H1 で主題を示します。','하나의 H1으로 주제를 밝히세요.','Define el tema con un H1 claro.','Utilisez un H1 clair pour indiquer le sujet.','Verwende eine klare H1 für das Thema.'],
  sectionsFix:['Use H2 headings to group longer answers by topic.','长文可用 H2 按问题或主题分节。','長文可用 H2 依問題或主題分節。','長文は H2 で区切ります。','긴 글은 H2로 나누세요.','Divide textos largos con H2.','Structurez les textes longs avec des H2.','Gliedere längere Texte mit H2.'],
  paragraphFix:[
    'Add a direct answer in the initial HTML. We look for a paragraph of at least 40 characters.',
    '在初始 HTML 段落中直接回答核心问题。此项以 40 个字符为参考。','在初始 HTML 段落中直接回答核心問題。此項以 40 個字元為參考。',
    '初期 HTML に回答を記載します。目安は 1 段落 40 文字以上です。','초기 HTML 문단에 핵심 답변을 넣으세요. 기준은 40자입니다.',
    'Responde en el HTML inicial. Buscamos un párrafo de 40 caracteres o más.','Répondez dans le HTML initial. Le test cherche un paragraphe de 40 caractères ou plus.','Gib die Antwort im HTML an. Wir suchen einen Absatz mit mindestens 40 Zeichen.'
  ],
  schemaFix:[
    'If useful, add valid JSON-LD with an @type matching visible content.',
    '如适用，添加与页面可见内容一致的 JSON-LD，检查语法和 @type。','如適用，加入與頁面可見內容一致的 JSON-LD，檢查語法和 @type。',
    '必要に応じて表示内容に合う @type の JSON-LD を追加します。','필요하면 본문과 맞는 @type의 JSON-LD를 추가하세요.',
    'Si procede, añade JSON-LD válido con un @type acorde al contenido.','Si pertinent, ajoutez un JSON-LD valide avec un @type fidèle au contenu.','Nutze bei Bedarf gültiges JSON-LD mit passendem @type.'
  ],
  sitemapFix:['Check whether your public sitemap includes the canonical URL.','核对你的公开站点地图是否包含该页的规范网址。','核對公開網站地圖是否包含該頁的標準網址。','サイトマップに正規 URL があるか確認します。','사이트맵에 대표 URL이 있는지 확인하세요.','Revisa la URL canónica en el mapa del sitio.','Vérifiez l’URL canonique dans le plan du site.','Prüfe die kanonische URL in der Sitemap.'],
  invalid:['Enter a public domain or HTTPS URL without a login or port.','请输入公开域名或 HTTPS 网址，不含登录信息和端口。','請輸入公開網域或 HTTPS 網址，不含登入資訊與連接埠。','認証情報やポートのない公開 URL を入力してください。','로그인 정보와 포트 없는 공개 URL을 입력하세요.','Introduce una URL pública sin credenciales ni puerto.','Saisissez une URL publique sans identifiants ni port.','Gib eine öffentliche URL ohne Zugangsdaten oder Port ein.'],
  denied:['robots.txt blocks LesstkGeoBot on this page.','robots.txt 禁止 LesstkGeoBot 读取该页。','robots.txt 禁止 LesstkGeoBot 讀取此頁。','robots.txt が LesstkGeoBot を拒否しています。','robots.txt가 LesstkGeoBot을 차단합니다.','robots.txt bloquea LesstkGeoBot.','robots.txt bloque LesstkGeoBot.','robots.txt blockiert LesstkGeoBot.'],
  unreadable:['Could not read the page or robots.txt. Check access and try again.','无法读取页面或 robots.txt，请检查公开访问权限后重试。','無法讀取頁面或 robots.txt，請檢查公開存取權限後重試。','ページか robots.txt を取得できません。公開設定を確認してください。','페이지 또는 robots.txt를 읽지 못했습니다. 공개 설정을 확인하세요.','No se pudo leer la página o robots.txt. Revisa el acceso.','Page ou robots.txt inaccessible. Vérifiez les accès.','Seite oder robots.txt nicht lesbar. Prüfe den Zugriff.'],
  rulesUnavailable:['Unable to read robots.txt. Check that crawlers can access it.','无法读取 robots.txt，请检查是否允许爬虫访问该文件。','無法讀取 robots.txt，請確認爬蟲能存取該檔案。','robots.txt を取得できません。公開設定をご確認ください。','robots.txt를 읽지 못했습니다. 접근 설정을 확인하세요.','No se pudo leer robots.txt. Comprueba su acceso.','Impossible de lire robots.txt. Vérifiez son accès.','robots.txt nicht lesbar. Prüfe den Zugriff.'],
  rulesHtml:['The robots.txt URL returned markup. Serve a plain text file there.','robots.txt 地址返回了网页标记，请检查该路径是否提供纯文本文件。','robots.txt 網址傳回了網頁標記，請在此提供純文字檔。','robots.txt はプレーンテキストで配信してください。','robots.txt를 일반 텍스트로 제공하세요.','Sirve robots.txt como texto sin formato.','Servez robots.txt en texte brut.','Stelle robots.txt als Klartext bereit.'],
  pageUnavailable:['We could read the crawler rules but could not fetch this page. Check its URL and public access.','已检查抓取规则，但无法获取网页。请核对网址及页面的公开访问权限。','已檢查抓取規則，但無法取得網頁。請確認網址和存取權限。','クロール設定の確認後、ページを取得できませんでした。URL と公開設定をご確認ください。','크롤링 규칙은 확인했지만 페이지를 가져오지 못했습니다. URL과 접근 설정을 확인하세요.','Reglas comprobadas. No se pudo obtener la página. Revisa la URL y el acceso.','Règles vérifiées, mais page inaccessible. Vérifiez l’URL et les accès.','Regeln geprüft, aber die Seite war nicht abrufbar. Prüfe URL und Zugriff.'],
  parseFailed:['The page loaded but its HTML could not be parsed.','网页已返回，但 HTML 解析失败。','已取得網頁，但 HTML 解析失敗。','取得した HTML を解析できません。','페이지 HTML을 분석하지 못했습니다.','No se pudo analizar el HTML recibido.','Le HTML reçu est illisible.','HTML konnte nicht verarbeitet werden.'],
  timeout:['The check timed out. Please retry.','检测超时，请稍后重试。','檢查逾時，請稍後再試。','タイムアウトしました。再試行してください。','시간이 초과됐습니다. 다시 시도하세요.','Tiempo agotado. Reinténtalo.','Délai dépassé. Réessayez.','Zeitüberschreitung. Versuche es erneut.'],
  large:['File too large. Try a smaller page.','文件过大，请换一个较小的页面。','檔案過大，請改用較小的頁面。','より小さなページを指定してください。','더 작은 페이지를 입력하세요.','Archivo demasiado grande. Prueba otra página.','Fichier trop volumineux. Essayez une autre page.','Datei zu groß. Versuche eine kleinere Seite.'],
  notHtml:['Enter an HTML page.','请输入 HTML 网页地址。','請輸入 HTML 網頁網址。','HTML ページを指定してください。','HTML 페이지를 입력하세요.','Introduce una página HTML.','Indiquez une page HTML.','Gib eine HTML-Seite an.'],
  redirect:['Enter the final HTTPS URL after redirects.','请输入跳转后的最终 HTTPS 网址。','請輸入重新導向後的最終 HTTPS 網址。','転送先の HTTPS URL を入力してください。','최종 HTTPS URL을 입력하세요.','Introduce la URL HTTPS final.','Indiquez l’URL HTTPS finale.','Gib die endgültige HTTPS-URL ein.'],
  busy:['Try again in a minute.','请求频繁，请一分钟后重试。','請一分鐘後再試。','1 分後に再試行してください。','1분 후 다시 시도하세요.','Reintenta en un minuto.','Réessayez dans une minute.','Versuche es in einer Minute erneut.'],
  localOnly:['Local preview only checks trusted domains. Try lesstk.app.','本地预览仅检测已配置的可信域名，可试用 lesstk.app。','本機預覽只檢查已設定的可信網域，可試用 lesstk.app。','ローカルでは lesstk.app をお試しください。','로컬에서는 lesstk.app을 사용하세요.','Prueba lesstk.app en la vista local.','En local, testez lesstk.app.','Teste lokal lesstk.app.']
};
export function language(id) {
  const index=Object.keys(locales).indexOf(id);
  return Object.fromEntries(Object.entries(copy).map(([key,row])=>{
    if (!row[index] || row.length!==Object.keys(locales).length) throw Error('Missing GEO string '+key+' in '+id);
    return [key,row[index]];
  }));
}
