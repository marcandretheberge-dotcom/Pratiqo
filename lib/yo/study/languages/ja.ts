import { lstr } from "../../localize";
import type { LanguageMaterial } from "../material";

export default {
  train: {
    speaker: "お客様の列車は運休になりました。次の列車は午後四時十分発です。",
    reply: "五時に乗り換えがあるんです。その列車だと間に合わないかもしれません。ほかの行き方はありますか。",
    grammarCue: "次の電車が遅れます。乗り換えに間に合いません。",
    grammarAnswer: "次の電車が遅れたら、乗り換えに間に合いません。",
    grammarNote: lstr("La forme en た suivie de ら pose une condition possible. 遅れたら signifie ici « si le train prend du retard », même pour un événement futur.", "Attach ら to the た-form to set a possible condition. 遅れたら means “if it runs late” here, including for a future event.", "Añade ら a la forma en た para plantear una condición posible. 遅れたら significa aquí «si se retrasa», incluso para un hecho futuro."),
    terms: ["乗り換え", "ホーム", "遅延"],
    vocabAnswer: "電車に遅延が出ています。乗り換えの電車は何番ホームから出ますか。",
    travelAnswer: "この切符で次の電車に乗れますか。",
  },
  hotel: {
    speaker: "ご予約は明日になっています。今夜のご予約は見当たりません。",
    reply: "確認メールには今日の日付が書いてあります。こちらをご覧ください。今夜泊まれる部屋はありませんか。",
    grammarCue: "もう一度日付を確認してください。",
    grammarAnswer: "もう一度日付を確認していただけますか。",
    grammarNote: lstr("La forme en て suivie de いただけますか présente l’action comme un service demandé à l’interlocuteur.", "The て-form followed by いただけますか frames the action as a favour you are asking of the listener.", "La forma en て seguida de いただけますか presenta la acción como un favor que pides a tu interlocutor."),
    terms: ["予約確認メール", "空いている部屋", "一泊"],
    vocabAnswer: "こちらが予約確認メールです。一泊したいのですが、空いている部屋はありますか。",
    travelAnswer: "部屋の準備ができるまで、荷物はどこに預ければいいですか。",
  },
  bag: {
    speaker: "入り口の近くでスーツケースが二つ見つかりました。お客様のものはどんな形で、中に何が入っていますか。",
    reply: "私のは紺色で、ファスナーが壊れています。中にノートが一冊入っています。どうすれば受け取れますか。",
    grammarCue: "バスを待っていました。スーツケースがないことに気づきました。",
    grammarAnswer: "バスを待っていたとき、スーツケースがないことに気づきました。",
    grammarNote: lstr("待っていた, forme passée de 待っている, présente l’attente en cours. とき situe le moment où survient 気づきました.", "待っていた, the past of 待っている, presents the wait in progress. とき sets the time for the realization 気づきました.", "待っていた, pasado de 待っている, presenta la espera en curso. とき sitúa el momento en que ocurre 気づきました."),
    terms: ["前ポケット", "ファスナー", "荷物タグ"],
    vocabAnswer: "前ポケットのファスナーが壊れていて、荷物タグには私の名前が書いてあります。",
    travelAnswer: "スーツケースをなくしたのですが、どこに届け出ればいいですか。後で遺失物係に連絡するにはどうすればいいですか。",
  },
} satisfies LanguageMaterial;
