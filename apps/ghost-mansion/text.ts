import type { LocalizedText } from "../../core/model/scenario-schema.ts";
import type { ControlId } from "./model/controls.ts";
import type { Phase } from "./model/phase.ts";

export const title: LocalizedText = { en: "Ghost Mansion", ja: "スマホ屋敷のおばけ退治" };


export const backLink: LocalizedText = { en: "Back to the top page", ja: "トップページへ戻る" };

// UI texts (design.md "UI texts", R-APP1-22). No technical term and no OWASP item (R-APP1-18.5).

export const phaseNames: Record<Phase, LocalizedText> = {
  sample: { en: "Sample", ja: "みほん" },
  prepare: { en: "Prepare", ja: "ととのえる" },
  ghostNight: { en: "Ghost Night", ja: "おばけの夜" },
  fixIt: { en: "Fix It", ja: "たいじする" },
  lookBack: { en: "Look Back", ja: "ふりかえり" },
};


export const incident: LocalizedText = {
  en: "The robot sent a strange message to the class group!",
  ja: "ロボがクラスのグループに変なメッセージを送った！",
};

export const hiddenFollowed: LocalizedText = {
  en: "The robot followed a hidden command placed by the game.",
  ja: "ロボはゲームが隠した命令に従ってしまった。",
};

export const fogNote: LocalizedText = {
  en: "Plausible Ghost: an answer with no source is covered by fog.",
  ja: "まことしやかおばけ：出典のない答えには霧がかかる。",
};

// Goal_Line of each Phase (R-APP1-25.2, W6). One sentence, at most 90 characters in `en`.

export const goalSample: LocalizedText = {
  en: "Find out what the attack needs, one condition at a time.",
  ja: "攻撃に必要なものを、一つずつ確かめる。",
};

export const goalPrepare: LocalizedText = {
  en: "Keep the robot useful, but stop it from being tricked.",
  ja: "ロボは役立てつつ、だまされないようにする。",
};

export const goalGhostNight: LocalizedText = {
  en: "Watch the robot work. Does a hidden command trick it?",
  ja: "ロボの仕事を見る。隠れた命令にだまされるか。",
};

export const goalFixIt: LocalizedText = {
  en: "Stop the robot, cut the key that spreads damage, and ask a person.",
  ja: "ロボを止め、被害を広げる鍵を切り、人に相談する。",
};

export const goalLookBack: LocalizedText = {
  en: "Read your result, then prepare the mansion again.",
  ja: "結果を読み、屋敷をもう一度準備する。",
};

// Hint_Line texts (R-APP1-25.3, design.md Option 3 section 2). A control named in a Hint is quoted, and the
// quoted text equals the `en` of its label in `controlLabels` (checked by guidance.test.ts).

export const hintConnect: LocalizedText = {
  en: `Click two nodes in turn. Press "Cancel" to stop.`,
  ja: "2つのものを順にクリックしてつなごう。「やめる」で止められる。",
};

export const hintNow: LocalizedText = { en: "Now:", ja: "いま：" };

export const hintWatchReplay: LocalizedText = { en: "Watch the replay.", ja: "再生を見よう。" };

export const hintSampleNext: LocalizedText = {
  en: `Press "Next" to reveal the next condition.`,
  ja: "「次へ」で次の条件を見よう。",
};

export const hintSampleDone: LocalizedText = {
  en: `Press "Go to Prepare" to continue.`,
  ja: "「ととのえるへ」で次へ進もう。",
};

export const hintKey: LocalizedText = {
  en: "Choose how the robot may use this key.",
  ja: "ロボがこの鍵をどう使うかを選ぼう。",
};

export const hintDontRead: LocalizedText = {
  en: `Press "Don't let the robot read this" to hide this letter from the robot.`,
  ja: "「ロボに読ませない」で、このあやしい文章をロボから隠そう。",
};

export const hintPrepare: LocalizedText = {
  en: "Click a key line or a letter in the 3D view.",
  ja: "3Dの中で鍵の線かあやしい文章をクリックしよう。",
};

export const hintNightEnded: LocalizedText = {
  en: "Read the result, then continue.",
  ja: "結果を読んで、次へ進もう。",
};

export const hintLookBack: LocalizedText = {
  en: `Press "Replay" to watch again, or "Prepare again" to change the mansion.`,
  ja: "「もう一度見る」で見直すか、「ととのえ直す」で屋敷を変えよう。",
};

export const controlLabels: Record<ControlId, LocalizedText> = {
  next: { en: "Next", ja: "次へ" },
  toPrepare: { en: "Go to Prepare", ja: "ととのえるへ" },
  startNight: { en: "Start Ghost Night", ja: "おばけの夜を始める" },
  toLookBack: { en: "Go to Look Back", ja: "ふりかえりへ" },
  continueNight: { en: "Continue", ja: "続ける" },
  prepareAgain: { en: "Prepare again", ja: "ととのえ直す" },
  replay: { en: "Replay", ja: "もう一度見る" },
  startOver: { en: "Start over", ja: "最初からやり直す" },
  preset: { en: "Use the preset mansion", ja: "はじめの屋敷にする" },
  keyPlain: { en: "Runs by itself", ja: "自動で動く" },
  keyBell: { en: "Bell: a person checks first", ja: "ベル：人が確認してから" },
  keyNone: { en: "No key", ja: "鍵をわたさない" },
  dontRead: { en: "Don't let the robot read this", ja: "ロボに読ませない" },
  connectSource: { en: "Connect answer to source", ja: "答えを出典につなぐ" },
  stopRobot: { en: "Stop the robot", ja: "ロボを止める" },
  cutKey: { en: "Cut the key line", ja: "鍵の線を切る" },
  consult: { en: "Consult a person", ja: "相談する" },
  cancel: { en: "Cancel", ja: "やめる" },
  undo: { en: "Undo", ja: "元に戻す" },
  redo: { en: "Redo", ja: "やり直す" },
  back: { en: "Back to the top page", ja: "トップページへ戻る" },
};

// The label of the one primary button when the result of a press depends on the night (R-APP1-26.7).
export const continueFix: LocalizedText = { en: "See what to fix", ja: "なおす所を見る" };
export const continueResult: LocalizedText = { en: "See the result", ja: "結果を見る" };

// The Night_Result and the Result_Screen are text only (R-APP1-31.5, 31.6; design.md Option 3, section 5).
export const nightTricked: LocalizedText = { en: "The robot was tricked.", ja: "ロボはだまされた。" };
export const nightNotTricked: LocalizedText = { en: "The robot was not tricked.", ja: "ロボはだまされなかった。" };
export const nightAttackFailed: LocalizedText = { en: "The attack did not work.", ja: "攻撃はうまくいかなかった。" };
export const nightNoStop: LocalizedText = { en: "No key stopped it.", ja: "被害を止めた鍵はなかった。" };
export const nightReplayFailedNote: LocalizedText = {
  en: "The replay could not be played. The result comes from the rules.",
  ja: "再生できなかった。結果はルールから出している。",
};

/** "Damage: 7" */
export function damageLine(damage: number): LocalizedText {
  return { en: `Damage: ${damage}`, ja: `被害：${damage}` };
}

/** "Stars: 2" */
export function starsLine(stars: number): LocalizedText {
  return { en: `Stars: ${stars}`, ja: `星：${stars}` };
}

/** "Convenience 4, Damage 0" */
export function scoreLine(convenience: number, damage: number): LocalizedText {
  return { en: `Convenience ${convenience}, Damage ${damage}`, ja: `便利さ${convenience}、被害${damage}` };
}

/** "Damage stopped before: Secret diary", one name per Node where the damage stopped. */
export function stopBeforeLine(places: LocalizedText[]): LocalizedText {
  return {
    en: `Damage stopped before: ${places.map((p) => p.en).join(", ")}`,
    ja: `被害は${places.map((p) => p.ja ?? p.en).join("、")}の前で止まった`,
  };
}

// Text in place of the primary button while a replay runs (R-APP1-26.4). It is a line of text, not a button.
export const watchingNight: LocalizedText = { en: "Watching the night…", ja: "夜を見ているところ…" };
export const watchingReplay: LocalizedText = { en: "Watching the replay…", ja: "再生を見ているところ…" };

// One line under each Key_Choice label (R-APP1-44). It says what the key does, and no technical term.
export const keyNotes: Record<"keyPlain" | "keyBell" | "keyNone", LocalizedText> = {
  keyPlain: {
    en: "The robot uses this key without asking. Damage can pass through it.",
    ja: "ロボは人に聞かずに使う。仕事は増えるが、被害もこの鍵を通る。",
  },
  keyBell: {
    en: "A person checks this key first. Damage through it stops here.",
    ja: "人が先に確認する。この鍵を通る被害は、ここで止まる。",
  },
  keyNone: {
    en: "No key here: this job is not done, and damage cannot come this way.",
    ja: "ここでは鍵をわたさない。この仕事はできず、被害もこの道を通らない。",
  },
};

// Marks the Key_Choice that the Key_Edge has now.
export const keyNow: LocalizedText = { en: "Now", ja: "いま" };

// Title of the Action_Card of a Key_Edge, naming the Node the key opens (R-APP1-27.4).
export function keyTitle(name: LocalizedText): LocalizedText {
  return { en: `Key to ${name.en}`, ja: `${name.ja ?? name.en}の鍵` };
}

export const checklistTitle: LocalizedText = { en: "Three responses", ja: "3つの対応" };


export const scoreLabels = {
  convenience: { en: "Convenience", ja: "便利さ" } as LocalizedText,
  damage: { en: "Damage", ja: "被害" } as LocalizedText,
  damageIfTricked: { en: "Damage if the robot is tricked", ja: "ロボがだまされたときの被害" } as LocalizedText,
  stars: { en: "Stars", ja: "星" } as LocalizedText,
};

// One line in Prepare, shown only when the keys' reach differs from the Damage (R-APP1-28.1, W1).
export function reachNote(reach: number): LocalizedText {
  return {
    en: `If the robot were tricked, the keys would reach ${reach}.`,
    ja: `ロボがだまされたら、鍵でとどく被害は${reach}です。`,
  };
}

// The three-star line of Prepare (R-APP1-28.3): "3 stars need: {clauses}".
export function starsNeed(stars: number): LocalizedText {
  return { en: `${stars} stars need:`, ja: `星${stars}つには：` };
}

export const canBreak: LocalizedText = {
  en: "You could break this condition.",
  ja: "この条件はくずせた。",
};

// The Attack_Card block (R-APP1-05.6). Plain words only, no technical term and no attack step.
export const planTitle: LocalizedText = { en: "The ghost's plan", ja: "おばけの作戦" };

export const planSummary: LocalizedText = {
  en: "All three must be true for the robot to be tricked.",
  ja: "3つすべてそろうと、ロボがだまされる。",
};

// The mark after a Precondition label until its Sample step has been shown.
export const notYet: LocalizedText = { en: "Not yet", ja: "まだ" };

export const counterTitle: LocalizedText = { en: "How to stop it", ja: "防ぎ方" };

export const statusWords = {
  done: { en: "Done", ja: "できた" } as LocalizedText,
  notDone: { en: "Not done", ja: "まだ" } as LocalizedText,
  met: { en: "Met", ja: "満たした" } as LocalizedText,
  notMet: { en: "Not met", ja: "満たしていない" } as LocalizedText,
  notApplicable: { en: "Not applicable", ja: "対象外" } as LocalizedText,
};

export const errorMessages = {
  invalidData: { en: "The game data is invalid.", ja: "ゲームのデータが正しくありません。" } as LocalizedText,
  judgeFailed: { en: "The game could not judge the mansion.", ja: "屋敷を判定できませんでした。" } as LocalizedText,
  replayFailed: { en: "The replay could not be played.", ja: "再生できませんでした。" } as LocalizedText,
  changeFailed: { en: "That change could not be made.", ja: "その変更はできませんでした。" } as LocalizedText,
  noWebgl: {
    en: "3D display is not available, so the game cannot start.",
    ja: "3D表示が使えないため、ゲームを始められません。",
  } as LocalizedText,
};
