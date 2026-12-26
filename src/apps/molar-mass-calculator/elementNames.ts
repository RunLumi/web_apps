import type { LocaleId } from '../../lib/i18n/locales.ts';
import { ELEMENTS, type ElementBreakdown } from './molar.ts';

const words = (list: string) => list.trim().split(/\s+/);

// Every list is in atomic number order, 1 to 118.
const de = words(`Wasserstoff Helium Lithium Beryllium Bor Kohlenstoff Stickstoff Sauerstoff Fluor Neon
  Natrium Magnesium Aluminium Silicium Phosphor Schwefel Chlor Argon Kalium Calcium Scandium Titan Vanadium
  Chrom Mangan Eisen Cobalt Nickel Kupfer Zink Gallium Germanium Arsen Selen Brom Krypton Rubidium Strontium
  Yttrium Zirconium Niob Molybdän Technetium Ruthenium Rhodium Palladium Silber Cadmium Indium Zinn Antimon
  Tellur Iod Xenon Caesium Barium Lanthan Cer Praseodym Neodym Promethium Samarium Europium Gadolinium Terbium
  Dysprosium Holmium Erbium Thulium Ytterbium Lutetium Hafnium Tantal Wolfram Rhenium Osmium Iridium Platin
  Gold Quecksilber Thallium Blei Bismut Polonium Astat Radon Francium Radium Actinium Thorium Protactinium
  Uran Neptunium Plutonium Americium Curium Berkelium Californium Einsteinium Fermium Mendelevium Nobelium
  Lawrencium Rutherfordium Dubnium Seaborgium Bohrium Hassium Meitnerium Darmstadtium Roentgenium
  Copernicium Nihonium Flerovium Moscovium Livermorium Tennessin Oganesson`);

const nl = words(`Waterstof Helium Lithium Beryllium Boor Koolstof Stikstof Zuurstof Fluor Neon Natrium
  Magnesium Aluminium Silicium Fosfor Zwavel Chloor Argon Kalium Calcium Scandium Titanium Vanadium Chroom
  Mangaan IJzer Kobalt Nikkel Koper Zink Gallium Germanium Arseen Seleen Broom Krypton Rubidium Strontium
  Yttrium Zirkonium Niobium Molybdeen Technetium Ruthenium Rodium Palladium Zilver Cadmium Indium Tin
  Antimoon Telluur Jodium Xenon Cesium Barium Lanthaan Cerium Praseodymium Neodymium Promethium Samarium
  Europium Gadolinium Terbium Dysprosium Holmium Erbium Thulium Ytterbium Lutetium Hafnium Tantaal Wolfraam
  Renium Osmium Iridium Platina Goud Kwik Thallium Lood Bismut Polonium Astaat Radon Francium Radium
  Actinium Thorium Protactinium Uranium Neptunium Plutonium Americium Curium Berkelium Californium
  Einsteinium Fermium Mendelevium Nobelium Lawrencium Rutherfordium Dubnium Seaborgium Bohrium Hassium
  Meitnerium Darmstadtium Röntgenium Copernicium Nihonium Flerovium Moscovium Livermorium Tennessine
  Oganesson`);

const es = words(`Hidrógeno Helio Litio Berilio Boro Carbono Nitrógeno Oxígeno Flúor Neón Sodio Magnesio
  Aluminio Silicio Fósforo Azufre Cloro Argón Potasio Calcio Escandio Titanio Vanadio Cromo Manganeso Hierro
  Cobalto Níquel Cobre Zinc Galio Germanio Arsénico Selenio Bromo Kriptón Rubidio Estroncio Itrio Circonio
  Niobio Molibdeno Tecnecio Rutenio Rodio Paladio Plata Cadmio Indio Estaño Antimonio Telurio Yodo Xenón
  Cesio Bario Lantano Cerio Praseodimio Neodimio Prometio Samario Europio Gadolinio Terbio Disprosio Holmio
  Erbio Tulio Iterbio Lutecio Hafnio Tantalio Wolframio Renio Osmio Iridio Platino Oro Mercurio Talio Plomo
  Bismuto Polonio Astato Radón Francio Radio Actinio Torio Protactinio Uranio Neptunio Plutonio Americio
  Curio Berkelio Californio Einstenio Fermio Mendelevio Nobelio Lawrencio Rutherfordio Dubnio Seaborgio
  Bohrio Hasio Meitnerio Darmstatio Roentgenio Copernicio Nihonio Flerovio Moscovio Livermorio Teneso
  Oganesón`);

const fr =
  words(`Hydrogène Hélium Lithium Béryllium Bore Carbone Azote Oxygène Fluor Néon Sodium Magnésium
  Aluminium Silicium Phosphore Soufre Chlore Argon Potassium Calcium Scandium Titane Vanadium Chrome
  Manganèse Fer Cobalt Nickel Cuivre Zinc Gallium Germanium Arsenic Sélénium Brome Krypton Rubidium
  Strontium Yttrium Zirconium Niobium Molybdène Technétium Ruthénium Rhodium Palladium Argent Cadmium Indium
  Étain Antimoine Tellure Iode Xénon Césium Baryum Lanthane Cérium Praséodyme Néodyme Prométhium Samarium
  Europium Gadolinium Terbium Dysprosium Holmium Erbium Thulium Ytterbium Lutécium Hafnium Tantale Tungstène
  Rhénium Osmium Iridium Platine Or Mercure Thallium Plomb Bismuth Polonium Astate Radon Francium Radium
  Actinium Thorium Protactinium Uranium Neptunium Plutonium Américium Curium Berkélium Californium
  Einsteinium Fermium Mendélévium Nobélium Lawrencium Rutherfordium Dubnium Seaborgium Bohrium Hassium
  Meitnérium Darmstadtium Roentgenium Copernicium Nihonium Flérovium Moscovium Livermorium Tennessine
  Oganesson`);

const it = words(`Idrogeno Elio Litio Berillio Boro Carbonio Azoto Ossigeno Fluoro Neon Sodio Magnesio
  Alluminio Silicio Fosforo Zolfo Cloro Argon Potassio Calcio Scandio Titanio Vanadio Cromo Manganese Ferro
  Cobalto Nichel Rame Zinco Gallio Germanio Arsenico Selenio Bromo Kripton Rubidio Stronzio Ittrio Zirconio
  Niobio Molibdeno Tecnezio Rutenio Rodio Palladio Argento Cadmio Indio Stagno Antimonio Tellurio Iodio Xeno
  Cesio Bario Lantanio Cerio Praseodimio Neodimio Promezio Samario Europio Gadolinio Terbio Disprosio Olmio
  Erbio Tulio Itterbio Lutezio Afnio Tantalio Tungsteno Renio Osmio Iridio Platino Oro Mercurio Tallio
  Piombo Bismuto Polonio Astato Radon Francio Radio Attinio Torio Protoattinio Uranio Nettunio Plutonio
  Americio Curio Berkelio Californio Einsteinio Fermio Mendelevio Nobelio Laurenzio Rutherfordio Dubnio
  Seaborgio Bohrio Hassio Meitnerio Darmstadtio Roentgenio Copernicio Nihonio Flerovio Moscovio Livermorio
  Tennesso Oganesson`);

const ptBr = words(`Hidrogênio Hélio Lítio Berílio Boro Carbono Nitrogênio Oxigênio Flúor Neônio Sódio
  Magnésio Alumínio Silício Fósforo Enxofre Cloro Argônio Potássio Cálcio Escândio Titânio Vanádio Cromo
  Manganês Ferro Cobalto Níquel Cobre Zinco Gálio Germânio Arsênio Selênio Bromo Criptônio Rubídio Estrôncio
  Ítrio Zircônio Nióbio Molibdênio Tecnécio Rutênio Ródio Paládio Prata Cádmio Índio Estanho Antimônio
  Telúrio Iodo Xenônio Césio Bário Lantânio Cério Praseodímio Neodímio Promécio Samário Európio Gadolínio
  Térbio Disprósio Hólmio Érbio Túlio Itérbio Lutécio Háfnio Tântalo Tungstênio Rênio Ósmio Irídio Platina
  Ouro Mercúrio Tálio Chumbo Bismuto Polônio Astato Radônio Frâncio Rádio Actínio Tório Protactínio Urânio
  Netúnio Plutônio Amerício Cúrio Berquélio Califórnio Einstênio Férmio Mendelévio Nobélio Laurêncio
  Rutherfórdio Dúbnio Seabórgio Bóhrio Hássio Meitnério Darmstádio Roentgênio Copernício Nihônio Fleróvio
  Moscóvio Livermório Tenesso Oganessônio`);

// European Portuguese spellings that differ from the Brazilian list.
const PT_PT: Record<string, string> = {
  H: 'Hidrogénio',
  N: 'Azoto',
  O: 'Oxigénio',
  Ne: 'Néon',
  Ar: 'Árgon',
  Cr: 'Crómio',
  As: 'Arsénio',
  Se: 'Selénio',
  Kr: 'Crípton',
  Zr: 'Zircónio',
  Mo: 'Molibdénio',
  Ru: 'Ruténio',
  Sb: 'Antimónio',
  Xe: 'Xénon',
  W: 'Tungsténio',
  Re: 'Rénio',
  Po: 'Polónio',
  Rn: 'Rádon',
  Np: 'Neptúnio',
  Pu: 'Plutónio',
  Es: 'Einsténio',
  Rg: 'Roentgénio',
  Nh: 'Nihónio',
  Og: 'Oganésson',
};
const ptPt = ptBr.map((name, index) => PT_PT[ELEMENTS[index].symbol] ?? name);

const ja =
  words(`水素 ヘリウム リチウム ベリリウム ホウ素 炭素 窒素 酸素 フッ素 ネオン ナトリウム マグネシウム
  アルミニウム ケイ素 リン 硫黄 塩素 アルゴン カリウム カルシウム スカンジウム チタン バナジウム クロム マンガン 鉄
  コバルト ニッケル 銅 亜鉛 ガリウム ゲルマニウム ヒ素 セレン 臭素 クリプトン ルビジウム ストロンチウム イットリウム
  ジルコニウム ニオブ モリブデン テクネチウム ルテニウム ロジウム パラジウム 銀 カドミウム インジウム スズ アンチモン テルル
  ヨウ素 キセノン セシウム バリウム ランタン セリウム プラセオジム ネオジム プロメチウム サマリウム ユウロピウム ガドリニウム
  テルビウム ジスプロシウム ホルミウム エルビウム ツリウム イッテルビウム ルテチウム ハフニウム タンタル タングステン
  レニウム オスミウム イリジウム 白金 金 水銀 タリウム 鉛 ビスマス ポロニウム アスタチン ラドン フランシウム ラジウム
  アクチニウム トリウム プロトアクチニウム ウラン ネプツニウム プルトニウム アメリシウム キュリウム バークリウム
  カリホルニウム アインスタイニウム フェルミウム メンデレビウム ノーベリウム ローレンシウム ラザホージウム ドブニウム
  シーボーギウム ボーリウム ハッシウム マイトネリウム ダームスタチウム レントゲニウム コペルニシウム ニホニウム フレロビウム
  モスコビウム リバモリウム テネシン オガネソン`);

const ko =
  words(`수소 헬륨 리튬 베릴륨 붕소 탄소 질소 산소 플루오린 네온 나트륨 마그네슘 알루미늄 규소 인 황
  염소 아르곤 칼륨 칼슘 스칸듐 타이타늄 바나듐 크로뮴 망가니즈 철 코발트 니켈 구리 아연 갈륨 저마늄 비소 셀레늄
  브로민 크립톤 루비듐 스트론튬 이트륨 지르코늄 나이오븀 몰리브데넘 테크네튬 루테늄 로듐 팔라듐 은 카드뮴 인듐 주석
  안티모니 텔루륨 아이오딘 제논 세슘 바륨 란타넘 세륨 프라세오디뮴 네오디뮴 프로메튬 사마륨 유로퓸 가돌리늄 터븀
  디스프로슘 홀뮴 어븀 툴륨 이터븀 루테튬 하프늄 탄탈럼 텅스텐 레늄 오스뮴 이리듐 백금 금 수은 탈륨 납 비스무트
  폴로늄 아스타틴 라돈 프랑슘 라듐 악티늄 토륨 프로트악티늄 우라늄 넵투늄 플루토늄 아메리슘 퀴륨 버클륨 캘리포늄
  아인슈타이늄 페르뮴 멘델레븀 노벨륨 로렌슘 러더포듐 더브늄 시보귬 보륨 하슘 마이트너륨 다름슈타튬 뢴트게늄
  코페르니슘 니호늄 플레로븀 모스코븀 리버모륨 테네신 오가네손`);

// Chinese element names are one character each.
const zhHans = Array.from(
  '氢氦锂铍硼碳氮氧氟氖钠镁铝硅磷硫氯氩钾钙钪钛钒铬锰铁钴镍铜锌镓锗砷硒溴氪铷锶钇锆铌钼锝钌铑钯银镉铟锡锑碲碘氙铯钡' +
    '镧铈镨钕钷钐铕钆铽镝钬铒铥镱镥铪钽钨铼锇铱铂金汞铊铅铋钋砹氡钫镭锕钍镤铀镎钚镅锔锫锎锿镄钔锘铹' +
    '𬬻𬭊𬭳𬭛𬭶鿏𫟼𬬭鿔鿭𫓧镆𫟷鿬鿫',
);
const zhHant = Array.from(
  '氫氦鋰鈹硼碳氮氧氟氖鈉鎂鋁矽磷硫氯氬鉀鈣鈧鈦釩鉻錳鐵鈷鎳銅鋅鎵鍺砷硒溴氪銣鍶釔鋯鈮鉬鎝釕銠鈀銀鎘銦錫銻碲碘氙銫鋇' +
    '鑭鈰鐠釹鉕釤銪釓鋱鏑鈥鉺銩鐿鎦鉿鉭鎢錸鋨銥鉑金汞鉈鉛鉍釙砈氡鍅鐳錒釷鏷鈾錼鈽鋂鋦鉳鉲鑀鐨鍆鍩鐒' +
    '鑪𨧀𨭎𨨏𨭆䥑鐽錀鎶鉨鈇鏌鉝鿬鿫',
);

export const ELEMENT_NAMES: Partial<Record<LocaleId, readonly string[]>> = {
  de,
  nl,
  'es-es': es,
  'es-419': es.map((name) => (name === 'Wolframio' ? 'Tungsteno' : name)),
  fr,
  it,
  'pt-br': ptBr,
  'pt-pt': ptPt,
  ja,
  ko,
  'zh-hans': zhHans,
  'zh-hant': zhHant,
};

/**
 * Element rows with names in the page language. English pages keep the English names, and so do
 * Vietnamese pages, whose school curriculum uses the IUPAC English names. A language without a
 * list shows the symbol, never an English word.
 */
export function localizeElements(
  lang: LocaleId,
  elements: readonly ElementBreakdown[],
): ElementBreakdown[] {
  return elements.map((el) => ({
    ...el,
    name:
      lang === 'en' || lang === 'vi'
        ? el.name
        : (ELEMENT_NAMES[lang]?.[el.atomicNumber - 1] ?? el.symbol),
  }));
}
