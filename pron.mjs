// 일본어 문장을 형태소 분석해 히라가나 읽기와 한글 발음을 만듭니다. (kuromoji, Apache-2.0)
import kuromoji from "kuromoji";

const T = {};
const add = (kana, ko) => kana.split(" ").forEach((k, i) => (T[k] = ko.split(" ")[i]));
add("ア イ ウ エ オ カ キ ク ケ コ サ シ ス セ ソ タ チ ツ テ ト", "아 이 우 에 오 카 키 쿠 케 코 사 시 스 세 소 타 치 츠 테 토");
add("ナ ニ ヌ ネ ノ ハ ヒ フ ヘ ホ マ ミ ム メ モ ヤ ユ ヨ ラ リ ル レ ロ ワ ヲ", "나 니 누 네 노 하 히 후 헤 호 마 미 무 메 모 야 유 요 라 리 루 레 로 와 오");
add("ガ ギ グ ゲ ゴ ザ ジ ズ ゼ ゾ ダ ヂ ヅ デ ド バ ビ ブ ベ ボ パ ピ プ ペ ポ ヴ", "가 기 구 게 고 자 지 즈 제 조 다 지 즈 데 도 바 비 부 베 보 파 피 푸 페 포 부");
add("キャ キュ キョ シャ シュ ショ チャ チュ チョ ニャ ニュ ニョ ヒャ ヒュ ヒョ ミャ ミュ ミョ リャ リュ リョ", "캬 큐 쿄 샤 슈 쇼 차 추 초 냐 뉴 뇨 햐 휴 효 먀 뮤 묘 랴 류 료");
add("ギャ ギュ ギョ ジャ ジュ ジョ ビャ ビュ ビョ ピャ ピュ ピョ", "갸 규 교 자 주 조 뱌 뷰 뵤 퍄 퓨 표");
add("ファ フィ フェ フォ ティ ディ デュ シェ ジェ チェ ウィ ウェ ウォ", "화 휘 훼 훠 티 디 듀 셰 제 체 위 웨 워");
add("ァ ィ ゥ ェ ォ", "아 이 우 에 오");

const batchim = (s, jong) => {
  const c = s.charCodeAt(s.length - 1) - 0xac00;
  return c >= 0 && c < 11172 && c % 28 === 0 ? s.slice(0, -1) + String.fromCharCode(0xac00 + c + jong) : s + (jong === 4 ? "ㄴ" : "ㅅ");
};
export function hangul(katakana) {
  let out = "";
  for (let i = 0; i < katakana.length; i++) {
    const two = katakana.slice(i, i + 2), ch = katakana[i];
    if (T[two] && two.length === 2) { out += T[two]; i++; }
    else if (ch === "ン") out = batchim(out, 4);
    else if (ch === "ッ") out = batchim(out, 19);
    else if (ch === "ー") out += "-";
    else out += T[ch] ?? ch;
  }
  return out;
}

// 사전이 자주 틀리는 읽기는 미리 가나로 바꿉니다.
const FIX = [["お一人様", "おひとりさま"], ["二人", "ふたり"], ["辛く", "からく"], ["何の", "なんの"], ["何です", "なんです"], ["何時まで", "なんじまで"], ["取り皿", "とりざら"], ["もう一杯", "もういっぱい"],
  ["敏感肌の方", "びんかんはだのかた"], ["風邪薬", "かぜぐすり"], ["日焼け止め", "ひやけどめ"], ["延泊", "エンパク"], ["開いて", "あいて"], ["Wi-Fi", "ワイファイ"], ["ATM", "エーティーエム"], ["IC", "アイシー"], ["Mで", "エムで"]];

export function loadReader() {
  return new Promise((ok, no) => kuromoji.builder({ dicPath: "node_modules/kuromoji/dict" }).build((err, tk) => {
    if (err) return no(err);
    ok((ja) => {
      const tokens = tk.tokenize(FIX.reduce((t, [from, to]) => t.replaceAll(from, to), ja));
      const kana = tokens.map((t) => t.reading || t.surface_form).join("");
      const spoken = tokens.map((t, i) => {
        const p = t.pronunciation || t.reading || t.surface_form;
        const join = i === 0 || ["助詞", "助動詞", "記号"].includes(t.pos) || ["接尾", "非自立"].includes(t.pos_detail_1) || /^[ンッー]/.test(p);
        return (join ? "" : " ") + p;
      }).join("");
      const pron = hangul(spoken).replace(/。/g, ".").replace(/、/g, ",").replace(/？/g, "?").trim();
      return { kana: kana.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60)), pron };
    });
  }));
}
