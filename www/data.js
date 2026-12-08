// RESIDUI — dati di gioco (settori, forniture, posta, oggetti)
export const SECT = [
  { name:'Settore A — Amministrazione', cost:0, W:7, H:7, mult:1, messes:12, exp:0, broken:.12,
    th:{ wall:'#b7ab93', floor:'#46525e', floorT:'carpet', wallT:'plaster', ceil:'#cdc8bb', light:0xe4ecff, fog:.075, furn:'office' },
    desc:'Uffici amministrativi. Moquette, scrivanie, molta carta.' },
  { name:'Settore B — Risorse Umane', cost:600, W:9, H:7, mult:2.6, messes:16, exp:1, broken:.18,
    th:{ wall:'#9daf98', floor:'#56432f', floorT:'carpet', wallT:'plaster', ceil:'#c9c6b6', light:0xffe0b0, fog:.08, furn:'office' },
    desc:'Sale colloqui. Le selezioni del personale si svolgono qui, la sera.' },
  { name:'Settore C — Contabilità', cost:4000, W:9, H:9, mult:7, messes:20, exp:2, broken:.3,
    th:{ wall:'#8d9094', floor:'#2d4637', floorT:'carpet', wallT:'plaster', ceil:'#b9b8b0', light:0xd6ffe6, fog:.085, furn:'office' },
    desc:'Archivi contabili. Diverse lampade risultano fuori uso.' },
  { name:'Settore D — Ricerca e Sviluppo', cost:30000, W:11, H:9, mult:18, messes:24, exp:3, broken:.3,
    th:{ wall:'#d4d9d9', floor:'#969da0', floorT:'vinyl', wallT:'tiles', ceil:'#d8dada', light:0xc6f2ff, fog:.08, furn:'lab' },
    desc:'Laboratori. Accesso consentito al solo personale delle pulizie.' },
  { name:'Settore E — Livello −1, Archivio', cost:220000, W:11, H:11, mult:48, messes:28, exp:4, broken:.42,
    th:{ wall:'#75716a', floor:'#54514c', floorT:'concrete', wallT:'concrete', ceil:'#5d5a55', light:0xffb066, fog:.095, furn:'storage' },
    desc:'Archivio sotterraneo. Scaffalature. Ricambio d\'aria limitato.' },
  { name:'Settore F — Livello −3', cost:1500000, W:13, H:11, mult:130, messes:34, exp:5, broken:.55,
    th:{ wall:'#4a3b37', floor:'#382c28', floorT:'concrete', wallT:'concrete', ceil:'#3a302c', light:0xff5a44, fog:.11, furn:'cages', wet:true },
    desc:'Nessuna descrizione disponibile.' },
];

// costo livello l: base * g^l
export const UPG = [
  { id:'mop',   name:'Attrezzo di pulizia', desc:'Velocità di pulizia', base:20, g:1.6, max:30 },
  { id:'pay',   name:'Tariffa a residuo', desc:'Compenso per ogni residuo rimosso', base:30, g:1.65, max:40 },
  { id:'time',  name:'Estensione contratto', desc:'Durata del turno', base:40, g:1.75, max:20 },
  { id:'shoe',  name:'Scarpe antiscivolo', desc:'Velocità di movimento', base:25, g:1.7, max:12 },
  { id:'light', name:'Torcia frontale', desc:'Non in dotazione. Il primo acquisto la monta sul casco; i successivi aumentano portata e ampiezza del fascio', base:35, g:1.8, max:11 },
  { id:'radar', name:'Rilevatore residui', desc:'Segnala i residui sulla bussola', base:120, g:3.2, max:4 },
  { id:'foam',  name:'Detergente enzimatico', desc:'Pulisce anche i residui vicini', base:250, g:2.1, max:10 },
  { id:'prod',  name:'Premio produttività', desc:'Bonus se rimuovi tutti i residui', base:150, g:1.9, max:15 },
  { id:'crew',  name:'Squadra diurna', desc:'Subappalto: guadagno passivo, anche quando non giochi', base:200, g:1.55, max:50 },
  { id:'stam',  name:'Allenamento aziendale', desc:'Resistenza nella corsa (spingi la levetta fino in fondo)', base:60, g:1.8, max:10 },
  { id:'map',   name:'Planimetria', desc:'Mappa del settore sullo schermo', base:300, g:6, max:2 },
  { id:'scraper', name:'Raschietto a lama', desc:'Nuovo attrezzo: incrostazioni e uova (e i resti più duri)', base:900, g:1, max:1, req:2 },
  { id:'bait',  name:'Esca organica', desc:'Consumabile. Se la bestia ti caccia, tocca ESCA: la segue per qualche secondo', base:1500, g:1, max:3, req:2 },
  { id:'spray', name:'Neutralizzante a pressione', desc:'Nuovo attrezzo: pozze acide e schizzi sulle pareti', base:9000, g:1, max:1, req:3 },
  { id:'quiet', name:'Suole felpate', desc:'La bestia ti sente meno quando cammini e pulisci', base:14000, g:2.2, max:3, req:3 },
  { id:'vac',   name:'Aspiraliquidi industriale', desc:'Nuovo attrezzo: allagamenti e pozze, velocissimo', base:60000, g:1, max:1, req:4 },
  { id:'cart',  name:'Carrello portasacchi', desc:'Porti più sacchi alla volta e rallenti meno', base:120000, g:2.5, max:2, req:4 },
];

// ===== COMMESSE DEL TURNO (bonus) =====
export const CONTRACTS = [
  { id:'org',    t:n=>`Rimuovi ${n} residui organici`, n:[2,4], w:1 },
  { id:'wall',   t:n=>`Rimuovi ${n} schizzi dalle pareti`, n:[2,4], w:1 },
  { id:'fast',   t:n=>`Rimuovi ${n} residui nei primi 30 secondi`, n:[3,5], w:1 },
  { id:'all',    t:()=>'Rimuovi tutti i residui del settore', w:.7 },
  { id:'margin', t:n=>`Rientra con almeno ${n} secondi di margine`, n:[12,25], w:1 },
  { id:'walk',   t:()=>'Non correre per tutto il turno', w:.8 },
  { id:'streak', t:()=>'Rimuovi 3 residui in meno di 12 secondi', w:.9 },
  { id:'phone',  t:()=>'Rispondi al telefono che squilla', w:.6 },
];

// ===== TELEFONATE =====
export const PHONE = [
  '…pronto? Sono ancora qui dentro. Non trovo l\'uscita. Le luci si spengono una alla volta. C\'è qualcuno che…',
  'Meridian, servizio clienti. Il cliente ha fame. Il cliente ha sempre fame. Grazie per la collaborazione.',
  '(un respiro lento) …ti vedo. Sei quello con il mocio.',
  'Amore? Il colloquio è finito ma la porta non si apre. Richiamami appena senti questo messaggio.',
  'Qui è il dipendente #0031. Se hai risposto, sei ancora vivo. Bene. Conta le sedie. Non fidarti dell\'interfono.',
  '(nessuna voce. solo qualcosa che mastica, vicinissimo al microfono)',
  'Ufficio Personale. Le ricordiamo che il colloquio serale è confermato per le 22:00. Non serve portare nulla.',
  'Non pulire l\'ufficio in fondo a sinistra. Lascialo sporco. Così lui non entra. …credo.',
];

// ===== VALUTAZIONI DEL PERSONALE (ognuna +3% al compenso) =====
export const ACH = [
  { id:'s1',   n:'Primo turno', d:'Completa il tuo primo turno.', c:s=>s.shifts>=1 },
  { id:'s10',  n:'Affidabile', d:'Completa 10 turni.', c:s=>s.shifts>=10 },
  { id:'s50',  n:'Veterano notturno', d:'Completa 50 turni.', c:s=>s.shifts>=50 },
  { id:'s150', n:'Parte dell\'arredamento', d:'Completa 150 turni.', c:s=>s.shifts>=150 },
  { id:'c100', n:'Mano ferma', d:'Rimuovi 100 residui.', c:s=>s.stats.cleaned>=100 },
  { id:'c1k',  n:'Stomaco di ferro', d:'Rimuovi 1.000 residui.', c:s=>s.stats.cleaned>=1000 },
  { id:'full', n:'Impeccabile', d:'Pulisci un settore al 100%.', c:s=>s.stats.full>=1 },
  { id:'f25',  n:'Perfezionista', d:'Pulisci 25 settori al 100%.', c:s=>s.stats.full>=25 },
  { id:'d1',   n:'Avvicendamento', d:'Non rientrare in tempo.', c:s=>s.deaths>=1 },
  { id:'d10',  n:'Sostituibile', d:'Non rientrare in tempo 10 volte.', c:s=>s.deaths>=10 },
  { id:'close',n:'Per un pelo', d:'Rientra con meno di 3 secondi.', c:s=>s.stats.close>=1 },
  { id:'ph',   n:'Pronto?', d:'Rispondi al telefono negli uffici.', c:s=>s.stats.phone>=1 },
  { id:'ph5',  n:'Centralino', d:'Rispondi a 5 telefonate.', c:s=>s.stats.phone>=5 },
  { id:'i6',   n:'Curioso', d:'Trova 6 oggetti personali.', c:s=>s.items.length>=6 },
  { id:'i12',  n:'Sai troppo', d:'Trova tutti gli oggetti personali.', c:s=>s.items.length>=12 },
  { id:'k10',  n:'Contratto rispettato', d:'Completa 10 commesse.', c:s=>s.stats.contracts>=10 },
  { id:'k50',  n:'Dipendente del mese', d:'Completa 50 commesse.', c:s=>s.stats.contracts>=50 },
  { id:'secD', n:'Accesso riservato', d:'Sblocca il Settore D.', c:s=>s.unlocked.includes(3) },
  { id:'secF', n:'Livello −3', d:'Sblocca il Settore F.', c:s=>s.unlocked.includes(5) },
  { id:'file', n:'Declassificato', d:'Leggi tutti i fascicoli riservati.', c:s=>s.files.length>=6 },
  { id:'end',  n:'Non tornare più', d:'Vedi il finale.', c:s=>s.ended },
  { id:'tp4',  n:'Registratore', d:'Trova 4 nastri.', c:s=>(s.tapes||[]).length>=4 },
  { id:'tp16', n:'Tutte le voci', d:'Trova tutti i 16 nastri.', c:s=>(s.tapes||[]).length>=16 },
  { id:'wr5',  n:'Leggere i muri', d:'Trova 5 scritte sui muri.', c:s=>(s.writs||[]).length>=5 },
  { id:'wrA',  n:'Vernice rossa', d:'Trova tutte le scritte sui muri.', c:s=>(s.writs||[]).length>=14 },
  { id:'eg3',  n:'Occhio attento', d:'Fai 3 scoperte nascoste.', c:s=>(s.eggs||[]).length>=3 },
  { id:'egA',  n:'Niente ti sfugge', d:'Fai tutte le scoperte nascoste.', c:s=>(s.eggs||[]).length>=10 },
  { id:'eTrue',n:'Riconoscimento', d:'Vedi il finale vero.', c:s=>(s.endings||[]).includes('vero') },
  { id:'eRes', n:'Lettera di dimissioni', d:'Licenziati a modo tuo.', c:s=>(s.endings||[]).includes('dimissioni') },
  { id:'eAll', n:'Fine del contratto', d:'Vedi tutti i finali.', c:s=>(s.endings||[]).length>=3 },
  { id:'help', n:'Spirito di squadra', d:'Soccorri 3 colleghi feriti.', c:s=>(s.stats.helped||0)>=3 },
  { id:'task', n:'Tuttofare', d:'Completa 100 compiti speciali.', c:s=>(s.stats.tasks||0)>=100 },
  { id:'kits', n:'Cassetta completa', d:'Possiedi tutti gli attrezzi.', c:s=>s.up.scraper&&s.up.spray&&s.up.vac },
];

// ===== FASCICOLI RISERVATI (si sbloccano con i crediti) =====
export const FILES = [
  { cost:800, t:'MER-0001 · Atto costitutivo', b:'Meridian Servizi Integrati viene fondata nel 1891 come "Compagnia Meridiana di Approvvigionamento". Oggetto sociale: "fornitura continuativa di nutrimento a un singolo cliente privato". Nessun nome del cliente compare negli atti. Al suo posto, un simbolo disegnato a mano: un cerchio con sette punti.' },
  { cost:6000, t:'MER-0114 · Procedura notturna', b:'1. Il personale di pulizia rimuove i residui del pasto precedente.\n2. Il personale rientra nel locale di servizio. La porta si blocca.\n3. I candidati vengono accompagnati negli uffici.\n4. Il cliente viene liberato dal Livello −3.\n5. Il cliente non entra mai in un ambiente sporco. Non sappiamo perché. Non vogliamo saperlo.' },
  { cost:40000, t:'MER-0377 · Il Commensale', b:'Denominazione interna del cliente: "il Commensale". Altezza stimata 2,7 m. Sette organi visivi. Percepisce lo scorrere del tempo con precisione assoluta: si muove esattamente allo scadere del turno, mai un secondo prima. In 133 anni non ha mai mangiato un addetto alle pulizie entro l\'orario. Mai uno fuori orario è sopravvissuto.' },
  { cost:250000, t:'MER-0890 · Diario del dipendente #0031', b:'Giorno 12. Ho trovato il modo di restare dentro dopo il tempo. Mi sono nascosto nell\'armadio del Settore C. L\'ho visto mangiare. Non mastica. Assaggia. Sceglie. Ha guardato verso l\'armadio. Ha deciso che non ero pronto.\nGiorno 13. Mi hanno dato il badge di un altro. Dicono che non sono mai esistito.' },
  { cost:1600000, t:'MER-1205 · Clausola di rinnovo', b:'Il contratto con il cliente si rinnova automaticamente finché almeno un addetto pulisce gli uffici ogni notte. Se la pulizia si interrompe per tre notti consecutive, il cliente "provvederà personalmente all\'approvvigionamento". Il Consiglio raccomanda di non far mai mancare il personale.' },
  { cost:9000000, t:'MER-0000 · Nota del Consiglio', b:'Ogni addetto alle pulizie è assunto per un unico motivo: essere pronto. Il Commensale lo osserva dalla prima notte. Il compenso, le forniture, l\'anzianità servono a una cosa sola: farlo restare. Quando sarà pronto, non verrà mangiato. Verrà promosso.\n\nI fascicoli successivi non esistono.' },
];

export const TOOLS = ['Mocio di cotone','Mocio industriale','Lavasciuga a spazzola','Idropulitrice enzimatica'];

export const MESS_INFO = {
  pool:    { name:'Pozza di residui', base:7, hp:2.2, r:.75 },
  trail:   { name:'Strisciata', base:6, hp:2.4, r:.9 },
  splat:   { name:'Schizzi sulla parete', base:4, hp:1.5, r:.5 },
  remains: { name:'Residuo organico', base:18, hp:4.2, r:.85 },
  paper:   { name:'Fogli sparsi', base:3, hp:.9, r:.55, tool:'hand', verb:'RACCOGLI', task:true },
  chair:   { name:'Sedia rovesciata', base:5, hp:1.3, r:.55, tool:'hand', verb:'RADDRIZZA', task:true },
  crust:   { name:'Incrostazione', base:11, hp:3.2, r:.6, verb:'RASCHIA', task:true },
  lamp:    { name:'Lampada guasta', base:12, hp:2.4, r:.6, tool:'hand', verb:'RIPARA', task:true },
  acid:    { name:'Pozza acida', base:16, hp:2.8, r:.6, verb:'NEUTRALIZZA', task:true },
  flood:   { name:'Allagamento', base:15, hp:4.5, r:1, verb:'ASPIRA', task:true },
  egg:     { name:'Sacca di uova', base:24, hp:2.3, r:.5, verb:'SCHIACCIA', task:true },
  bag:     { name:'Sacco di resti', base:30, hp:.6, r:.5, tool:'hand', verb:'AFFERRA', task:true },
  locker:  { name:'Armadietto chiuso', base:8, hp:1.4, r:.5, tool:'hand', verb:'APRI', task:true },
  mate:    { name:'Collega ferito', base:5, hp:3.2, r:.6, tool:'hand', verb:'SOCCORRI', task:true },
};

export const NOISES = ['ventilazione','ventilazione','assestamento strutturale','impianto idraulico','nessuno','ventilazione notturna'];
export const NOISES_LATE = ['attività del cliente','servizio di ristorazione','nessuno','ventilazione'];

// ===== POSTA =====
// when(S) decide quando il messaggio arriva. gl = messaggio "non autorizzato" (glitch)
export const MSG = [
  { id:'w', when:s=>true, from:'Ufficio Personale', subj:'Benvenuto in Meridian',
    body:s=>`Gentile Dipendente #${pad(s.emp)},\n\nbenvenuto nel programma di Facility Management notturno di Meridian Servizi Integrati.\n\nLe sue mansioni: rimuovere ogni residuo dagli uffici assegnati prima della fine del turno. Il compenso è calcolato per singolo residuo rimosso e accreditato quando la porta di sicurezza viene chiusa.\n\nIMPORTANTE: per ragioni di sicurezza, allo scadere del tempo il personale deve trovarsi in questo locale di servizio, con la porta chiusa. Meridian declina ogni responsabilità per il personale che si trattiene oltre l'orario.\n\nPer iniziare, selezioni TURNO e poi INIZIA TURNO.\n\nBuon lavoro.` },
  { id:'noise', when:s=>s.shifts>=1, from:'Supervisione Notturna', subj:'Rumori dopo la chiusura',
    body:()=>`Ci è stato riferito che, dopo la chiusura della porta di sicurezza, alcuni dipendenti percepiscono dei rumori.\n\nSi tratta dell'impianto di climatizzazione che entra in modalità notturna.\n\nNon è necessario segnalarli.\nNon è necessario avvicinarsi alla porta.\nLa porta non può essere riaperta dall'interno fino al turno successivo.` },
  { id:'shop', when:s=>s.shifts>=2, from:'Ufficio Acquisti', subj:'Forniture disponibili',
    body:()=>`Il catalogo FORNITURE è ora consultabile da questo terminale.\n\nL'attrezzatura acquistata resta di proprietà di Meridian ed è assegnata alla postazione, non al dipendente. In caso di avvicendamento del personale, l'attrezzatura verrà consegnata al suo sostituto.` },
  { id:'class', when:s=>s.firstRemains, from:'Controllo Qualità', subj:'Classificazione dei residui',
    body:()=>`Gentile Dipendente,\n\ni materiali organici rinvenuti negli uffici provengono dal servizio di ristorazione aziendale notturno.\n\nIl cliente apprezza la massima discrezione. Si prega di non fotografare i residui, non conservarne campioni e non descriverli a terzi.\n\nEventuali oggetti personali rinvenuti verranno archiviati automaticamente.` },
  { id:'x31a', gl:true, when:s=>s.shifts>=3, from:'██████ (#0031)', subj:'(nessun oggetto)',
    body:()=>`se stai leggendo vuol dire che hanno dato a te la mia postazione\n\nnon è il ristorante\nnon è vernice\n\nconta le sedie quando entri. poi contale il turno dopo. sono sempre meno di\n\n[MESSAGGIO TRONCATO]` },
  { id:'it', when:s=>s.msgs.includes('x31a'), from:'Sicurezza Informatica', subj:'Messaggio non autorizzato',
    body:()=>`Un messaggio non autorizzato potrebbe essere stato recapitato alla sua casella.\n\nIl mittente non è un dipendente Meridian.\nLa matricola #0031 non risulta mai assegnata.\n\nLa preghiamo di ignorarne il contenuto.` },
  { id:'repl', when:s=>s.deaths>=1, from:'Ufficio Personale', subj:'Avvicendamento del personale',
    body:s=>`Gentile Dipendente #${pad(s.emp)},\n\nil suo predecessore non ha registrato l'uscita entro l'orario previsto. In conformità all'art. 14 del contratto, postazione e attrezzatura le sono state riassegnate.\n\nNon è necessario contattare la famiglia del predecessore. Ce ne occupiamo noi.\n\nLe ricordiamo di rispettare l'orario.` },
  { id:'hr', when:s=>s.unlocked.includes(1), from:'Risorse Umane', subj:'Selezioni serali',
    body:()=>`Il Settore B ospita i colloqui di selezione serali.\n\nI candidati vengono accompagnati negli uffici dopo il suo turno, a porta chiusa. È fondamentale che trovino ambienti puliti e accoglienti: nessun candidato deve sospettare nulla di insolito prima dell'inizio del colloquio.\n\nI candidati non vengono richiamati.` },
  { id:'seen', when:s=>s.glimpsed, from:'Supervisione Notturna', subj:'Segnalazioni visive',
    body:()=>`Alcuni dipendenti riferiscono di aver visto "figure" in fondo ai corridoi.\n\nL'illuminazione di emergenza può generare ombre insolite. Si raccomanda di non fissare le ombre e di non illuminarle direttamente con la torcia.\n\nSe un'ombra si avvicina, si raccomanda di terminare il turno.` },
  { id:'stats', when:s=>s.shifts>=6, from:'Supervisione Notturna', subj:'Statistiche di reparto',
    body:()=>`Tasso medio di sopravviv— di permanenza del personale notturno: 31%.\n\nLei si trova sopra la media. Complimenti.` },
  { id:'cater', when:s=>s.unlocked.includes(2), from:'Amministrazione', subj:'Servizio di ristorazione',
    body:()=>`Per ragioni di bilancio, il servizio di ristorazione notturno è stato esternalizzato a un fornitore storico.\n\nIl fornitore ha esigenze alimentari particolari e non gradisce cibo conservato.\n\nQuesto non modifica le sue mansioni.` },
  { id:'x31b', gl:true, when:s=>s.msgs.includes('x31a') && (s.shifts>=10 || s.deaths>=2), from:'██████ (#0031)', subj:'ascolta',
    body:()=>`ho sentito quelli che gridano dopo la porta. non sono le ventole. hanno dei nomi. una chiamava sua madre.\n\nla porta trema perché ci battono sopra i pugni. vogliono entrare da te.\n\nnon restare oltre il tempo. lui sente il tempo. lui sa quando il tempo finisce prima di noi.` },
  { id:'rd', when:s=>s.unlocked.includes(3), from:'Direzione Tecnica', subj:'Progetto ██████',
    body:()=>`Il Settore D è riservato.\n\nEventuali campioni biologici di colore non riconducibile a specie note non devono essere toccati a mani nude. Utilizzare l'attrezzatura in dotazione.\n\nSe un campione si muove, si tratta di un riflesso nervoso. Proseguire con la pulizia.` },
  { id:'client', when:s=>s.unlocked.includes(4), from:'Consiglio di Amministrazione', subj:'Il nostro cliente',
    body:()=>`Il nostro cliente è con noi da prima della fondazione di Meridian.\n\nNon è di qui. Il suo appetito garantisce i nostri contratti; i suoi doni garantiscono la nostra tecnologia.\n\nLei fa parte di qualcosa di molto più grande di un'impresa di pulizie.` },
  { id:'feed', when:s=>s.unlocked.includes(5), from:'—', subj:'Livello −3',
    body:()=>`Pochi raggiungono questo livello.\n\nQui non ci sono uffici. Non ce n'è più bisogno.\n\nPulisca in fretta. Qui sotto ha fame prima.` },
  { id:'promo', when:s=>s.shifts>=25, from:'Risorse Umane', subj:'Avanzamento di carriera',
    body:s=>`Gentile Dipendente #${pad(s.emp)},\n\nlei è stato selezionato per una valutazione di avanzamento di carriera.\n\nLa valutazione si svolgerà durante un colloquio serale nel Settore B, dopo l'orario di lavoro. Non serve portare nulla.\n\nCi pensiamo noi a tutto.` },
  { id:'x31c', gl:true, end:true, when:s=>s.items.length>=12, from:'██████ (#0031)', subj:'adesso lo sai',
    body:()=>`hai trovato tutto quello che ho nascosto.\n\nnon possiamo ucciderlo. nessuno ci è riuscito. ma mangia solo se qualcuno pulisce: nessun candidato entra in un ufficio sporco.\n\nse il custode non torna, la porta non si apre più.\n\noppure si apre lo stesso. non lo so. io non sono tornato a vedere.` },
  { id:'tape1', when:s=>(s.tapes||[]).length>=1, from:'Archivio Meridian', subj:'Supporti magnetici non autorizzati',
    body:s=>`Gentile Dipendente #${pad(s.emp)},\n\nci risulta che lei abbia prelevato un nastro magnetico dagli uffici.\n\nI nastri sono proprietà aziendale. Ascoltarli non rientra nelle sue mansioni.\n\nLi archivi e dimentichi il contenuto.` },
  { id:'writ', when:s=>(s.writs||[]).length>=2, from:'Manutenzione', subj:'Vandalismo',
    body:()=>`Sono state segnalate scritte sui muri degli uffici.\n\nLa vernice rossa non è in dotazione al personale delle pulizie. Non sappiamo da dove provenga.\n\nNon è necessario rimuoverle. Si rimuovono da sole entro il turno successivo.` },
  { id:'night5', when:s=>s.shifts>=5, from:'Supervisione Notturna', subj:'Variazione del protocollo',
    body:()=>`A partire da questa settimana il cliente potrà muoversi negli uffici anche durante l'orario di pulizia.\n\nSe il TRACK-7 segnala movimento, resti immobile. Non corra. Non illumini.\n\nLe ricordiamo che il cliente non distingue tra personale e residui.` },
  { id:'x31d', gl:true, when:s=>(s.tapes||[]).length>=8, from:'██████ (#0031)', subj:'i nastri',
    body:()=>`li hai trovati. metà.\n\nnon li ho lasciati io, non tutti. alcuni li ha lasciati lei. vuole che qualcuno ascolti.\n\ncerca gli altri nei settori più in basso. quando li avrai tutti, non scappare la prossima volta che resti fuori.` },
  { id:'ego', when:s=>s.deaths>=3, from:'Ufficio Personale', subj:'Il suo fascicolo',
    body:s=>`Gentile Dipendente #${pad(s.emp)},\n\ncon la presente la informiamo che il suo predecessore #${pad(s.emp-1)} ha lasciato effetti personali nell'armadietto.\n\nPuò tenerli. Erano della sua taglia.` },
  { id:'sup', when:s=>(s.tapes||[]).includes(8), from:'Supervisione Notturna', subj:'Precisazione',
    body:()=>`La Supervisione Notturna è presidiata ventiquattro ore su ventiquattro da personale qualificato.\n\nLa Supervisione Notturna è presidiata ventiquattro ore su ventiquattro da personale qualificato.\n\nLa Supervisione Notturna è presidiata ventiquattro ore su ventiquattro da personale` },
  { id:'truth', gl:true, when:s=>(s.tapes||[]).length>=16 && s.files.length>=6, from:'#0031 · #0032 · #0033 · #0034 · …', subj:'siamo noi',
    body:s=>`hai ascoltato tutti. hai letto tutto.\n\nla bestia non è un animale. è fatta di quello che resta. di noi. ogni addetto che non è rientrato è diventato una parte di lei.\n\nadesso ti conosce. la prossima volta che la porta si chiude con te fuori, NON SCAPPARE. lasciala avvicinare.\n\nti riconoscerà.\n\n— tutti, #0031–#${pad(s.emp-1)}` },
];

// ===== OGGETTI RINVENUTI =====
export const ITEMS = [
  { s:0, name:'Tazza "Miglior papà del mondo"', d:()=>'Incrinata. Il caffè dentro è ancora tiepido.' },
  { s:0, name:'Badge visitatore', d:()=>'Stampato a mano: "COLLOQUIO — ORE 22:00". Il laccetto è strappato.' },
  { s:1, name:'Curriculum macchiato', d:()=>'Candidato: L. Ferri. Posizione: assistente amministrativo. "Disponibilità immediata, turno serale gradito." Metà pagina è illeggibile.' },
  { s:1, name:'Lettera di convocazione', d:()=>'Carta intestata Meridian. "La aspettiamo alle 22:00. Non serve portare nulla. Ci pensiamo noi a tutto."' },
  { s:1, name:'Fede nuziale', d:()=>'Incisione interna: "M. & G. per sempre". È piegata. Sul metallo, segni paralleli, come di denti.' },
  { s:2, name:'Badge dipendente #0031', d:()=>'Addetto alle pulizie. La foto è stata graffiata via. Sul retro, a penna: NON È VERNICE.' },
  { s:2, name:'Telefono rotto', d:()=>'Lo schermo si accende un istante. Messaggio non inviato: "amore c\'è qualcosa nel cond"' },
  { s:3, name:'Dente', d:()=>'Lungo undici centimetri, curvo, traslucido. Non appartiene a nessun animale che conosci.' },
  { s:3, name:'Cartellina "PROGETTO ORTO"', d:()=>'Pagina 1: "Fornitura settimanale: 6–9 soggetti adulti. Il cliente rifiuta carne conservata. Il cliente rifiuta carne che non ha paura."' },
  { s:4, name:'Registro dei custodi', d:s=>`Un elenco di ${s.emp} numeri di matricola, dal #0001. Sono tutti barrati tranne l'ultimo. L'ultimo è il tuo.` },
  { s:4, name:'Squama', d:()=>'Nera, iridescente, calda. Tenendola in mano senti il battito rallentare. Poi accelerare.' },
  { s:5, name:'Contratto originale', d:()=>'Pergamena, datata 1891. "La Compagnia si impegna a fornire nutrimento vivo in cambio di [illeggibile]. Durata: perpetua." Firmato con qualcosa che non è inchiostro.' },
];

export function pad(n){ return String(n).padStart(4,'0'); }
