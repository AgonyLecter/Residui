// RESIDUI — dati di gioco (settori, forniture, posta, oggetti)
export const SECT = [
  { name:'Piano Terra — Reception', cost:0, W:7, H:7, mult:1, messes:12, exp:0, broken:.12,
    th:{ wall:'#b7ab93', floor:'#46525e', floorT:'carpet', wallT:'plaster', ceil:'#cdc8bb', light:0xe4ecff, fog:.075, furn:'office' },
    desc:'Ingresso e uffici amministrativi. Moquette, scrivanie, molta carta. Da qui si sale.' },
  { name:'Piano 1 — Risorse Umane', cost:600, W:9, H:7, mult:2.6, messes:16, exp:1, broken:.18,
    th:{ wall:'#9daf98', floor:'#56432f', floorT:'carpet', wallT:'plaster', ceil:'#c9c6b6', light:0xffe0b0, fog:.08, furn:'office' },
    desc:'Sale colloqui. Le selezioni del personale si svolgono qui, la sera.' },
  { name:'Piano 2 — Contabilità', cost:4000, W:9, H:9, mult:7, messes:20, exp:2, broken:.3,
    th:{ wall:'#8d9094', floor:'#2d4637', floorT:'carpet', wallT:'plaster', ceil:'#b9b8b0', light:0xd6ffe6, fog:.085, furn:'office' },
    desc:'Archivi contabili. Diverse lampade risultano fuori uso.' },
  { name:'Piano 3 — Ricerca e Sviluppo', cost:30000, W:11, H:9, mult:18, messes:24, exp:3, broken:.3,
    th:{ wall:'#d4d9d9', floor:'#969da0', floorT:'vinyl', wallT:'tiles', ceil:'#d8dada', light:0xc6f2ff, fog:.08, furn:'lab' },
    desc:'Laboratori. Accesso consentito al solo personale delle pulizie.' },
  { name:'Piano 4 — Archivio Riservato', cost:220000, W:11, H:11, mult:48, messes:28, exp:4, broken:.42,
    th:{ wall:'#75716a', floor:'#54514c', floorT:'concrete', wallT:'concrete', ceil:'#5d5a55', light:0xffb066, fog:.095, furn:'storage' },
    desc:'Archivio senza finestre. Scaffalature fino al soffitto. L\'ascensore non si ferma qui di giorno.' },
  { name:'Piano 5 — Vivaio della Direzione', cost:1500000, W:13, H:11, mult:130, messes:34, exp:5, broken:.55,
    th:{ wall:'#4a3b37', floor:'#382c28', floorT:'concrete', wallT:'concrete', ceil:'#3a302c', light:0xff5a44, fog:.11, furn:'cages', wet:true },
    desc:'Accesso riservato alla Direzione. Sopra, c\'è solo l\'ufficio del Presidente.' },
  { name:'Piano 6 — Ufficio del Presidente', cost:0, W:4, H:3, mult:220, messes:18, exp:5, broken:0, hidden:true,
    th:{ wall:'#5a4030', floor:'#5c1d18', floorT:'carpet', wallT:'plaster', ceil:'#3a2c24', light:0xffd2a0, fog:.05, furn:'pres' },
    desc:'Una sola stanza. Un muro di monitor. Una poltrona.' },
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
  { id:'map',   name:'Planimetria', desc:'Mappa del piano sullo schermo', base:300, g:6, max:2 },
  { id:'scraper', name:'Raschietto a lama', desc:'Nuovo attrezzo: incrostazioni e uova (e i resti più duri)', base:900, g:1, max:1, req:2 },
  { id:'bait',  name:'Esca organica', desc:'Consumabile. Se la bestia ti caccia, tocca ESCA: la segue per qualche secondo', base:1500, g:1, max:3, req:2 },
  { id:'spray', name:'Neutralizzante a pressione', desc:'Nuovo attrezzo: pozze acide e schizzi sulle pareti', base:9000, g:1, max:1, req:3 },
  { id:'quiet', name:'Suole felpate', desc:'La bestia ti sente meno quando cammini e pulisci', base:14000, g:2.2, max:3, req:3 },
  { id:'vac',   name:'Aspiraliquidi industriale', desc:'Nuovo attrezzo: allagamenti e pozze, velocissimo', base:60000, g:1, max:1, req:4 },
  { id:'cams',  name:'Telecamere portatili', desc:'Piazzale durante il turno (tasto CAM): ti avvisano quando la bestia passa davanti', base:25000, g:2.4, max:3, req:3 },
  { id:'broom', name:'Scopa e paletta', desc:'Nuovo attrezzo: vetri rotti (a mano ti tagli) e cenere', base:420, g:1, max:1, req:1 },
  { id:'pole',  name:'Asta telescopica', desc:'Nuovo attrezzo: arriva alle macchie sul soffitto', base:3800, g:1, max:1, req:2 },
  { id:'polish', name:'Lucidatrice', desc:'Nuovo attrezzo: cancella i segni di artigli sui pavimenti duri', base:26000, g:1, max:1, req:3 },
  { id:'cart',  name:'Carrello portasacchi', desc:'Porti più sacchi alla volta e rallenti meno', base:120000, g:2.5, max:2, req:4 },
];

// ===== COMMESSE DEL TURNO (bonus) =====
export const CONTRACTS = [
  { id:'org',    t:n=>`Rimuovi ${n} residui organici`, n:[2,4], w:1 },
  { id:'wall',   t:n=>`Rimuovi ${n} schizzi dalle pareti`, n:[2,4], w:1 },
  { id:'fast',   t:n=>`Rimuovi ${n} residui nei primi 30 secondi`, n:[3,5], w:1 },
  { id:'all',    t:()=>'Rimuovi tutti i residui del piano', w:.7 },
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
  { id:'full', n:'Impeccabile', d:'Pulisci un piano al 100%.', c:s=>s.stats.full>=1 },
  { id:'f25',  n:'Perfezionista', d:'Pulisci 25 piani al 100%.', c:s=>s.stats.full>=25 },
  { id:'d1',   n:'Avvicendamento', d:'Non rientrare in tempo.', c:s=>s.deaths>=1 },
  { id:'d10',  n:'Sostituibile', d:'Non rientrare in tempo 10 volte.', c:s=>s.deaths>=10 },
  { id:'close',n:'Per un pelo', d:'Rientra con meno di 3 secondi.', c:s=>s.stats.close>=1 },
  { id:'ph',   n:'Pronto?', d:'Rispondi al telefono negli uffici.', c:s=>s.stats.phone>=1 },
  { id:'ph5',  n:'Centralino', d:'Rispondi a 5 telefonate.', c:s=>s.stats.phone>=5 },
  { id:'i6',   n:'Curioso', d:'Trova 6 oggetti personali.', c:s=>s.items.length>=6 },
  { id:'i12',  n:'Sai troppo', d:'Trova tutti gli oggetti personali.', c:s=>s.items.length>=12 },
  { id:'k10',  n:'Contratto rispettato', d:'Completa 10 commesse.', c:s=>s.stats.contracts>=10 },
  { id:'k50',  n:'Dipendente del mese', d:'Completa 50 commesse.', c:s=>s.stats.contracts>=50 },
  { id:'secD', n:'Accesso riservato', d:'Sblocca il Piano 3.', c:s=>s.unlocked.includes(3) },
  { id:'secF', n:'Quinto piano', d:'Sblocca il Piano 5.', c:s=>s.unlocked.includes(5) },
  { id:'file', n:'Declassificato', d:'Leggi tutti i fascicoli riservati.', c:s=>s.files.length>=6 },
  { id:'end',  n:'Non tornare più', d:'Vedi il finale.', c:s=>s.ended },
  { id:'tp4',  n:'Registratore', d:'Trova 4 nastri.', c:s=>(s.tapes||[]).length>=4 },
  { id:'tp16', n:'Tutte le voci', d:'Trova tutti i 16 nastri.', c:s=>(s.tapes||[]).length>=16 },
  { id:'wr5',  n:'Leggere i muri', d:'Trova 5 scritte sui muri.', c:s=>(s.writs||[]).length>=5 },
  { id:'wrA',  n:'Vernice rossa', d:'Trova tutte le scritte sui muri.', c:s=>(s.writs||[]).length>=14 },
  { id:'eg3',  n:'Occhio attento', d:'Fai 3 scoperte nascoste.', c:s=>(s.eggs||[]).length>=3 },
  { id:'egA',  n:'Niente ti sfugge', d:'Fai tutte le scoperte nascoste.', c:s=>(s.eggs||[]).length>=12 },
  { id:'eTrue',n:'Riconoscimento', d:'Vedi il finale vero.', c:s=>(s.endings||[]).includes('vero') },
  { id:'eRes', n:'Lettera di dimissioni', d:'Licenziati a modo tuo.', c:s=>(s.endings||[]).includes('dimissioni') },
  { id:'ePres',n:'La poltrona', d:'Pulisci l\'ufficio del Presidente e siediti.', c:s=>(s.endings||[]).includes('presidente') },
  { id:'safe1',n:'Scassinatore onesto', d:'Apri la prima cassaforte di piano.', c:s=>(s.safes||[]).length>=1 },
  { id:'safeA',n:'Tessera completa', d:'Apri tutte e sei le casseforti di piano.', c:s=>(s.safes||[]).length>=6 },
  { id:'eAll', n:'Fine del contratto', d:'Vedi tutti i finali.', c:s=>(s.endings||[]).length>=4 },
  { id:'it30', n:'Collezionista', d:'Trova 30 oggetti.', c:s=>s.items.length>=30 },
  { id:'it60', n:'Museo dell\'orrore', d:'Trova tutti i 60 oggetti.', c:s=>s.items.length>=60 },
  { id:'rare', n:'Occhio per l\'oro', d:'Trova 3 oggetti rari.', c:s=>s.items.filter(i=>ITEMS[i].r==='rare').length>=3 },
  { id:'curs', n:'Te la sei cercata', d:'Trova 3 oggetti maledetti.', c:s=>s.items.filter(i=>ITEMS[i].r==='cursed').length>=3 },
  { id:'lett', n:'Carta e colla', d:'Ricomponi la lettera di #0031.', c:s=>ITEMS.every((x,i)=>x.r!=='story'||s.items.includes(i)) },
  { id:'cams', n:'Occhi ovunque', d:'Una telecamera vede la bestia.', c:s=>(s.stats.camSpot||0)>=1 },
  { id:'clk', n:'Diagnostica', d:'Trova il menu nascosto del marcatempo.', c:s=>(s.eggs||[]).includes('clock') },
  { id:'help', n:'Spirito di squadra', d:'Libera 3 colleghi intrappolati.', c:s=>(s.stats.helped||0)>=3 },
  { id:'task', n:'Tuttofare', d:'Completa 100 compiti speciali.', c:s=>(s.stats.tasks||0)>=100 },
  { id:'kits', n:'Cassetta completa', d:'Possiedi tutti gli attrezzi.', c:s=>s.up.scraper&&s.up.spray&&s.up.vac },
];

// ===== FASCICOLI RISERVATI (si sbloccano con i crediti) =====
export const FILES = [
  { cost:800, t:'MER-0001 · Atto costitutivo', b:'Meridian Servizi Integrati viene fondata nel 1891 come "Compagnia Meridiana di Approvvigionamento". Oggetto sociale: "fornitura continuativa di nutrimento a un singolo cliente privato". Nessun nome del cliente compare negli atti. Al suo posto, un simbolo disegnato a mano: un cerchio con sette punti.' },
  { cost:6000, t:'MER-0114 · Procedura notturna', b:'1. Il personale di pulizia rimuove i residui del pasto precedente.\n2. Il personale rientra nel locale di servizio. La porta si blocca.\n3. I candidati vengono accompagnati negli uffici.\n4. Il cliente sale dal vano dell\'ascensore di servizio.\n5. Il cliente non entra mai in un ambiente sporco. Non sappiamo perché. Non vogliamo saperlo.' },
  { cost:40000, t:'MER-0377 · Il Commensale', b:'Denominazione interna del cliente: "il Commensale". Altezza stimata 2,7 m. Sette organi visivi. Percepisce lo scorrere del tempo con precisione assoluta: si muove esattamente allo scadere del turno, mai un secondo prima. In 133 anni non ha mai mangiato un addetto alle pulizie entro l\'orario. Mai uno fuori orario è sopravvissuto.' },
  { cost:250000, t:'MER-0890 · Diario del dipendente #0031', b:'Giorno 12. Ho trovato il modo di restare dentro dopo il tempo. Mi sono nascosto nell\'armadio del Piano 2. L\'ho visto mangiare. Non mastica. Assaggia. Sceglie. Ha guardato verso l\'armadio. Ha deciso che non ero pronto.\nGiorno 13. Mi hanno dato il badge di un altro. Dicono che non sono mai esistito.' },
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
  mate:    { name:'Collega intrappolato', base:5, hp:3.4, r:.7, tool:'hand', verb:'SOLLEVA', task:true },
  glass:   { name:'Vetri rotti', base:9, hp:2.2, r:.6, verb:'SPAZZA', task:true },
  ash:     { name:'Cenere', base:13, hp:2.8, r:.75, verb:'RACCOGLI', task:true },
  ceil:    { name:'Macchia sul soffitto', base:20, hp:2.6, r:.6, verb:'STROFINA', task:true },
  scuff:   { name:'Segni di artigli', base:17, hp:3.4, r:.85, verb:'LUCIDA', task:true },
  note:    { name:'Foglietto', base:1, hp:.35, r:.45, tool:'hand', verb:'LEGGI', task:true },
  safe:    { name:'Cassaforte a muro', base:1, hp:.5, r:.5, tool:'hand', verb:'COMBINAZIONE', task:true },
  bucket:  { name:'Secchio con strizzatore', base:0, hp:.45, r:.5, tool:'hand', verb:'SCIACQUA', task:true },
  seat:    { name:'La poltrona del Presidente', base:1, hp:1.2, r:.8, tool:'hand', verb:'SIEDITI', task:true },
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
    body:()=>`Il Piano 1 ospita i colloqui di selezione serali.\n\nI candidati vengono accompagnati negli uffici dopo il suo turno, a porta chiusa. È fondamentale che trovino ambienti puliti e accoglienti: nessun candidato deve sospettare nulla di insolito prima dell'inizio del colloquio.\n\nI candidati non vengono richiamati.` },
  { id:'seen', when:s=>s.glimpsed, from:'Supervisione Notturna', subj:'Segnalazioni visive',
    body:()=>`Alcuni dipendenti riferiscono di aver visto "figure" in fondo ai corridoi.\n\nL'illuminazione di emergenza può generare ombre insolite. Si raccomanda di non fissare le ombre e di non illuminarle direttamente con la torcia.\n\nSe un'ombra si avvicina, si raccomanda di terminare il turno.` },
  { id:'stats', when:s=>s.shifts>=6, from:'Supervisione Notturna', subj:'Statistiche di reparto',
    body:()=>`Tasso medio di sopravviv— di permanenza del personale notturno: 31%.\n\nLei si trova sopra la media. Complimenti.` },
  { id:'cater', when:s=>s.unlocked.includes(2), from:'Amministrazione', subj:'Servizio di ristorazione',
    body:()=>`Per ragioni di bilancio, il servizio di ristorazione notturno è stato esternalizzato a un fornitore storico.\n\nIl fornitore ha esigenze alimentari particolari e non gradisce cibo conservato.\n\nQuesto non modifica le sue mansioni.` },
  { id:'x31b', gl:true, when:s=>s.msgs.includes('x31a') && (s.shifts>=10 || s.deaths>=2), from:'██████ (#0031)', subj:'ascolta',
    body:()=>`ho sentito quelli che gridano dopo la porta. non sono le ventole. hanno dei nomi. una chiamava sua madre.\n\nla porta trema perché ci battono sopra i pugni. vogliono entrare da te.\n\nnon restare oltre il tempo. lui sente il tempo. lui sa quando il tempo finisce prima di noi.` },
  { id:'rd', when:s=>s.unlocked.includes(3), from:'Direzione Tecnica', subj:'Progetto ██████',
    body:()=>`Il Piano 3 è riservato.\n\nEventuali campioni biologici di colore non riconducibile a specie note non devono essere toccati a mani nude. Utilizzare l'attrezzatura in dotazione.\n\nSe un campione si muove, si tratta di un riflesso nervoso. Proseguire con la pulizia.` },
  { id:'client', when:s=>s.unlocked.includes(4), from:'Consiglio di Amministrazione', subj:'Il nostro cliente',
    body:()=>`Il nostro cliente è con noi da prima della fondazione di Meridian.\n\nNon è di qui. Il suo appetito garantisce i nostri contratti; i suoi doni garantiscono la nostra tecnologia.\n\nLei fa parte di qualcosa di molto più grande di un'impresa di pulizie.` },
  { id:'pres1', when:s=>s.unlocked.includes(1), from:'Segreteria del Presidente', subj:'Congratulazioni',
    body:s=>`Gentile Dipendente #${pad(s.emp)},

il Presidente è stato informato del suo trasferimento al primo piano.

Il Presidente segue con attenzione la carriera di ogni addetto alle pulizie. Ogni piano che sale, è un piano più vicino a lui.

La Segreteria` },
  { id:'pres2', when:s=>s.unlocked.includes(2), from:'Segreteria del Presidente', subj:'Il Presidente ha notato il suo lavoro',
    body:()=>`Il Presidente non riceve. Il Presidente non scende.

Il Presidente, però, guarda. Le telecamere di ogni piano finiscono su un solo schermo, all'ultimo piano.

Ci risulta che il Presidente abbia guardato il suo turno di ieri dall'inizio alla fine. È raro.` },
  { id:'pres3', when:s=>s.unlocked.includes(3), from:'██████ (#0031)', gl:true, subj:'ascensore',
    body:()=>`l'ascensore ha sette pulsanti. l'ultimo non ha numero, solo un sole.

ho provato a premerlo. le porte si sono chiuse e non si è mosso. poi dall'altoparlante qualcuno ha respirato.

lui è lassù. lei sale da lui ogni notte. noi puliamo la strada.` },
  { id:'pres4', when:s=>s.unlocked.includes(4), from:'Segreteria del Presidente', subj:'Chiavi',
    body:()=>`Le chiavi dell'ultimo piano non sono duplicate.

Sono custodite dal Presidente in persona, che non le ha mai usate per uscire.

La preghiamo di non fare domande al personale di sicurezza. Non ce n'è.` },
  { id:'pres5', when:s=>s.unlocked.includes(5), from:'Segreteria del Presidente', subj:'Convocazione',
    body:s=>`Gentile Dipendente #${pad(s.emp)},

l'Ufficio del Presidente viene pulito una volta all'anno, la notte del rinnovo del contratto.

Quest'anno l'incarico è stato assegnato a lei.

Riceverà istruzioni. Nel frattempo, continui a salire.` },
  { id:'feed', when:s=>s.unlocked.includes(5), from:'—', subj:'Quinto piano',
    body:()=>`Pochi raggiungono questo livello.\n\nQui non ci sono uffici. Non ce n'è più bisogno.\n\nPulisca in fretta. Quassù ha fame prima: è più vicina a chi la nutre.` },
  { id:'promo', when:s=>s.shifts>=25, from:'Risorse Umane', subj:'Avanzamento di carriera',
    body:s=>`Gentile Dipendente #${pad(s.emp)},\n\nlei è stato selezionato per una valutazione di avanzamento di carriera.\n\nLa valutazione si svolgerà durante un colloquio serale nel Piano 1, dopo l'orario di lavoro. Non serve portare nulla.\n\nCi pensiamo noi a tutto.` },
  { id:'x31c', gl:true, end:true, when:s=>s.items.filter(i=>i<12).length>=12, from:'██████ (#0031)', subj:'adesso lo sai',
    body:()=>`hai trovato tutto quello che ho nascosto.\n\nnon possiamo ucciderlo. nessuno ci è riuscito. ma mangia solo se qualcuno pulisce: nessun candidato entra in un ufficio sporco.\n\nse il custode non torna, la porta non si apre più.\n\noppure si apre lo stesso. non lo so. io non sono tornato a vedere.` },
  { id:'safe1', when:s=>(s.safes||[]).length>=1, from:'Sicurezza Meridian', subj:'Cassaforte manomessa',
    body:s=>`Gentile Dipendente #${pad(s.emp)},\n\nil sistema ha registrato l'apertura di una cassaforte di piano durante il suo turno.\n\nLe casseforti di piano contengono documenti della Direzione e un frammento della tessera d'accesso all'ultimo piano. Il Presidente ha voluto che fossero sei, una per piano, e che le combinazioni fossero scritte da qualche parte negli uffici. "Chi sale deve meritarselo."\n\nNon è prevista alcuna sanzione. È previsto che lei continui.` },
  { id:'pres6', when:s=>(s.safes||[]).length>=6, from:'Segreteria del Presidente', subj:'Pulizia annuale',
    body:s=>`Gentile Dipendente #${pad(s.emp)},\n\nla tessera è completa. La pulizia annuale dell'Ufficio del Presidente è fissata per il suo prossimo turno, quando vorrà.\n\nL'ascensore la porterà al Piano 6: il pulsante col sole adesso risponde.\n\nIl Presidente la aspetta da molto tempo. Pulisca bene. Poi si accomodi.` },
  { id:'tape1', when:s=>(s.tapes||[]).length>=1, from:'Archivio Meridian', subj:'Supporti magnetici non autorizzati',
    body:s=>`Gentile Dipendente #${pad(s.emp)},\n\nci risulta che lei abbia prelevato un nastro magnetico dagli uffici.\n\nI nastri sono proprietà aziendale. Ascoltarli non rientra nelle sue mansioni.\n\nLi archivi e dimentichi il contenuto.` },
  { id:'writ', when:s=>(s.writs||[]).length>=2, from:'Manutenzione', subj:'Vandalismo',
    body:()=>`Sono state segnalate scritte sui muri degli uffici.\n\nLa vernice rossa non è in dotazione al personale delle pulizie. Non sappiamo da dove provenga.\n\nNon è necessario rimuoverle. Si rimuovono da sole entro il turno successivo.` },
  { id:'night5', when:s=>s.shifts>=5, from:'Supervisione Notturna', subj:'Variazione del protocollo',
    body:()=>`A partire da questa settimana il cliente potrà muoversi negli uffici anche durante l'orario di pulizia.\n\nSe il TRACK-7 segnala movimento, resti immobile. Non corra. Non illumini.\n\nLe ricordiamo che il cliente non distingue tra personale e residui.` },
  { id:'x31d', gl:true, when:s=>(s.tapes||[]).length>=8, from:'██████ (#0031)', subj:'i nastri',
    body:()=>`li hai trovati. metà.\n\nnon li ho lasciati io, non tutti. alcuni li ha lasciati lei. vuole che qualcuno ascolti.\n\ncerca gli altri ai piani più in alto. quando li avrai tutti, non scappare la prossima volta che resti fuori.` },
  { id:'ego', when:s=>s.deaths>=3, from:'Ufficio Personale', subj:'Il suo fascicolo',
    body:s=>`Gentile Dipendente #${pad(s.emp)},\n\ncon la presente la informiamo che il suo predecessore #${pad(s.emp-1)} ha lasciato effetti personali nell'armadietto.\n\nPuò tenerli. Erano della sua taglia.` },
  { id:'sup', when:s=>(s.tapes||[]).includes(8), from:'Supervisione Notturna', subj:'Precisazione',
    body:()=>`La Supervisione Notturna è presidiata ventiquattro ore su ventiquattro da personale qualificato.\n\nLa Supervisione Notturna è presidiata ventiquattro ore su ventiquattro da personale qualificato.\n\nLa Supervisione Notturna è presidiata ventiquattro ore su ventiquattro da personale` },
  { id:'lettera', gl:true, when:s=>ITEMS.every((x,i)=>x.r!=='story'||s.items.includes(i)), from:'Archivio Meridian · ricomposizione', subj:'Lettera di #0031 (completa)',
    body:()=>`Hai rimesso insieme tutti e sei i pezzi. Letta di fila, la lettera dice una cosa sola, ripetuta in fondo a ogni pagina con una grafia sempre più tremante:

NON SCAPPARE QUANDO TI PRENDE.

Sotto, a matita, qualcuno ha aggiunto: "servono anche i nastri. tutti. e i fascicoli. altrimenti non ti riconosce."` },
  { id:'curse', when:s=>ITEMS.some((x,i)=>x.r==='cursed'&&s.items.includes(i)), from:'Supervisione Notturna', subj:'Oggetti non conformi',
    body:()=>`Ci risulta che lei abbia prelevato dagli uffici un oggetto classificato come NON CONFORME.

Gli oggetti non conformi attirano il cliente. Il cliente non distingue tra l'oggetto e chi lo trasporta.

La invitiamo a non ripetere l'esperienza. Il compenso extra è già stato accreditato.` },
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

  // ===== COLLEZIONE: SETTORE A — AMMINISTRAZIONE =====
  { s:0, k:'obj', o:'pen', name:'Penna stilografica', d:()=>'Inchiostro rosso scuro. Non è inchiostro. Sul cappuccio: "Premio fedeltà · 25 anni".' },
  { s:0, k:'photo', name:'Foto sulla scrivania', d:()=>'Una famiglia al mare. Il padre ha il volto coperto da un post-it: "SOSTITUITO".' },
  { s:0, k:'doc', name:'Promemoria interno', d:()=>'"Le pratiche dei candidati serali vanno archiviate SENZA protocollo. Grazie. — La Direzione"' },
  { s:0, k:'obj', o:'glasses', name:'Occhiali da lettura', d:()=>'Una lente è incrinata a raggiera. Dentro la crepa, qualcosa di secco e scuro.' },
  { s:0, k:'obj', o:'key', r:'rare', name:'Chiave d\'ottone n.7', d:()=>'Una targhetta: "Archivio del quarto piano, porta 7". Il Piano 4 ha solo sei porte.' },
  { s:0, k:'doc', r:'story', part:0, name:'Lettera strappata (1/6)', d:s=>`"Caro chiunque tu sia, se leggi vuol dire che hai il mio vecchio carrello. Mi chiamo come te, più o meno. Avevo il numero #00${String(s.emp-16).padStart(2,'0')}…"` },
  { s:0, k:'obj', o:'tag', name:'Targhetta "Ufficio 12"', d:()=>'Svitata a forza. Sul retro, graffiato con un\'unghia: "12 entrano, 11 escono".' },
  { s:0, k:'obj', o:'toy', r:'cursed', name:'Pupazzo di stoffa', d:()=>'Un orsetto. Profuma ancora di bambino. Da quando l\'hai raccolto, qualcosa ti segue più da vicino.' },
  // ===== COLLEZIONE: SETTORE B — RISORSE UMANE =====
  { s:1, k:'doc', name:'Modulo di valutazione', d:()=>'Candidato: "idoneo". Peso: 78 kg. Gruppo sanguigno: 0+. Note: "Adatto. Cucina bene."' },
  { s:1, k:'obj', o:'watch', name:'Orologio da polso fermo', d:()=>'Fermo alle 22:07. Il cinturino è stato tagliato, non slacciato.' },
  { s:1, k:'photo', name:'Foto del colloquio', d:()=>'Una sala colloqui vuota. Sulla sedia del candidato, un\'ombra che non ha nessuno sopra.' },
  { s:1, k:'obj', o:'lighter', name:'Accendino inciso', d:()=>'"Per Gianni, che non fuma più." Si accende al primo colpo. La fiamma è verde.' },
  { s:1, k:'doc', r:'story', part:1, name:'Lettera strappata (2/6)', d:()=>'"…al colloquio mi hanno chiesto se avevo famiglia. Ho detto di no. Era la risposta giusta, me ne sono accorto dopo. Chi ha famiglia viene cercato."' },
  { s:1, k:'card', name:'Biglietto da visita', d:()=>'"Dott.ssa R. Valli · Selezione del Personale". Il numero di telefono è il tuo.' },
  { s:1, k:'obj', o:'ring', r:'rare', name:'Anello con sigillo', d:()=>'Un sole con sette raggi. Lo stesso simbolo sul contratto del 1891.' },
  { s:1, k:'obj', o:'tooth', r:'cursed', name:'Denti da latte', d:()=>'In una scatolina da gioielli. Sono dodici. Ne mancano otto. Mentre li tieni in mano, senti masticare nelle pareti.' },
  // ===== COLLEZIONE: SETTORE C — CONTABILITÀ =====
  { s:2, k:'doc', name:'Fattura n. 0047', d:s=>`"Fornitura: 1 unità. Descrizione: addetto pulizie, turno notturno. Importo: saldato." La data è domani. Il numero è il tuo: #${String(s.emp).padStart(4,'0')}.` },
  { s:2, k:'obj', o:'calc', name:'Calcolatrice a nastro', d:()=>'Il rotolo stampa sempre lo stesso totale: 6–9. Anche da spenta.' },
  { s:2, k:'doc', name:'Bilancio trimestrale', d:()=>'Voce di spesa: "candeggina, 4.000 litri". Voce di spesa: "personale, sostituzione". Voce di entrata: "il Committente è soddisfatto".' },
  { s:2, k:'photo', name:'Foto aziendale 1974', d:()=>'Trenta impiegati sorridenti. Dietro di loro, nel vano della porta, una forma alta e magra con troppe articolazioni.' },
  { s:2, k:'doc', r:'story', part:2, name:'Lettera strappata (3/6)', d:()=>'"…ho iniziato a contare i cartellini. Ogni sera ce n\'è uno in più nella rastrelliera dei cessati. Ogni mattina uno nuovo in quella dei dipendenti."' },
  { s:2, k:'obj', o:'stamp', name:'Timbro "ANNULLATO"', d:()=>'Il tampone è ancora umido. Su un foglio lì vicino hanno timbrato una foto tessera, venti volte.' },
  { s:2, k:'obj', o:'coin', r:'rare', name:'Moneta d\'oro del 1891', d:()=>'Da un lato un sole a sette raggi. Dall\'altro una bocca aperta.' },
  { s:2, k:'obj', o:'hand', r:'cursed', name:'Mano di manichino', d:()=>'Plastica. Sotto le unghie finte, unghie vere. È calda. Da quando ce l\'hai, le luci intorno a te tremano.' },
  // ===== COLLEZIONE: SETTORE D — RICERCA E SVILUPPO =====
  { s:3, k:'obj', o:'vial', name:'Fiala campione #12', d:()=>'Liquido ambrato con qualcosa che nuota. Quando la guardi, smette di nuotare e ti guarda.' },
  { s:3, k:'doc', name:'Diario di laboratorio', d:()=>'"Giorno 40. Il soggetto ha imparato il nome del tecnico. Giorno 41. Il tecnico non si è presentato. Giorno 42. Il soggetto pronuncia il nome con la sua voce."' },
  { s:3, k:'obj', o:'scalpel', name:'Bisturi spezzato', d:()=>'La lama è spezzata a metà. L\'altra metà è dentro qualcosa, da qualche parte.' },
  { s:3, k:'photo', name:'Radiografia', d:()=>'Una cassa toracica umana. Dentro, raggomitolata, un\'altra cassa toracica, più piccola.' },
  { s:3, k:'doc', r:'story', part:3, name:'Lettera strappata (4/6)', d:()=>'"…le uova non sono sue. Sono nostre. Quello che depone è quello che resta di noi, e lo depone dove lavoriamo, perché è l\'ultimo posto che ricordiamo."' },
  { s:3, k:'obj', o:'tag', name:'Cartellino da gabbia', d:()=>'"Esemplare 0. Origine: sconosciuta. Dieta: non specificata. NON NUTRIRE A MANO."' },
  { s:3, k:'obj', o:'eye', r:'rare', name:'Occhio di vetro', d:()=>'Iride gialla, pupilla orizzontale. Ha sette sfumature diverse. È stato fatto su misura.' },
  { s:3, k:'obj', o:'vial', r:'cursed', name:'Siero etichettato "RICHIAMO"', d:()=>'Il tappo si è allentato. L\'odore è dolce. Lei lo sente da molto lontano.' },
  // ===== COLLEZIONE: PIANO 4 — ARCHIVIO RISERVATO =====
  { s:4, k:'doc', name:'Registro delle consegne 1952', d:()=>'Colonne di nomi. Accanto a ogni nome: un orario, sempre tra le 22:00 e le 22:15. Accanto a ogni orario: "consumato".' },
  { s:4, k:'obj', o:'tape', name:'Bobina senza etichetta', d:()=>'Troppo vecchia per il registratore. Se la avvicini all\'orecchio senti, debolissimo, il rumore di un mocio.' },
  { s:4, k:'photo', name:'Foto del cantiere 1891', d:()=>'Operai in posa davanti a uno scavo. Al centro dello scavo, qualcosa di pallido e enorme che dorme.' },
  { s:4, k:'obj', o:'key', name:'Mazzo di chiavi', d:()=>'Trentuno chiavi. Su ciascuna, inciso, un numero di dipendente. Una è la tua. È consumata.' },
  { s:4, k:'doc', r:'story', part:4, name:'Lettera strappata (5/6)', d:()=>'"…la Compagnia non la tiene prigioniera. È lei che tiene prigioniera la Compagnia. Finché qualcuno pulisce, lei resta. Finché resta, la Compagnia esiste."' },
  { s:4, k:'obj', o:'lamp', name:'Lanterna a petrolio', d:()=>'Ancora tiepida. Qualcuno è stato quaggiù prima di te, senza torcia, molto tempo fa.' },
  { s:4, k:'obj', o:'ring', r:'rare', name:'Fede di #0001', d:()=>'Incisione: "per sempre, 1891". Sul metallo, gli stessi segni di denti della fede nuziale del Piano 1.' },
  { s:4, k:'doc', r:'cursed', name:'Atto di vendita dell\'anima', d:()=>'Non c\'è scritto anima. C\'è scritto "turno". C\'è la tua firma. Non ricordi di averla messa. Lei ricorda.' },
  // ===== COLLEZIONE: PIANO 5 — VIVAIO =====
  { s:5, k:'obj', o:'tooth', name:'Dente da latte gigante', d:()=>'Lungo come un avambraccio. Lo ha perso crescendo. Sta ancora crescendo.' },
  { s:5, k:'obj', o:'badge', name:'Badge fuso', d:()=>'La plastica si è sciolta con l\'acido. Si leggono solo le ultime due cifre del numero. Sono le tue.' },
  { s:5, k:'photo', name:'Foto di gruppo del personale', d:s=>`Tutti i dipendenti delle pulizie dal 1891 a oggi, in fila. L'ultimo in fondo a destra ha la tua faccia, e il numero #${String(s.emp+1).padStart(4,'0')}.` },
  { s:5, k:'obj', o:'heart', name:'Cuore di cera', d:()=>'Un ex voto. Dentro, al posto dello stoppino, un cartellino arrotolato.' },
  { s:5, k:'doc', r:'story', part:5, name:'Lettera strappata (6/6)', d:()=>'"…quindi non scappare. Quando ti prenderà, guardala. Se ti riconosce, sei uno di noi. Se sei uno di noi, puoi uscire. — #0031, e tutti gli altri"' },
  { s:5, k:'obj', o:'bell', name:'Campanello da tavola', d:()=>'Uno di quelli da reception. Se lo suoni, da qualche parte sotto i tuoi piedi qualcosa si alza.' },
  { s:5, k:'obj', o:'eye', r:'rare', name:'Settimo occhio', d:()=>'Grande come un pugno, chiuso. Per un attimo, mentre lo tieni, si apre. Dentro c\'è un ufficio, e tu lo stai pulendo.' },
  { s:5, k:'obj', o:'heart', r:'cursed', name:'Cuore che batte', d:()=>'Non è di cera. È il tuo ritmo. Ogni volta che acceleri, accelera anche lui. E lei lo sente.' },
];

export function pad(n){ return String(n).padStart(4,'0'); }

// ===== CASSEFORTI DI PIANO: indizio della combinazione e documento custodito =====
export const SAFES = [
  { clue:['BADGE VISITATORE', c=>`Ospite: ██████\nAccompagnato da: Presidenza\nOrario di uscita: — non registrato —\n\n(sul retro, a penna)\nla cassaforte della reception: ${c}`],
    doc:['VERBALE DI ASSUNZIONE N. 1', `Primo addetto alle pulizie del Palazzo Meridian.\nAssunto dal Presidente in persona, la notte dell'inaugurazione.\n\nNote: il candidato ha chiesto perché l'ufficio di sopra non ha finestre. Il Presidente ha risposto che non gli servono: "da lassù vedo tutto lo stesso".`] },
  { clue:['CURRICULUM — CANDIDATO', c=>`Esperienze: nessuna.\nDisponibilità: serale.\nNumero di matricola provvisorio: ${c}\n\n(timbro rosso) SELEZIONATO — PIANO 1 — COLLOQUIO SERALE`],
    doc:['CRITERI DI SELEZIONE', `I candidati vengono scelti tra chi non ha nessuno che li cerchi.\n\nIl colloquio serale non ha domande. Il cliente sceglie da solo.\n\nNota a margine, firmata P.: "chi pulisce dopo non deve sapere. Chi sale abbastanza, lo saprà comunque."`] },
  { clue:['SCONTRINO CALCOLATRICE', c=>`  4.200,00 +\n 11.800,00 +\n    ███,██ -\n-----------\n   TOTALE ${c}\n\n(scritto sotto) non è un totale. è la cassaforte.`],
    doc:['BILANCIO RISERVATO', `Voce di spesa principale: "personale di pulizia — sostituzioni".\nSostituzioni nell'anno: 312.\nCosto medio di una sostituzione: zero.\n\nEntrate dal cliente: incalcolabili. Brevetti, contratti, salute del Presidente.\nIl Presidente compie 140 anni a marzo.`] },
  { clue:['LAVAGNA DEL LABORATORIO', c=>`ESPERIMENTO 7 — innesto\nreazione: POSITIVA\nsoggetto: P.\n\ncodice armadio campioni: ${c}\n(cancellare a fine turno!!)`],
    doc:['PROGETTO INNESTO', `Il tessuto del cliente si lega a quello umano senza rigetto.\n\nSoggetto P.: innesto completato. Il soggetto non invecchia più. Il soggetto non dorme più. Il soggetto non lascia più l'ultimo piano.\n\nControindicazioni: il cliente ha bisogno di qualcuno che lo nutra. E qualcuno che lo guardi.`] },
  { clue:['ETICHETTA DI FALDONE', c=>`ARCHIVIO RISERVATO\nScaffale 9 — Fascicoli personale cessato\nda #0001 a #${c}\n\n(a matita) è anche la combinazione. nessuno controlla.`],
    doc:['FASCICOLO #0001', `Nome: ██████. Primo addetto. Cessato: mai.\n\nIl fascicolo non ha data di fine rapporto. Allegata una sola foto: un uomo in tuta, seduto su una poltrona di pelle, davanti a un muro di monitor.\n\nSul retro: "il contratto si rinnova. sempre con chi pulisce l'ufficio."`] },
  { clue:['GRAFFI SULLA GABBIA', c=>`Qualcuno, con le unghie, ha inciso dei numeri sul metallo. Sotto i numeri c'è un nome, cancellato.\n\n${c.split('').join(' ')}\n\nE una parola: SOPRA.`],
    doc:['ULTIMA PAGINA DEL DIARIO DI P.', `Sono stanco. Centoquaranta anni sono tanti anche per lei.\n\nHo bisogno di qualcuno che prenda il mio posto. Qualcuno che abbia pulito ogni piano. Che sappia cosa c'è sotto ogni macchia. Che non sia scappato.\n\nQuando arriverai, l'ufficio sarà sporco. Puliscilo. Poi siediti. Lei ti riconoscerà.`] },
];
