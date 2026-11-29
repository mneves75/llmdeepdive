-------------------------- MODULE LessonCompletion --------------------------
(***************************************************************************)
(* The lesson-completion record under speculative prerendering.            *)
(*                                                                         *)
(* Three scripts share one page, in the order the build emits them         *)
(* (TeachBack, LessonQuiz, Lesson; module scripts run in document order,  *)
(* and tests/rendered-html.test.mjs pins it).  Lesson owns the rule:      *)
(* `ldd:complete` is true exactly when the stored teach-back meets the     *)
(* rule and the stored quiz answer is right.                               *)
(*                                                                         *)
(* A page may start prerendered (hover) and activate later (click).  While *)
(* it waits, another tab can change the same storage keys.  Each listener  *)
(* is its own step, which is finer than the browser (one task runs them   *)
(* all), so every safety result here also holds for the real ordering.    *)
(*                                                                         *)
(* MODE "fixed" is the shipped code: Lesson's own `active` flag gates      *)
(* writes.  MODE "racy" gates them on document.prerendering instead, the   *)
(* first version of 0.20, and TLC finds the withdrawal it allows.  MODE    *)
(* "unguarded" is 0.19, which never had to think about prerendering: TLC   *)
(* finds the hover that writes the learner's records.                      *)
(***************************************************************************)
EXTENDS Naturals

CONSTANTS MODE, MaxOtherTab

VARIABLES
  sTB, sQuiz, sComplete, sLast,  \* localStorage
  prerendering,                  \* document.prerendering
  pc,                            \* which script or listener runs next
  tbDs,                          \* the teach-back's data-complete
  lTB, lQuiz, active,            \* Lesson's own variables
  prerenderWrite,                \* the page wrote while prerendering
  otherTab                       \* writes made by another tab so far

vars == <<sTB, sQuiz, sComplete, sLast, prerendering, pc, tbDs, lTB, lQuiz,
          active, prerenderWrite, otherTab>>

Rule(tb, quiz) == tb /\ quiz

(* May Lesson write right now? *)
CanWrite(act) ==
  CASE MODE = "fixed" -> act
    [] MODE = "racy" -> ~prerendering
    [] MODE = "unguarded" -> TRUE  \* 0.19: no prerender guard at all

(* Lesson's sync(): write the record from its own two halves. *)
Sync(tb, quiz, act) ==
  /\ sComplete' = IF CanWrite(act) THEN Rule(tb, quiz) ELSE sComplete
  /\ prerenderWrite' = (prerenderWrite \/ (CanWrite(act) /\ prerendering))

RecordVisit(act) == sLast' = IF CanWrite(act) THEN TRUE ELSE sLast

-----------------------------------------------------------------------------
Init ==
  /\ sTB \in BOOLEAN /\ sQuiz \in BOOLEAN
  /\ sComplete = Rule(sTB, sQuiz)
  /\ sLast = FALSE
  /\ prerendering \in BOOLEAN
  /\ pc = "bootTB"
  /\ tbDs = FALSE /\ lTB = FALSE /\ lQuiz = FALSE /\ active = FALSE
  /\ prerenderWrite = FALSE
  /\ otherTab = 0

(* TeachBack boots: reads its text, renders; its event finds no listener yet. *)
BootTB ==
  /\ pc = "bootTB"
  /\ tbDs' = sTB /\ pc' = "bootLesson"
  /\ UNCHANGED <<sTB, sQuiz, sComplete, sLast, prerendering, lTB, lQuiz, active, prerenderWrite, otherTab>>

(* Lesson boots: reads both halves, records the visit, syncs. *)
BootLesson ==
  /\ pc = "bootLesson"
  /\ LET act == ~prerendering IN
       /\ active' = act /\ lTB' = tbDs /\ lQuiz' = sQuiz
       /\ RecordVisit(act) /\ Sync(tbDs, sQuiz, act)
  /\ pc' = "idle"
  /\ UNCHANGED <<sTB, sQuiz, prerendering, tbDs, otherTab>>

(* The click: the browser activates the prerendered page. *)
Activate ==
  /\ pc = "idle" /\ prerendering
  /\ prerendering' = FALSE /\ pc' = "actTB"
  /\ UNCHANGED <<sTB, sQuiz, sComplete, sLast, tbDs, lTB, lQuiz, active, prerenderWrite, otherTab>>

(* TeachBack's prerenderingchange listener: hydrate, render, dispatch
   ldd:teach-back, which Lesson's listener turns into a sync. *)
ActTB ==
  /\ pc = "actTB"
  /\ tbDs' = sTB /\ lTB' = sTB
  /\ Sync(sTB, lQuiz, active)
  /\ pc' = "actLesson"
  /\ UNCHANGED <<sTB, sQuiz, sLast, prerendering, lQuiz, active, otherTab>>

(* Lesson's prerenderingchange listener. *)
ActLesson ==
  /\ pc = "actLesson"
  /\ active' = TRUE /\ lTB' = tbDs /\ lQuiz' = sQuiz
  /\ RecordVisit(TRUE) /\ Sync(tbDs, sQuiz, TRUE)
  /\ pc' = "idle"
  /\ UNCHANGED <<sTB, sQuiz, prerendering, tbDs, otherTab>>

(* The learner edits the teach-back or answers the quiz on the live page. *)
TypeTB(v) ==
  /\ pc = "idle" /\ ~prerendering
  /\ sTB' = v /\ tbDs' = v /\ lTB' = v
  /\ Sync(v, lQuiz, active)
  /\ UNCHANGED <<sQuiz, sLast, prerendering, pc, lQuiz, active, otherTab>>

AnswerQuiz(b) ==
  /\ pc = "idle" /\ ~prerendering
  /\ sQuiz' = b /\ lQuiz' = b
  /\ Sync(lTB, b, active)
  /\ UNCHANGED <<sTB, sLast, prerendering, pc, tbDs, lTB, active, otherTab>>

(* Another tab on the same lesson changes it while this page waits unseen. *)
OtherTab(tb, quiz) ==
  /\ prerendering /\ otherTab < MaxOtherTab
  /\ sTB' = tb /\ sQuiz' = quiz /\ sComplete' = Rule(tb, quiz)
  /\ otherTab' = otherTab + 1
  /\ UNCHANGED <<sLast, prerendering, pc, tbDs, lTB, lQuiz, active, prerenderWrite>>

(* A reload, or a fresh navigation that may itself be prerendered. *)
Reload(pre) ==
  /\ pc = "idle" /\ ~prerendering
  /\ prerendering' = pre /\ pc' = "bootTB"
  /\ tbDs' = FALSE /\ lTB' = FALSE /\ lQuiz' = FALSE /\ active' = FALSE
  /\ UNCHANGED <<sTB, sQuiz, sComplete, sLast, prerenderWrite, otherTab>>

Next ==
  \/ BootTB \/ BootLesson \/ Activate \/ ActTB \/ ActLesson
  \/ \E v \in BOOLEAN : TypeTB(v) \/ AnswerQuiz(v) \/ Reload(v)
  \/ \E tb, quiz \in BOOLEAN : OtherTab(tb, quiz)

Spec == Init /\ [][Next]_vars /\ WF_vars(BootTB \/ BootLesson \/ ActTB \/ ActLesson)

-----------------------------------------------------------------------------
(* Hovering a link never writes the learner's records. *)
NoWriteWhilePrerendering == ~prerenderWrite

(* A settled, visible page agrees with storage, and has recorded the visit. *)
SettledIsConsistent ==
  (pc = "idle" /\ ~prerendering) => (sComplete = Rule(sTB, sQuiz) /\ sLast)

(* The page removes a completion only when its halves really stopped passing. *)
NeverWithdrawnWhileValid ==
  [][(sComplete /\ ~sComplete') => ~Rule(sTB', sQuiz')]_vars

(* A prerendered page that is opened settles. *)
ActivationSettles == (pc = "actTB") ~> (pc = "idle")
=============================================================================
