// heritage.zh-Hant.ts — 頁面用到的館藏影像。圖說只寫館方或圖檔頁載明的事實；
// 不是巴利經文寫本的（漢譯、戒律、佛塔浮雕）要直接寫明是什麼。
export interface HeritageImage {
  src: string;
  width: number;
  height: number;
  alt: string;
  /** 圖旁的短圖說 */
  caption: string;
  /** 「圖片出處」裡的完整說明 */
  detail: string;
  /** 來源與授權（顯示文字） */
  credit: string;
  url: string;
  /** 手機窄條與裁切時的焦點（object-position） */
  focus?: string;
}

export const heritage = {
  leafBook: {
    src: '/img/heritage/leaf-book-2000.webp',
    width: 2000,
    height: 1235,
    alt: '攤開的貝葉寫本，兩疊貝葉上刻滿僧伽羅文字，紅圈孔洞以繩穿過',
    caption: '佛教貝葉寫本，斯里蘭卡，約 1700 年。',
    detail: '佛教貝葉寫本，僧伽羅文字，斯里蘭卡，約 1700 年。',
    credit: '克里夫蘭美術館 1949.227，CC0',
    url: 'https://clevelandart.org/art/1949.227',
  },
  leafSingle: {
    src: '/img/heritage/leaf-single-2000.webp',
    width: 2000,
    height: 434,
    alt: '單片貝葉，刻有數行僧伽羅文字，兩個穿繩孔外圍畫有紅圈',
    caption: '同一部寫本的單葉。',
    detail: '同一部寫本的單葉。文字以金屬筆刻入，再抹炭粉顯色。',
    credit: '克里夫蘭美術館 1949.227.10.a，CC0',
    url: 'https://clevelandart.org/art/1949.227.10.a',
  },
  slab: {
    src: '/img/heritage/tripitaka-slab.webp',
    width: 1400,
    height: 788,
    alt: '石碑上半部，火焰形碑額與紅色邊框，碑面刻滿緬文字母',
    caption: '巴利三藏石碑，緬甸，1860 年代。',
    detail: '巴利三藏石碑的上半，緬文字母，緬甸曼德勒固都陶佛塔，1860 年代。',
    credit: 'Gerd Eichmann，CC BY-SA 4.0，經裁切',
    url: 'https://commons.wikimedia.org/wiki/File:Mandalay-Kuthodaw-72-Tripitaka-Tafel-gje.jpg',
  },
  agamaScroll: {
    src: '/img/heritage/agama-scroll.webp',
    width: 1400,
    height: 984,
    alt: '紙本墨書《中阿含經》，由右至左直行書寫，卷首為地動經',
    caption: '漢譯《中阿含經》寫本，8 世紀。',
    detail: '漢譯《中阿含經》卷第九（善光朱印經），紙本墨書，8 世紀，奈良國立博物館藏。',
    credit: 'ColBase（國立文化財機構），經裁切',
    url: 'https://colbase.nich.go.jp/collection_items/narahaku/957-0?locale=ja',
  },
  jetavana: {
    src: '/img/heritage/jetavana.webp',
    width: 1200,
    height: 1161,
    alt: '圓形浮雕：牛車載來錢幣，有人在園中鋪排，中央的人手持水瓶',
    caption: '給孤獨長者以錢幣鋪地，買下祇園。印度巴呼特佛塔浮雕，約公元前 2 至 1 世紀。',
    detail: '給孤獨長者以錢幣鋪地買下祇園。印度巴呼特佛塔欄楯圓雕，年代多定在公元前 2 至 1 世紀，加爾各答印度博物館藏。',
    credit: 'Photo Dharma，CC BY 2.0，經裁切',
    url: 'https://commons.wikimedia.org/wiki/File:Bharhut_Jetavana_Jataka.jpg',
  },
  niddesa: {
    src: '/img/heritage/niddesa.webp',
    width: 1510,
    height: 730,
    alt: '三片貼金貝葉，由上而下是方體、圓體緬文字母與紅漆描金的封板內側',
    caption: '巴利文《大義釋》寫本，緬甸。',
    detail: '巴利文《大義釋》寫本，緬甸，館方未註明年代。上為方體，中為圓體，下為封板內側的紅漆字。',
    credit: 'Wellcome Collection L0026547，CC BY 4.0，經裁切',
    url: 'https://wellcomecollection.org/works/yanq6vxb',
  },
  shrines: {
    src: '/img/heritage/kuthodaw-shrines.webp',
    width: 1600,
    height: 1087,
    alt: '成排的白色小塔往遠處延伸，每座塔都有拱形鐵門',
    caption: '固都陶佛塔的碑亭，亭內立著刻有經文的石碑。緬甸曼德勒。',
    detail: '固都陶佛塔的碑亭，亭內立著刻有經文的石碑。緬甸曼德勒，2014 年攝。',
    credit: 'LBM1948，CC BY-SA 4.0，經裁切',
    url: 'https://commons.wikimedia.org/wiki/File:Mandalay,_Ku_Tho_Daw_03.jpg',
  },
  termiteMound: {
    src: '/img/heritage/termite-mound.webp',
    width: 1800,
    height: 816,
    alt: '草原上的一座土黃色蟻丘，丘頂分成數個尖峰',
    caption: '白蟻丘，印度坎哈國家公園。《蟻垤經》用蟻丘比喻身體。',
    detail: '白蟻丘，印度中央邦坎哈國家公園，2016 年攝。',
    credit: 'Varunshiralkar，CC BY-SA 4.0，經裁切',
    url: 'https://commons.wikimedia.org/wiki/File:Giant_Anthill.jpg',
    focus: '50% 45%',
  },
  parinirvana: {
    src: '/img/heritage/parinirvana-walters.webp',
    width: 1100,
    height: 889,
    alt: '石雕：佛陀側臥在床上，床後與床邊的人舉手抱頭哀慟，床前一人倒地',
    caption: '佛陀入滅，床前倒地痛哭的是阿難。犍陀羅浮雕，約 2 世紀。',
    detail: '佛陀入滅，床後三位貴族哀悼，床前坐著最後一位弟子，倒地痛哭的是阿難。犍陀羅千枚岩浮雕，約 2 世紀。',
    credit: '沃爾特斯美術館 25.56，公眾領域，經裁切',
    url: 'https://commons.wikimedia.org/wiki/File:Gandharan_-_Death_of_the_Buddha_-_Walters_2556.jpg',
    focus: '50% 24%',
  },
  mara: {
    src: '/img/heritage/mara-ivory.webp',
    width: 1000,
    height: 1298,
    alt: '象牙雕刻：佛陀閉目端坐，右手觸地，四周擠滿持武器的魔眾',
    caption: '魔眾圍攻，想把佛陀嚇離座位，佛陀端坐不動。喀什米爾象牙雕，8 世紀。',
    detail: '魔羅的魔眾圍攻即將成道的佛陀。象牙，施金與彩繪，喀什米爾，8 世紀。',
    credit: '克里夫蘭美術館 1971.18，CC0，經裁切',
    url: 'https://clevelandart.org/art/1971.18',
    focus: '50% 27%',
  },
  nalagiri: {
    src: '/img/heritage/nalagiri-amaravati.webp',
    width: 1000,
    height: 942,
    alt: '圓形石雕：左邊的大象捲起一個人，右邊同一頭大象跪伏在佛陀腳前',
    caption: '狂象那羅祇梨沿街傷人，到了佛陀面前跪下。印度阿馬拉瓦蒂佛塔浮雕，約 2 世紀。',
    detail: '佛陀調伏狂象那羅祇梨。印度阿馬拉瓦蒂佛塔圓雕，約 2 世紀，清奈政府博物館藏。',
    credit: 'Sailko，CC BY 3.0，經裁切',
    url: 'https://commons.wikimedia.org/wiki/File:Periodo_pre-murya,_sculture_dallo_stupa_buddista_di_amaravati,_presso_guntur,_a._pradesh,_addomesticamento_dell%27elefante_nalagiri,_150_dc_ca._01.jpg',
    focus: '50% 62%',
  },
  hairCutting: {
    src: '/img/heritage/hair-cutting-swat.webp',
    width: 1000,
    height: 1086,
    alt: '石雕：悉達多盤坐，雙手舉到頭頂割髮，一旁的人捧著布',
    caption: '悉達多離家後，自己割斷頭髮。斯瓦特地區浮雕，約 1 世紀。',
    detail: '悉達多出家割髮。斯瓦特地區浮雕殘件，約 1 世紀，牛津阿什莫林博物館藏。',
    credit: 'SpeakingArch，CC BY-SA 4.0，經裁切',
    url: 'https://commons.wikimedia.org/wiki/File:Relief_fragment_of_Prince_Siddhartha,_cutting_his_hair_in_renunciation,_circa_1st_century_CE,_Swat_region,_housed_in_Ashmolean_Museum,_Oxford.jpg',
    focus: '50% 19%',
  },
  jetavanaKuti: {
    src: '/img/heritage/jetavana-kuti.webp',
    width: 1800,
    height: 783,
    alt: '紅磚遺址平臺，僧人與訪客坐在上層，一名僧人走過前方',
    caption: '祇園的香室遺址，印度舍衛城。許多部經開頭寫的「祇陀林給孤獨園」就是這裡。',
    detail: '祇園香室遺址，印度北方邦舍衛城。',
    credit: 'Bpilgrim，CC BY-SA 2.5，經裁切',
    url: 'https://commons.wikimedia.org/wiki/File:Sravasti-gandhakuti.jpg',
    focus: '40% 50%',
  },
  jetavana1: {
    src: '/img/heritage/jetavana-1.webp',
    width: 1200,
    height: 675,
    alt: '紅磚砌成的遺址，磚牆上貼有金箔，前方有一座小金塔',
    caption: '祇園的香室遺址，印度舍衛城。經文記載《一切漏經》在祇園宣說。',
    detail: '祇園香室遺址，印度北方邦舍衛城，2006 年攝。',
    credit: 'BPG，CC BY-SA 2.5，經裁切',
    url: 'https://commons.wikimedia.org/wiki/File:Jetavana-gandhakuti1.jpg',
  },
  jetavana2: {
    src: '/img/heritage/jetavana-2.webp',
    width: 1200,
    height: 675,
    alt: '高大的菩提樹，樹下有磚砌平臺',
    caption: '祇園的阿難菩提樹，印度舍衛城。經文記載《蟻垤經》宣說時，佛陀住在祇園。',
    detail: '祇園的阿難菩提樹，印度北方邦舍衛城，2006 年攝。',
    credit: 'Bpilgrim，CC BY-SA 2.5，經裁切',
    url: 'https://commons.wikimedia.org/wiki/File:Anandabodhi.jpg',
  },
  jetavana3: {
    src: '/img/heritage/jetavana-3.webp',
    width: 1200,
    height: 675,
    alt: '草地上的僧院地基，紅磚隔出一間間小室',
    caption: '祇園的僧院地基，印度舍衛城。經文記載《愛生經》宣說時，佛陀住在祇園。',
    detail: '祇園的僧院地基，印度北方邦舍衛城，2011 年攝。',
    credit: 'Varun Shiv Kapur，CC BY 2.0，經裁切',
    url: 'https://commons.wikimedia.org/wiki/File:Jetavan_monastery_-_Monastery_F_(5703604494).jpg',
  },
  jetavana4: {
    src: '/img/heritage/jetavana-4.webp',
    width: 1200,
    height: 675,
    alt: '樹林前的草地上，幾座圓形磚塔基',
    caption: '祇園的小塔基，印度舍衛城。經文記載《怖駭經》在祇園宣說。',
    detail: '祇園的小塔基，印度北方邦舍衛城。',
    credit: 'Photo Dharma，CC BY 2.0，經裁切',
    url: 'https://commons.wikimedia.org/wiki/File:Jetavana_-_Small_Stupas,_Shravasti_(9237044847).jpg',
  },
  jetavana5: {
    src: '/img/heritage/jetavana-5.webp',
    width: 1280,
    height: 720,
    alt: '藍天下的紅磚建築遺址',
    caption: '祇園的建築遺址，印度舍衛城。經文記載《鋸喻經》在祇園宣說。',
    detail: '祇園的建築遺址，印度北方邦舍衛城，2013 年攝。',
    credit: 'Photo Dharma，CC BY 2.0，經裁切',
    url: 'https://commons.wikimedia.org/wiki/File:Jetavana_-_Buildings,_Shravasti_(9239855710).jpg',
  },
} satisfies Record<string, HeritageImage>;

/** 主題頁配圖。沒有對得上的影像就不放，版面會改成純文字開頭。
 *  banner：橫幅貼滿上緣（寬幅影像）；figure：電腦放在標題下方的左欄（方形、直式的造像）。
 *  foot 是該主題主要經文的說法地點（皆依經文開頭所記的祇園），或存放經文的地方。 */
export interface TopicPlate {
  layout: 'banner' | 'figure';
  head: HeritageImage;
  foot: HeritageImage;
}
export const topicPlates: Record<string, TopicPlate> = {
  satipatthana: { layout: 'banner', head: heritage.niddesa, foot: heritage.shrines },
  'five-hindrances': { layout: 'banner', head: heritage.termiteMound, foot: heritage.jetavana2 },
  'letting-go': { layout: 'figure', head: heritage.hairCutting, foot: heritage.jetavana1 },
  'facing-criticism': { layout: 'figure', head: heritage.nalagiri, foot: heritage.jetavana5 },
  'facing-fear': { layout: 'figure', head: heritage.mara, foot: heritage.jetavana4 },
  marana: { layout: 'figure', head: heritage.parinirvana, foot: heritage.jetavana3 },
};
