---------------------------- MODULE ThemeMachine ----------------------------
(***************************************************************************)
(* Explicit theme selection and storage machine                            *)
(* (src/lib/machines/theme-machine.ts).                                    *)
(*                                                                         *)
(* MODE = "fixed": corrupt stored values fall back to "auto" with no write *)
(* on load (safe under Speculation Rules prerendering).                    *)
(* MODE = "bug": rewrites localStorage on load when a corrupt value is     *)
(* encountered, violating NoWriteOnLoad.                                 *)
(***************************************************************************)
CONSTANTS MODE

Modes == {"light", "auto", "dark"}
StoredValues == {"light", "auto", "dark", "corrupt"}

VARIABLES mode, systemDark, saveFailed, wroteOnLoad

vars == <<mode, systemDark, saveFailed, wroteOnLoad>>

Normalize(v) == IF v \in {"light", "dark"} THEN v ELSE "auto"

Init ==
  /\ mode = "auto"
  /\ systemDark \in BOOLEAN
  /\ saveFailed = FALSE
  /\ wroteOnLoad = FALSE

HandleInit(stored, sysDark) ==
  /\ mode' = Normalize(stored)
  /\ systemDark' = sysDark
  /\ saveFailed' = FALSE
  /\ wroteOnLoad' = IF MODE = "bug" /\ stored = "corrupt" THEN TRUE ELSE wroteOnLoad

SetMode(m) ==
  /\ mode' = m
  /\ saveFailed' = FALSE
  /\ UNCHANGED <<systemDark, wroteOnLoad>>

SystemChange(sysDark) ==
  /\ systemDark' = sysDark
  /\ UNCHANGED <<mode, saveFailed, wroteOnLoad>>

StorageResult(ok) ==
  /\ saveFailed' = ~ok
  /\ UNCHANGED <<mode, systemDark, wroteOnLoad>>

Next ==
  \/ \E st \in StoredValues, sd \in BOOLEAN : HandleInit(st, sd)
  \/ \E m \in Modes : SetMode(m)
  \/ \E sd \in BOOLEAN : SystemChange(sd)
  \/ \E ok \in BOOLEAN : StorageResult(ok)

Spec == Init /\ [][Next]_vars

-----------------------------------------------------------------------------
TypeOK ==
  /\ mode \in Modes
  /\ systemDark \in BOOLEAN
  /\ saveFailed \in BOOLEAN
  /\ wroteOnLoad \in BOOLEAN

NoWriteOnLoad == ~wroteOnLoad

MetaConsistency ==
  LET meta == IF mode = "auto" THEN "light dark" ELSE mode
  IN meta \in {"light", "dark", "light dark"}

EffectiveThemeConsistency ==
  LET eff == IF mode \in {"light", "dark"} THEN mode ELSE IF systemDark THEN "dark" ELSE "light"
  IN eff \in {"light", "dark"}
=============================================================================
