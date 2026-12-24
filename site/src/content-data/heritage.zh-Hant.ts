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
} satisfies Record<string, HeritageImage>;

/** 主題頁配圖。沒有對得上的影像就不放，版面會改成純文字開頭。 */
export const topicPlates: Record<string, { head: HeritageImage; foot: HeritageImage }> = {
  satipatthana: { head: heritage.niddesa, foot: heritage.shrines },
};
