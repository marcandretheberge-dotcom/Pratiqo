import type { TapRound } from "../practice/tapRounds";

// Curated reading aids for the authored course, not a general Hangul transliterator.
// Keep the Hangul as the answer and as the key for the recorded voice.
const lexicon = Object.fromEntries(`
ㅁ:m ㅏ:a ㅜ:u ㄴ:n ㄹ:l 문:mun 물:mul 눈:nun 저:jeo 문으로:muneuro 가세요:gaseyo
이름이:ireumi 뭐예요:mwoyeyo 저는:jeoneun 민서예요:minseoyeyo 내일:naeil 만나요:mannayo 서울에:seoure 가요:gayo 학생이에요:haksaeng-ieyo 네:ne 물이에요:mulieyo 문이에요:munieyo 캐나다:kaenada 사람이에요:saramieyo 이름:ireum 학생:haksaeng 친구:chingu
도착했어요:dochakaesseoyo 출구가:chulguga 어디예요:eodiyeyo 얼마예요:eolmayeyo 몇:myeot 시예요:siyeyo 입구가:ipguga 입구:ipgu 공항버스:gonghangbeoseu 출구:chulgu 공항버스는:gonghangbeoseuneun 어디에서:eodieseo 타요:tayo 공항:gonghang
여기서:yeogiseo 이:i 호선으로:hoseoneuro 갈아타세요:garataseyo 2호선:i-hoseon 1호선:il-hoseon 3호선:sam-hoseon 삼:sam 여기에서:yeogieseo 갈아타면:garatamyeon 돼요:dwaeyo 지하철:jihacheol 환승:hwanseung 역:yeok
뭐:mwo 드릴까요:deurilkkayo 차:cha 한:han 잔:jan 주세요:juseyo 커피:keopi 두:du 세:se 병:byeong 우유:uyu
사과:sagwa 개에:gaee 삼천:samcheon 원이에요:wonieyo 3,000원:samcheon-won 2,000원:icheon-won 300원:sambaek-won 딸기:ttalgi 팩에:paege 오천:ocheon 5,000원:ocheon-won 500원:obaek-won 50원:osip-won 개:gae 포도:podo
음식은:eumsigeun 아주:aju 매워요:maewoyo 덜:deol 매운:maeun 음식이:eumsigi 있어요:isseoyo 더:deo 맵게:maepge 해:hae 계산해:gyesanhae 조금만:jogeumman 많이:mani 밥:bap 국:guk 반찬:banchan
예약하셨어요:yeyakasyeosseoyo 2박:i-bak 예약했어요:yeyakaesseoyo 떠나요:tteonayo 문을:muneul 열어:yeoreo 3박:sam-bak 아침:achim 식사는:siksaneun 시에:sie 시작해요:sijakaeyo 예약:yeyak 방:bang 열쇠:yeolsoe 오후:ohu 시:si 반에:bane 오전:ojeon 아홉:ahop 오늘:oneul
어디까지:eodikkaji 부산행:busanhaeng 표:pyo 장:jang 서울역에서:seoullyeogeseo 부산에서:busaneseo 왔어요:wasseoyo 서울행:seoulhaeng 서울:seoul 부산:busan 인천:incheon 기차는:gichaneun 출발해요:chulbalhaeyo 기차:gicha 승강장:seunggangjang
가방이:gabangi 무슨:museun 색이에요:saegieyo 파란색이에요:paransaegieyo 어제였어요:eojeyeosseoyo 역에:yeoge 빨간:ppalgan 지갑을:jigabeul 잃어버렸어요:ireobeoryeosseoyo 지갑:jigap 우산:usan 가방:gabang 검은:geomeun 우산을:usaneul 기차에:gichae 두고:dugo 내렸어요:naeryeosseoyo
어제:eoje 어디에:eodie 갔어요:gasseoyo 시장에:sijange 갈:gal 거예요:geoyeyo 지금:jigeum 바다에:badae 지난주:jinanju 서울로:seoullo 돌아갈:doragal 바다:bada 여행:yeohaeng
실례합니다:sillyehamnida 오른쪽으로:oreunjjogeuro 밖으로:bakkeuro 나가서:nagaseo 왼쪽으로:oenjjogeuro 감사합니다:gamsahamnida 어서:eoseo 오세요:oseyo 성함이:seonghami 어떻게:eotteoke 되세요:doeseyo 김민서입니다:Gim~Minseoimnida 여기:yeogi 열쇠예요:yeolsoeyeyo 일곱:ilgop 오른쪽:oreunjjok 왼쪽:oenjjok 뒤쪽:dwijjok
`.trim().split(/\s+/).map(pair => pair.split(":")));

export function reading(text: string): string | undefined {
  if (!/[가-힣ㄱ-ㅣ]/u.test(text)) return undefined;
  let complete = true;
  const result = text.replace(/[\d,]*[가-힣ㄱ-ㅣ]+/gu, word => {
    if (!lexicon[word]) { complete = false; return word; }
    return lexicon[word].replaceAll("~", " ");
  });
  return complete ? result : undefined;
}

export function readingsFor(rounds: TapRound[], extra: string[] = []): Record<string, string> {
  const texts = new Set([...extra, ...rounds.flatMap(r => r.kind === "tiles"
    ? [...r.pieces, r.pieces.join(" ")] : [r.cue ?? "", r.answer, ...r.alternatives])]);
  return Object.fromEntries([...texts].flatMap(text => {
    const latin = reading(text);
    return latin ? [[text, latin]] : [];
  }));
}
