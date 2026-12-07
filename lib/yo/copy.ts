// pt-BR: strings in this file are machine-assisted drafts; native review pending (docs/i18n/pt-BR-native-review.md).
/**
 * YoPratiqo — bilingual UI chrome strings.
 *
 * Anything that is rendered by the Yo components themselves (button
 * labels, status copy, completion messages, accessibility text, …) and
 * that is NOT part of the lesson data lives here.
 *
 * Per-component subtree (`hero`, `path`, `card`, …) keeps related strings
 * grouped so each component imports only what it needs. Every key holds a
 * `YoLocalizedString` so consumers can pass the value straight to `t()`.
 *
 * Spanish strings are NEVER stored here — they live in the lesson data
 * as plain strings and are rendered with `lang="es"`.
 */

import type { YoLocalizedString } from "@/lib/yo/types";
import { lstr } from "@/lib/yo/localize";

export const YO_COPY = {
  // ── Hero (above the fold) ─────────────────────────────────────────────
  hero: {
    levelBadge: lstr("Niveau A1 · Débutant", "Level A1 · Beginner", undefined, "Nível A1 · Iniciante"),
    travelReady: lstr("Travel-ready en 1h", "Travel-ready in 1h", undefined, "Pronto para viajar em 1h"),
    nativeAudio: lstr("Audio natif", "Native audio", undefined, "Áudio nativo"),
  },

  // ── Lesson path (numbered roadmap) ────────────────────────────────────
  path: {
    title: lstr("Ton parcours", "Your path", undefined, "Seu caminho"),
    intro: lstr(
      "Commence par l’Intro · déblocage des autres étapes en payant une fois",
      "Start with the Intro — the other steps unlock with a single payment",
      undefined,
      "Comece pela Introdução — as outras etapas são liberadas com um pagamento único",
    ),
    cmdStart: lstr("Commencer", "Start", undefined, "Começar"),
    cmdLocked: lstr("Verrouillé", "Locked", undefined, "Bloqueado"),
    lessonAria: lstr("Leçon", "Lesson", undefined, "Lição"),
  },

  // ── Intro progress strip ──────────────────────────────────────────────
  progress: {
    badge: lstr("Intro gratuite", "Free intro", undefined, "Introdução gratuita"),
  },

  // ── Intro cards section ───────────────────────────────────────────────
  intro: {
    sectionTitlePrefix: lstr("Intro · ", "Intro · ", undefined, "Introdução · "),
    metaLine: lstr("4 mini-modules · ~12 min", "4 mini-modules · ~12 min", undefined, "4 minimódulos · ~12 min"),
    nudge: lstr(
      "Choisis une section au-dessus pour explorer la leçon.",
      "Pick a section above to dive into the lesson.",
      undefined,
      "Escolha uma seção acima para entrar na lição.",
    ),
  },

  // ── Detailed section panel ────────────────────────────────────────────
  panel: {
    sectionLabel: lstr("Section · niveau A1", "Section · level A1", undefined, "Seção · nível A1"),
    closeAria: lstr("Fermer la section", "Close section", undefined, "Fechar seção"),
    highlightLabel: lstr("À retenir", "Worth remembering", undefined, "Vale lembrar"),
    learningNotePrefix: lstr("À noter — ", "Note — ", undefined, "Observação — "),
    vocabularyHeading: lstr("Vocabulaire", "Vocabulary", undefined, "Vocabulário"),
    miniMissionFallbackTitle: lstr("Mini mission", "Mini mission", undefined, "Minimissão"),
    miniMissionFootnote: lstr(
      "Phase 1 : choix libre, sans correction.",
      "Phase 1: free choice, no scoring.",
      undefined,
      "Fase 1: escolha livre, sem pontuação.",
    ),
  },

  // ── Dominican dictionary ──────────────────────────────────────────────
  dictionary: {
    title: lstr(
      "Dictionnaire dominicain de poche",
      "Pocket Dominican dictionary",
      undefined,
      "Dicionário dominicano de bolso",
    ),
    subtitle: lstr(
      "Des expressions locales utiles, filtrées pour le niveau A1.",
      "Useful local expressions, filtered for level A1.",
      undefined,
      "Expressões locais úteis, selecionadas para o nível A1.",
    ),
    safetyChip: lstr("Niveau A1 · sans vulgarité", "Level A1 · no profanity", undefined, "Nível A1 · sem palavrões"),
    expressionAriaConnector: lstr("signifie", "means", undefined, "quer dizer"),
  },

  // ── Flashcards ────────────────────────────────────────────────────────
  flash: {
    title: lstr("Cartes de pratique", "Practice cards", "Tarjetas de práctica", "Cartões de prática"),
    subtitle: lstr(
      "Pratique libre, sans planification de révision.",
      "Free practice, without scheduled review.",
      "Práctica libre, sin repaso programado.",
      "Prática livre, sem revisão programada.",
    ),
    progressLabel: lstr("Carte", "Card", undefined, "Cartão"),
    of: lstr("/", "/", undefined, "/"),
    cardFaceFront: lstr("Carte", "Card", undefined, "Cartão"),
    cardFaceBack: lstr("Traduction", "Translation", undefined, "Tradução"),
    flipHint: lstr("Retourner", "Flip", undefined, "Virar"),
    flipCta: lstr(
      "Touche la carte pour voir la traduction.",
      "Tap the card to reveal the translation.",
      undefined,
      "Toque no cartão para ver a tradução.",
    ),
    ratingPrompt: lstr("Comment c’était ?", "How did it go?", "¿Qué tal?", "Como foi?"),
    practiceOnly: lstr("Pour cette séance seulement · aucun rappel programmé.", "For this session only · no review scheduled.", "Solo para esta sesión · sin repaso programado.", "Só para esta sessão · nenhuma revisão programada."),
    ratingHard: lstr("Difficile", "Hard", "Difícil", "Difícil"),
    ratingGood: lstr("Moyen", "Okay", "Regular", "Mais ou menos"),
    ratingEasy: lstr("Facile", "Easy", "Fácil", "Fácil"),
    feedbackHard: lstr(
      "Tu as trouvé cette carte difficile.",
      "You found this card difficult.",
      "Te pareció difícil esta tarjeta.",
      "Você achou este cartão difícil.",
    ),
    feedbackGood: lstr("Bon effort.", "Nice effort.", "Buen esfuerzo.", "Bom esforço."),
    feedbackEasy: lstr(
      "Cette carte t’a semblé facile.",
      "You found this card easy.",
      "Te pareció fácil esta tarjeta.",
      "Você achou este cartão fácil.",
    ),
    idleHint: lstr(
      "Pas de pression : retourne la carte d’abord si tu as besoin de voir la réponse.",
      "No pressure — flip the card first if you need to see the answer.",
      undefined,
      "Sem pressão — vire o cartão primeiro se precisar ver a resposta.",
    ),
    next: lstr("Carte suivante", "Next card", undefined, "Próximo cartão"),
    finish: lstr("Terminer", "Finish", undefined, "Concluir"),
    retryCard: lstr("Réessayer cette carte", "Retry this card", undefined, "Tentar este cartão de novo"),
    restart: lstr("Recommencer", "Restart", undefined, "Recomeçar"),
    completionTitle: lstr(
      "Tu as terminé cette séance de pratique.",
      "You finished this practice session.",
      "Terminaste esta sesión de práctica.",
      "Você terminou esta sessão de prática.",
    ),
    completionBody: lstr(
      "Tu peux reprendre les cartes quand tu veux. Les appréciations de cette séance ne planifient pas de révision.",
      "You can practise these cards again whenever you like. This session’s ratings do not schedule reviews.",
      "Puedes volver a practicar estas tarjetas cuando quieras. Las valoraciones de esta sesión no programan repasos.",
      "Você pode praticar estes cartões de novo quando quiser. As avaliações desta sessão não programam revisões.",
    ),
    completionChip: lstr("cartes vues", "cards seen", undefined, "cartões vistos"),
    flipPressedAriaToFront: lstr("Cacher la traduction de", "Hide translation of", undefined, "Ocultar tradução de"),
    flipPressedAriaToBack: lstr("Voir la traduction de", "See translation of", undefined, "Ver tradução de"),
    progressAria: lstr(
      "Progression flashcards",
      "Flashcards progress",
      undefined,
      "Progresso dos flashcards",
    ),
  },

  // ── Quiz ──────────────────────────────────────────────────────────────
  quiz: {
    title: lstr("Quiz éclair", "Quick quiz", undefined, "Quiz rápido"),
    progressPrefix: lstr("Question", "Question", undefined, "Pergunta"),
    scorePrefix: lstr("Score ·", "Score ·", undefined, "Pontuação ·"),
    correct: lstr("Exact !", "Correct!", undefined, "Correto!"),
    incorrect: lstr(
      "Pas tout à fait, mais l’erreur est instructive.",
      "Not quite, but the mistake is instructive.",
      undefined,
      "Não foi dessa vez, mas o erro ensina.",
    ),
    next: lstr("Question suivante", "Next question", undefined, "Próxima pergunta"),
    seeScore: lstr("Voir mon score", "See my score", undefined, "Ver minha pontuação"),
    completionChip: lstr("Quiz terminé", "Quiz complete", undefined, "Quiz concluído"),
    scoreSuffix: lstr(
      "% de bonnes réponses",
      "% correct",
      undefined,
      "% de acertos",
    ),
    readyMessage: lstr(
      "Tu es prêt pour la prochaine étape.",
      "You’re ready for the next step.",
      undefined,
      "Você está pronto para o próximo passo.",
    ),
    completionBody: lstr(
      "Le programme complet contient des quiz beaucoup plus longs, par lesson, avec rappel des questions où tu as buté.",
      "The full program ships much longer quizzes per lesson, with smart recall on the questions you stumbled on.",
      undefined,
      "O programa completo tem quizzes bem mais longos em cada lição, com revisão inteligente das perguntas em que você tropeçou.",
    ),
    restart: lstr("Recommencer le quiz", "Restart the quiz", undefined, "Refazer o quiz"),
    progressAria: lstr("Progression quiz", "Quiz progress", undefined, "Progresso do quiz"),
  },

  // ── Unlock card ───────────────────────────────────────────────────────
  unlock: {
    eyebrow: lstr("Programme complet", "Full program", undefined, "Programa completo"),
    title: lstr(
      "Débloquer le programme complet",
      "Unlock the full program",
      undefined,
      "Liberar o programa completo",
    ),
    body: lstr(
      "L’Intro est offerte pour t’aider à goûter au format. Le reste du parcours République dominicaine se débloque en un seul paiement.",
      "The Intro is free so you can taste the format. The rest of the Dominican Republic path unlocks with a single payment.",
      undefined,
      "A Introdução é gratuita para você experimentar o formato. O restante do caminho República Dominicana é liberado com um pagamento único.",
    ),
    priceEyebrow: lstr("Prix de lancement", "Launch price", undefined, "Preço de lançamento"),
    subPrice: lstr(
      "Paiement unique",
      "One-time payment",
      undefined,
      "Pagamento único",
    ),
    cta: lstr("Continuer", "Continue", undefined, "Continuar"),
    trustNote: lstr(
      "Garantie satisfait ou remboursé 30 jours",
      "30-day money-back guarantee",
      undefined,
      "Satisfação garantida ou seu dinheiro de volta em 30 dias",
    ),
  },

  // ── Feature strip (bottom of page) ────────────────────────────────────
  features: {
    defaultTitle: lstr(
      "Ce que YoPratiqo te donne dans la section Voyage",
      "What YoPratiqo gives you in the Travel section",
      undefined,
      "O que o YoPratiqo oferece na seção Viagem",
    ),
  },

  // ── Final CTA (bottom of page) ────────────────────────────────────────
  finalCta: {
    eyebrow: lstr("Prêt pour le terrain ?", "Ready for the real world?", undefined, "Pronto para a vida real?"),
    title: lstr(
      "Prêt pour ta première vraie conversation ?",
      "Ready for your first real conversation?",
      undefined,
      "Pronto para a sua primeira conversa de verdade?",
    ),
    body: lstr(
      "Commence gratuitement l’intro, puis débloque le parcours complet pour arriver en République dominicaine avec confiance.",
      "Start the free intro, then unlock the full path to land in the Dominican Republic with confidence.",
      undefined,
      "Comece a introdução gratuita e depois libere o caminho completo para chegar à República Dominicana com confiança.",
    ),
    cta: lstr("Commencer l’intro", "Start the intro", undefined, "Começar a introdução"),
    footnote: lstr(
      "L’intro est offerte · paiement unique pour le reste",
      "Intro is free · single payment for the rest",
      undefined,
      "Introdução gratuita · pagamento único para o restante",
    ),
  },

  // ── Language toggle (renders the OPPOSITE locale's label) ─────────────
  locale: {
    toEnglish: lstr("View in English", "View in English"),
    toFrench: lstr("Voir en français", "Voir en français"),
    selectorLabel: lstr("Langue", "Language", undefined, "Idioma"),
  },

  // ── Dialogue scenario ────────────────────────────────────────────────
  dialogue: {
    selfFallback: lstr("Toi", "You", undefined, "Você"),
    hostFallback: lstr("Hôte", "Host", undefined, "Anfitrião"),
  },

  // ── Visuals (rendered inside YoVisuals SVG / chip overlays) ──────────
  visuals: {
    audioComingSoon: lstr("Audio bientôt disponible", "Audio coming soon", undefined, "Áudio em breve"),
    visaReady: lstr("Visa-ready", "Visa-ready", undefined, "Pronto para a viagem"),
  },

  // ── Pronunciation (browser SpeechSynthesis MVP) ──────────────────────
  pronunciation: {
    listenLabel: lstr(
      "Écouter la prononciation",
      "Listen to pronunciation",
      undefined,
      "Ouvir a pronúncia",
    ),
    stopLabel: lstr("Arrêter la lecture", "Stop playback", undefined, "Parar o áudio"),
    unsupportedLabel: lstr(
      "Audio non supporté par ce navigateur",
      "Audio not supported by this browser",
      undefined,
      "Áudio não compatível com este navegador",
    ),
  },

  // ── Flashcard autoplay controls ───────────────────────────────────────
  flashAutoplay: {
    play: lstr("Lecture auto", "Autoplay", undefined, "Automático"),
    pause: lstr("Mettre en pause", "Pause", undefined, "Pausar"),
    playAria: lstr(
      "Démarrer la lecture automatique des cartes",
      "Start autoplay of the cards",
      undefined,
      "Iniciar a reprodução automática dos cartões",
    ),
    pauseAria: lstr(
      "Mettre en pause la lecture automatique",
      "Pause autoplay",
      undefined,
      "Pausar a reprodução automática",
    ),
    previous: lstr("Carte précédente", "Previous card", undefined, "Cartão anterior"),
    nextNeutral: lstr("Carte suivante", "Next card", undefined, "Próximo cartão"),
    reducedMotionNote: lstr(
      "Lecture auto désactivée (mouvement réduit détecté).",
      "Autoplay off (reduced motion detected).",
      undefined,
      "Reprodução automática desativada (movimento reduzido detectado).",
    ),
  },

  // ── Guided reading ────────────────────────────────────────────────────
  reading: {
    eyebrow: lstr("Lecture guidée", "Guided reading", undefined, "Leitura guiada"),
    bodyHint: lstr(
      "Lis lentement. Chaque mot souligné est expliqué juste en dessous.",
      "Read slowly. Each highlighted word is explained right below.",
      undefined,
      "Leia devagar. Cada palavra destacada é explicada logo abaixo.",
    ),
    vocabHeading: lstr("Mots utiles", "Useful words", undefined, "Palavras úteis"),
    quizHeading: lstr("Quiz de compréhension", "Reading quiz", undefined, "Quiz de leitura"),
    quizIntro: lstr(
      "Trois petites questions pour vérifier ce que tu viens de lire.",
      "Three short questions to check what you just read.",
      undefined,
      "Três perguntas curtas para verificar o que você acabou de ler.",
    ),
    correctChip: lstr("Bonne réponse", "Correct", undefined, "Correto"),
    incorrectChip: lstr("Pas tout à fait", "Not quite", undefined, "Quase"),
    quizProgressAria: lstr(
      "Progression du quiz de lecture",
      "Reading quiz progress",
      undefined,
      "Progresso do quiz de leitura",
    ),
    nextQuestion: lstr("Question suivante", "Next question", undefined, "Próxima pergunta"),
    finishQuiz: lstr("Terminer le quiz", "Finish the quiz", undefined, "Concluir o quiz"),
    restartQuiz: lstr("Recommencer le quiz", "Restart the quiz", undefined, "Refazer o quiz"),
    completionTitle: lstr(
      "Tu as terminé la lecture guidée.",
      "You finished the guided reading.",
      undefined,
      "Você terminou a leitura guiada.",
    ),
    completionBody: lstr(
      "Tu peux relire le texte à voix haute, ou écouter chaque mot avec le bouton audio.",
      "Read the text out loud again, or replay any word using the audio button.",
      undefined,
      "Leia o texto em voz alta de novo ou ouça qualquer palavra com o botão de áudio.",
    ),
  },

  // ── YoPratiqo Coach (deterministic next-step recommendation MVP) ─────
  coach: {
    eyebrow: lstr("YoPratiqo Coach", "YoPratiqo Coach", undefined, "Coach YoPratiqo"),
    title: lstr(
      "YoPratiqo Coach — ton prochain pas",
      "YoPratiqo Coach — your next step",
      undefined,
      "Coach YoPratiqo — seu próximo passo",
    ),
    body: lstr(
      "Réponds à une courte question et YoPratiqo Coach te suggère quoi pratiquer ensuite.",
      "Answer a short question and YoPratiqo Coach will suggest what to practice next.",
      undefined,
      "Responda a uma pergunta curta e o Coach YoPratiqo vai sugerir o que praticar em seguida.",
    ),
    question: lstr(
      "Quelle partie était la plus difficile pour toi ?",
      "Which part felt hardest for you?",
      undefined,
      "Qual parte foi mais difícil para você?",
    ),
    recommendationHeading: lstr(
      "YoPratiqo Coach te suggère",
      "YoPratiqo Coach suggests",
      undefined,
      "O Coach YoPratiqo sugere",
    ),
    changeAnswer: lstr("Changer ma réponse", "Change my answer", undefined, "Mudar minha resposta"),
    bridgeText: lstr(
      "YoPratiqo Coach t’aide à pratiquer à ton rythme. Un vrai professeur Pratiqo t’aide à parler pour vrai.",
      "YoPratiqo Coach helps you practice at your own pace. A real Pratiqo teacher helps you truly speak.",
      undefined,
      "O Coach YoPratiqo ajuda você a praticar no seu ritmo. Um professor de verdade da Pratiqo ajuda você a realmente falar.",
    ),
    bridgeCta: lstr(
      "Trouver un professeur",
      "Find a teacher",
      undefined,
      "Encontrar um professor",
    ),
    disclaimer: lstr(
      "Recommandations locales, sans envoi de données.",
      "Local recommendations, no data sent anywhere.",
      undefined,
      "Recomendações locais, nenhum dado é enviado.",
    ),
  },
} as const satisfies Record<string, Record<string, YoLocalizedString>>;
