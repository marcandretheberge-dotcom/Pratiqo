import { lstr } from "../../localize";
import type { LanguageMaterial } from "../material";

export default {
  train: {
    speaker: "您要坐的那趟车取消了。下一趟下午四点十分发车。",
    reply: "我五点要换车。要是坐下一趟，我可能赶不上。还有别的路线能让我按时到吗？",
    grammarCue: "下一趟车可能晚点。我会赶不上换乘的车。",
    grammarAnswer: "如果下一趟车晚点，我就赶不上换乘的车了。",
    grammarNote: lstr("如果 pose l’hypothèse. 就 dans la proposition suivante souligne le lien avec sa conséquence. Le verbe garde la même forme.", "如果 introduces the condition. 就 in the following clause highlights the link to the consequence. The verb keeps the same form.", "如果 introduce la condición. 就 en la cláusula siguiente destaca la relación con la consecuencia. El verbo conserva la misma forma."),
    terms: ["换乘", "站台", "晚点"],
    vocabAnswer: "我的车晚点了。请问我要换乘的车从哪个站台发车？",
    travelAnswer: "我可以用这张票坐下一趟车吗？",
  },
  hotel: {
    speaker: "系统里显示您订的是明天的房间，今晚没有您的预订。",
    reply: "可是确认邮件上写的是今天。您看，日期在这里。请问今晚还有房间可以安排吗？",
    grammarCue: "再核对一下日期。",
    grammarAnswer: "麻烦您再核对一下日期，可以吗？",
    grammarNote: lstr("麻烦您 présente l’action comme un service demandé. 再 signifie « de nouveau » et 一下 rend la demande plus légère.", "麻烦您 frames the action as a favour. 再 means “again” and 一下 makes the request sound lighter.", "麻烦您 presenta la acción como un favor. 再 significa «otra vez» y 一下 suaviza la petición."),
    terms: ["确认邮件", "空房", "住一晚"],
    vocabAnswer: "这是我的确认邮件。我想住一晚，请问还有空房吗？",
    travelAnswer: "房间还没准备好，请问我可以把行李寄存在哪里？",
  },
  bag: {
    speaker: "我们在入口附近找到了两个行李箱。您的是什么样的？里面有什么？",
    reply: "我的是深蓝色的，拉链坏了。里面有一本笔记本。请问我该怎么领取？",
    grammarCue: "我在等公交车。我发现行李箱不见了。",
    grammarAnswer: "我正在等公交车的时候，发现行李箱不见了。",
    grammarNote: lstr("正在 souligne une action en cours. 的时候 encadre la situation dans laquelle survient la découverte 发现.", "正在 emphasizes an action in progress. 的时候 frames the situation in which the discovery 发现 occurs.", "正在 destaca una acción en curso. 的时候 sitúa la circunstancia en la que ocurre el descubrimiento 发现."),
    terms: ["前面的口袋", "拉链", "行李牌"],
    vocabAnswer: "前面的口袋上有个拉链，已经坏了。行李牌上写着我的名字。",
    travelAnswer: "请问在哪里可以登记丢失的行李箱？之后怎么联系失物招领处？",
  },
} satisfies LanguageMaterial;
