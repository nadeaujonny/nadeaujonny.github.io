// The setlist. Every recording here is CC0 or public domain; sources are in CREDITS.md.
// `venue` picks the stadium from venues.js. bpm, length and level are filled in by tools/setlist.py.
const LFM = 'Loyalty Freak Music', KOMIKU = 'Komiku';
const SETLIST = [
  { name: 'Guitars', songs: [
    { id: 'surf',          title: 'Ghost Surf Rock',        by: LFM,    style: 'Surf rock',   venue: 'harbour' },
    { id: 'punk',          title: 'Punk Rock Circuit',      by: KOMIKU, style: 'Punk',        venue: 'cinder' },
    { id: 'rocknroll',     title: 'Rock\u2019n Roll Circuit', by: KOMIKU, style: 'Rock and roll', venue: 'sunday' },
    { id: 'megametal',     title: 'Mega Metal',             by: LFM,    style: 'Metal',       venue: 'night' },
    { id: 'bossfight',     title: 'Boss Fight Circuit',     by: KOMIKU, style: 'Game rock',   venue: 'dusk' },
    { id: 'actiontrack',   title: 'Action Track',           by: 'LushoGames', style: 'Funk rock', venue: 'desert' },
  ] },
  { name: 'Road trip', songs: [
    { id: 'flamenco',      title: 'Flamenco Circuit',       by: KOMIKU, style: 'Flamenco',    venue: 'desert' },
    { id: 'country',       title: 'Country Circuit',        by: KOMIKU, style: 'Country',     venue: 'sunday' },
    { id: 'dirtyshoes',    title: 'Dirty Shoes Blues',      by: LFM,    style: 'Blues',       venue: 'cinder' },
    { id: 'funkedup',      title: 'Funked Up',              by: 'Joth', style: 'Funk',        venue: 'orchard' },
    { id: 'midnight',      title: 'Midnight Cruiser',       by: 'Zane Little Music', style: 'Jazz fusion', venue: 'night' },
    { id: 'rhythmfactory', title: 'Rhythm Factory',         by: 'Zane Little Music', style: 'Jazz fusion', venue: 'dusk' },
    { id: 'summerpride',   title: 'Summer Pride',           by: LFM,    style: 'R&B',         venue: 'orchard' },
  ] },
  { name: 'Dance floor', songs: [
    { id: 'hightech',      title: 'High Technologic Beat Explosion', by: LFM, style: 'Electro', venue: 'night' },
    { id: 'picnic',        title: 'Go to the Picnic',       by: LFM,    style: 'Pop',         venue: 'sunday' },
    { id: 'dancetogether', title: 'We Have to Dance Together', by: KOMIKU, style: 'Disco',    venue: 'orchard' },
    { id: 'monsterparade', title: 'Monster Parade',         by: LFM,    style: 'Halloween',   venue: 'dusk' },
  ] },
  { name: 'Adventure', songs: [
    { id: 'bleu',          title: 'Bleu',                   by: KOMIKU, style: 'Soundtrack',  venue: 'harbour' },
    { id: 'bearingwall',   title: 'Run! That Boss Was a Bearing Wall', by: KOMIKU, style: 'Soundtrack', venue: 'dusk' },
    { id: 'carchase',      title: 'Car Chasing, Pew Pew',   by: KOMIKU, style: 'Soundtrack',  venue: 'night' },
    { id: 'bullies',       title: 'Kicking Bullies',        by: KOMIKU, style: 'Soundtrack',  venue: 'cinder' },
  ] },
  { name: 'Old standards', songs: [
    { id: 'entertainer',   title: 'The Entertainer',        by: 'Scott Joplin, piano roll', style: 'Ragtime', venue: 'sunday' },
    { id: 'mapleleaf',     title: 'Maple Leaf Rag',         by: 'US Air Force Strolling Strings', style: 'Ragtime', venue: 'orchard' },
    { id: 'tigerrag',      title: 'Tiger Rag',              by: 'US Air Force Dixie Players', style: 'Dixieland', venue: 'harbour' },
    { id: 'mountainking',  title: 'In the Hall of the Mountain King', by: 'Musopen Symphony', style: 'Grieg', venue: 'alpine' },
    { id: 'bumblebee',     title: 'Flight of the Bumblebee', by: 'US Air Force Band of the Rockies', style: 'Rimsky-Korsakov', venue: 'alpine' },
  ] },
];
/*FACTS*/const FACTS = {
  surf: {"bpm":180.0,"length":151,"level":{"easy":2,"normal":3,"hard":7},"preview":34.16,"shape":"66687877788888888888887877777788889988888888","from":"https://archive.org/details/LoyaltyFreakMusic-WitchyBattySpookyHalloweenInSeptember"},
  punk: {"bpm":150.0,"length":154,"level":{"easy":1,"normal":3,"hard":7},"preview":65.6,"shape":"56888888878888888889997777887777777988789987","from":"https://archive.org/details/komiku-incredible-kart-game"},
  rocknroll: {"bpm":125.0,"length":92,"level":{"easy":2,"normal":4,"hard":7},"preview":34.56,"shape":"96676786777766777877888867677777767677888789","from":"https://archive.org/details/komiku-incredible-kart-game"},
  megametal: {"bpm":95.0,"length":142,"level":{"easy":2,"normal":4,"hard":7},"preview":96.52,"shape":"88767777776777877776777777777899898888888888","from":"https://archive.org/details/LoyaltyFreakMusicHYPERMETAL2017122060804395"},
  bossfight: {"bpm":92.5,"length":147,"level":{"easy":2,"normal":4,"hard":7},"preview":51.08,"shape":"77767877886786899987787786676876666777677766","from":"https://archive.org/details/komiku-incredible-kart-game"},
  actiontrack: {"bpm":114.0,"length":139,"level":{"easy":2,"normal":4,"hard":7},"preview":116.63,"shape":"64555465664565626454645456346487777867887751","from":"https://opengameart.org/content/action-track"},
  flamenco: {"bpm":130.0,"length":118,"level":{"easy":2,"normal":4,"hard":7},"preview":36.92,"shape":"66777776666766878876656767776665665577788565","from":"https://archive.org/details/komiku-incredible-kart-game"},
  country: {"bpm":150.0,"length":102,"level":{"easy":1,"normal":4,"hard":7},"preview":67.19,"shape":"76666687888887777766668767767788887667785566","from":"https://archive.org/details/komiku-incredible-kart-game"},
  dirtyshoes: {"bpm":130.0,"length":149,"level":{"easy":2,"normal":3,"hard":4},"preview":89.53,"shape":"66666676766566688867667565888887878666666665","from":"https://archive.org/details/LoyaltyFreakMusic-INSTRUMENTALRBBEATSTOSINGORRAPON"},
  funkedup: {"bpm":174.0,"length":66,"level":{"easy":2,"normal":3,"hard":7},"preview":19.41,"shape":"56666887778787776687765657756664666366457766","from":"https://opengameart.org/content/funked-up"},
  midnight: {"bpm":101.0,"length":144,"level":{"easy":2,"normal":4,"hard":8},"preview":124.18,"shape":"76766766876776678676767566667666666667777574","from":"https://opengameart.org/content/midnight-cruiser"},
  rhythmfactory: {"bpm":96.0,"length":141,"level":{"easy":2,"normal":4,"hard":7},"preview":115.52,"shape":"23246656676677778886666668888663377687678662","from":"https://opengameart.org/content/rhythm-factory"},
  summerpride: {"bpm":170.0,"length":148,"level":{"easy":2,"normal":3,"hard":7},"preview":125.29,"shape":"34424416666677777777778787777767887888887788","from":"https://archive.org/details/LoyaltyFreakMusic-INSTRUMENTALRBBEATSTOSINGORRAPON"},
  hightech: {"bpm":140.0,"length":138,"level":{"easy":2,"normal":4,"hard":6},"preview":108.43,"shape":"23344445566555655767666766777786677777776776","from":"https://archive.org/details/LoyaltyFreakMusicROBOTDANCE2017113032423755"},
  picnic: {"bpm":140.0,"length":138,"level":{"easy":2,"normal":3,"hard":5},"preview":71.14,"shape":"66767766866676667655667777777577687356777667","from":"https://archive.org/details/LoyaltyFreakMusicPOSITIVEATTITUDE20170920175908839"},
  dancetogether: {"bpm":150.0,"length":138,"level":{"easy":1,"normal":3,"hard":7},"preview":122.4,"shape":"67777787788878888887788888855688888768899896","from":"https://archive.org/details/Komiku-HeliceAwesomeDanceAdventure"},
  monsterparade: {"bpm":140.0,"length":110,"level":{"easy":2,"normal":4,"hard":7},"preview":78.85,"shape":"66667667777666688888888888876778777777787787","from":"https://archive.org/details/LoyaltyFreakMusic-WitchyBattySpookyHalloweenInSeptember"},
  bleu: {"bpm":129.2,"length":150,"level":{"easy":2,"normal":3,"hard":7},"preview":114.4,"shape":"57564355655546665566676566655423453656354555","from":"https://archive.org/details/Komikuitstimeforadventure"},
  bearingwall: {"bpm":180.0,"length":150,"level":{"easy":2,"normal":4,"hard":7},"preview":121.33,"shape":"44766787887787888878788778756566677877887887","from":"https://archive.org/details/Komiku-Its_Time_For_Adventure_Vol4"},
  carchase: {"bpm":140.0,"length":124,"level":{"easy":2,"normal":4,"hard":8},"preview":48.85,"shape":"88888888898888888888888887877778778888888886","from":"https://archive.org/details/Komiku-the-girl-with-the-baseball-bat"},
  bullies: {"bpm":120.0,"length":129,"level":{"easy":2,"normal":4,"hard":7},"preview":80.0,"shape":"77877787787777778878787778788767776676644444","from":"https://archive.org/details/Komiku-the-girl-with-the-baseball-bat"},
  entertainer: {"bpm":145.58,"length":151,"level":{"easy":2,"normal":3,"hard":7},"preview":64.35,"shape":"22263726652526266887756433565541232252625551","from":"https://commons.wikimedia.org/wiki/File:Scott_Joplin_-_04_-_The_Entertainer_1902_piano_roll.mp3"},
  mapleleaf: {"bpm":166.71,"length":124,"level":{"easy":2,"normal":3,"hard":7},"preview":108.69,"shape":"33454468675554777777523778877224454444456664","from":"https://commons.wikimedia.org/wiki/File:Maple_Leaf_Rag_-_Strolling_Strings_-_United_States_Air_Force_Band.mp3"},
  tigerrag: {"bpm":143.55,"length":131,"level":{"easy":2,"normal":3,"hard":7},"preview":113.5,"shape":"66677777665665654544455765657676866556788583","from":"https://commons.wikimedia.org/wiki/File:Tiger_Rag_-_Dixie_Players_-_United_States_Air_Force_Heritage_of_America_Band.mp3"},
  mountainking: {"bpm":107.67,"length":154,"level":{"easy":2,"normal":2,"hard":5},"preview":102.33,"shape":"10111111111111111112112222233234868988876464","from":"https://commons.wikimedia.org/wiki/File:Musopen_-_In_the_Hall_Of_The_Mountain_King.ogg"},
  bumblebee: {"bpm":161.5,"length":78,"level":{"easy":1,"normal":4,"hard":7},"preview":26.55,"shape":"86566665664673368676866767666655565666755572","from":"https://commons.wikimedia.org/wiki/File:Flight_of_the_Bumblebee_-_Concert_Band_-_United_States_Air_Force_Band_of_the_Rockies.mp3"}
};/*END*/
