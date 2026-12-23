"""Fills in the FACTS line of songs.js from the charts."""
import json,re,numpy as np
IA='https://archive.org/details/';OGA='https://opengameart.org/content/';C='https://commons.wikimedia.org/wiki/File:'
HM,RD,PA,HW,RB='LoyaltyFreakMusicHYPERMETAL2017122060804395 LoyaltyFreakMusicROBOTDANCE2017113032423755 LoyaltyFreakMusicPOSITIVEATTITUDE20170920175908839 LoyaltyFreakMusic-WitchyBattySpookyHalloweenInSeptember LoyaltyFreakMusic-INSTRUMENTALRBBEATSTOSINGORRAPON'.split()
K='komiku-incredible-kart-game';G='Komiku-the-girl-with-the-baseball-bat'
SRC=dict(bossa=OGA+'bossa-nova',partysector=OGA+'party-sector',moonlight=OGA+'cyberpunk-moonlight-sonata',tiki=OGA+'enchanted-tiki-86',battletheme=OGA+'battle-theme-a',therush=OGA+'the-rush',winningrace=OGA+'winning-the-race',spaghetti=OGA+'spaghetti-western',jazzyblues=OGA+'jazzy-blues',applecider=OGA+'apple-cider',twoleftsocks=OGA+'two-left-socks',raspberryjam=OGA+'raspberry-jam',megasong=OGA+'megasong',cantstop=OGA+'cant-stop-waiting',gonefishin=OGA+'gone-fishin',bossmetal=OGA+'boss-battle-6-metal-alternate',betterfuture=OGA+'fight-for-better-future-rockmetal',summersunday=OGA+'summer-sunday',retrolevel1=OGA+'5-chiptunes-action',retrolevel2=OGA+'5-chiptunes-action',
 metalcircuit=IA+K,anarchobliss=IA+PA,icecream=IA+PA,afterparty=IA+RD,alljumpy=IA+'komiku-animal-summer-music-camp',awake=OGA+'awake-megawall-10',meowsic=IA+'Komiku-Poupis_incredible_adventures',catcity=IA+'Komiku-Poupis_incredible_adventures',pirates=IA+'Komikuitstimeforadventure',
 swinglow=C+'Swing_Low_-_Wild_Blue_Country_-_United_States_Air_Force_Academy_Band.mp3',thunder=C+'%22Thunder_and_Blazes%22_performed_by_the_United_States_Marine_Band.opus',starsstripes=C+'The_Stars_and_Stripes_Forever_(1997)_-_Concert_Band_-_United_States_Air_Force_Band.mp3',toreador=C+'%22Votre_Toast%22_from_Carmen_-_Singing_Sergeants_-_United_States_Air_Force_Band.mp3',hungarian=C+'Hungarian_Dance_No._1_-_Strolling_Strings_-_United_States_Air_Force_Band.mp3',
 surf=IA+HW,monsterparade=IA+HW,megametal=IA+HM,hightech=IA+RD,picnic=IA+PA,dirtyshoes=IA+RB,summerpride=IA+RB,punk=IA+K,rocknroll=IA+K,bossfight=IA+K,flamenco=IA+K,country=IA+K,
 bleu=IA+'Komikuitstimeforadventure',bearingwall=IA+'Komiku-Its_Time_For_Adventure_Vol4',carchase=IA+G,bullies=IA+G,dancetogether=IA+'Komiku-HeliceAwesomeDanceAdventure',
 midnight=OGA+'midnight-cruiser',rhythmfactory=OGA+'rhythm-factory',funkedup=OGA+'funked-up',actiontrack=OGA+'action-track',
 entertainer=C+'Scott_Joplin_-_04_-_The_Entertainer_1902_piano_roll.mp3',mapleleaf=C+'Maple_Leaf_Rag_-_Strolling_Strings_-_United_States_Air_Force_Band.mp3',tigerrag=C+'Tiger_Rag_-_Dixie_Players_-_United_States_Air_Force_Heritage_of_America_Band.mp3',
 mountainking=C+'Musopen_-_In_the_Hall_Of_The_Mountain_King.ogg',bumblebee=C+'Flight_of_the_Bumblebee_-_Concert_Band_-_United_States_Air_Force_Band_of_the_Rockies.mp3')
s=open('songs.js').read();F={}
for i in re.findall(r"id: '(\w+)'",s):
    c=json.load(open(f'songs/{i}.json'));b=c['beats'];T=lambda p:np.interp(p,range(len(b)),b);lv={}
    for d,t in(('easy',1),('normal',2),('hard',3)):
        x=np.array([T(n[0]) for n in c['notes'] if n[3]<=t]);w=[((x>=q)&(x<q+8)).sum()/8 for q in np.arange(b[0],b[-1]-8,2)];lv[d]=int(np.clip(round((np.percentile(w,85)-.7)*1.9),1,10))
    e=[int(z) for z in c['energy']];n=44;sh=''.join(str(round(np.mean(e[int(k*len(e)/n):max(int(k*len(e)/n)+1,int((k+1)*len(e)/n))]))) for k in range(n))
    F[i]=dict(bpm=c['bpm'],length=round(c['dur']),level=lv,preview=c['preview'],shape=sh,**{'from':SRC[i]})
s=re.sub(r'/\*FACTS\*/.*?/\*END\*/',lambda m:'/*FACTS*/const FACTS = {\n'+',\n'.join(f"  {k}: {json.dumps(v,separators=(',',':'))}" for k,v in F.items())+'\n};/*END*/',s,flags=re.S);open('songs.js','w').write(s)
print({k:(tuple(v['level'].values()),v['length']) for k,v in F.items()})
