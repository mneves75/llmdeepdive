----------------------------- MODULE WebGLStage -----------------------------
(***************************************************************************)
(* Explicit lifecycle state machine for lazy-loaded Three.js WebGL stages  *)
(* (src/lib/machines/webgl-stage-machine.ts + stage-driver.ts).            *)
(*                                                                         *)
(* MODE = "fixed": shipped reducer. A stage only mounts when its container *)
(* has non-zero geometry (`visible`), `navigateerror` always clears        *)
(* `leaving`, and real failures after load or mount always report errors.  *)
(*                                                                         *)
(* MODE = "bug": reintroduces the missing `navigateerror` cleanup, causing *)
(* a later real import failure to be silently dropped as a navigation.     *)
(***************************************************************************)
EXTENDS Naturals

CONSTANTS MODE

Phases == {"idle", "loading", "ready", "running", "paused",
           "contextLost", "interrupted", "fallback", "disposed"}
SupportVals == {"null", "true", "false"}

VARIABLES
  phase, supported, inView, visible, motionPaused, leaving, actuallyLeaving,
  poisoned, mounted, reportedError, reloaded, mountedHidden, missedError

vars == <<phase, supported, inView, visible, motionPaused, leaving, actuallyLeaving,
          poisoned, mounted, reportedError, reloaded, mountedHidden, missedError>>

Init ==
  /\ phase = "idle"
  /\ supported = "null"
  /\ inView = FALSE
  /\ visible = FALSE
  /\ motionPaused \in BOOLEAN
  /\ leaving = FALSE
  /\ actuallyLeaving = FALSE
  /\ poisoned = FALSE
  /\ mounted = FALSE
  /\ reportedError = FALSE
  /\ reloaded = FALSE
  /\ mountedHidden = FALSE
  /\ missedError = FALSE

CanStep == phase # "disposed"

Dispose ==
  /\ CanStep
  /\ phase' = "disposed"
  /\ leaving' = FALSE
  /\ actuallyLeaving' = FALSE
  /\ mounted' = FALSE
  /\ UNCHANGED <<supported, inView, visible, motionPaused, poisoned,
                 reportedError, reloaded, mountedHidden, missedError>>

NavigateStart ==
  /\ CanStep
  /\ leaving' = TRUE
  /\ actuallyLeaving' = TRUE
  /\ UNCHANGED <<phase, supported, inView, visible, motionPaused, poisoned,
                 mounted, reportedError, reloaded, mountedHidden, missedError>>

NavigateError ==
  /\ CanStep
  /\ actuallyLeaving' = FALSE
  /\ leaving' = IF MODE = "fixed" THEN FALSE ELSE leaving
  /\ UNCHANGED <<phase, supported, inView, visible, motionPaused, poisoned,
                 mounted, reportedError, reloaded, mountedHidden, missedError>>

Pageshow(persisted) ==
  /\ CanStep
  /\ leaving' = FALSE
  /\ actuallyLeaving' = FALSE
  /\ reloaded' = IF persisted /\ poisoned THEN TRUE ELSE reloaded
  /\ UNCHANGED <<phase, supported, inView, visible, motionPaused, poisoned,
                 mounted, reportedError, reloaded, mountedHidden, missedError>>

\* Driver probes WebGL once when `supported = "null"` and the stage becomes visible in `idle`.
ProbeResult(sup) ==
  /\ CanStep
  /\ phase = "idle" /\ supported = "null" /\ inView /\ visible /\ ~leaving
  /\ supported' = sup
  /\ phase' = IF sup = "false" THEN "fallback" ELSE "loading"
  /\ UNCHANGED <<inView, visible, motionPaused, leaving, actuallyLeaving, poisoned,
                 mounted, reportedError, reloaded, mountedHidden, missedError>>

ViewChange(iv, vis) ==
  /\ CanStep
  /\ inView' = iv
  /\ visible' = vis
  /\ \/ /\ phase = "idle" /\ iv /\ vis /\ ~leaving /\ supported # "null"
        /\ phase' = IF supported = "false" THEN "fallback" ELSE "loading"
        /\ UNCHANGED <<supported, motionPaused, leaving, actuallyLeaving, poisoned,
                       mounted, reportedError, reloaded, mountedHidden, missedError>>
     \/ /\ phase = "ready" /\ vis
        /\ phase' = IF motionPaused THEN "paused" ELSE "running"
        /\ mounted' = TRUE
        /\ mountedHidden' = (mountedHidden \/ ~vis)
        /\ UNCHANGED <<supported, motionPaused, leaving, actuallyLeaving, poisoned,
                       reportedError, reloaded, missedError>>
     \/ /\ phase = "running" /\ ~vis
        /\ phase' = "paused"
        /\ UNCHANGED <<supported, motionPaused, leaving, actuallyLeaving, poisoned,
                       mounted, reportedError, reloaded, mountedHidden, missedError>>
     \/ /\ phase = "paused" /\ vis /\ iv /\ ~motionPaused
        /\ phase' = "running"
        /\ UNCHANGED <<supported, motionPaused, leaving, actuallyLeaving, poisoned,
                       mounted, reportedError, reloaded, mountedHidden, missedError>>
     \/ /\ ~(phase = "idle" /\ iv /\ vis /\ ~leaving /\ supported # "null")
        /\ ~(phase = "ready" /\ vis)
        /\ ~(phase = "running" /\ ~vis)
        /\ ~(phase = "paused" /\ vis /\ iv /\ ~motionPaused)
        /\ UNCHANGED <<phase, supported, motionPaused, leaving, actuallyLeaving, poisoned,
                       mounted, reportedError, reloaded, mountedHidden, missedError>>

LoadOk ==
  /\ CanStep
  /\ phase = "loading"
  /\ \/ /\ ~visible
        /\ phase' = "ready"
        /\ UNCHANGED <<supported, inView, visible, motionPaused, leaving, actuallyLeaving, poisoned,
                       mounted, reportedError, reloaded, mountedHidden, missedError>>
     \/ /\ visible
        /\ phase' = IF motionPaused THEN "paused" ELSE "running"
        /\ mounted' = TRUE
        /\ mountedHidden' = (mountedHidden \/ ~visible)
        /\ UNCHANGED <<supported, inView, visible, motionPaused, leaving, actuallyLeaving, poisoned,
                       reportedError, reloaded, missedError>>

LoadFail ==
  /\ CanStep
  /\ phase = "loading"
  /\ \/ /\ leaving
        /\ phase' = "interrupted"
        /\ poisoned' = TRUE
        /\ missedError' = (missedError \/ ~actuallyLeaving)
        /\ UNCHANGED <<supported, inView, visible, motionPaused, leaving, actuallyLeaving,
                       mounted, reportedError, reloaded, mountedHidden>>
     \/ /\ ~leaving
        /\ phase' = "fallback"
        /\ reportedError' = TRUE
        /\ UNCHANGED <<supported, inView, visible, motionPaused, leaving, actuallyLeaving, poisoned,
                       mounted, reloaded, mountedHidden, missedError>>

MountFail ==
  /\ CanStep
  /\ mounted
  /\ mounted' = FALSE
  /\ \/ /\ leaving
        /\ phase' = "interrupted"
        /\ poisoned' = TRUE
        /\ missedError' = (missedError \/ ~actuallyLeaving)
        /\ UNCHANGED <<supported, inView, visible, motionPaused, leaving, actuallyLeaving,
                       reportedError, reloaded, mountedHidden>>
     \/ /\ ~leaving
        /\ phase' = "fallback"
        /\ reportedError' = TRUE
        /\ UNCHANGED <<supported, inView, visible, motionPaused, leaving, actuallyLeaving, poisoned,
                       reloaded, mountedHidden, missedError>>

SetMotionPaused(p) ==
  /\ CanStep
  /\ motionPaused' = p
  /\ phase' = IF phase = "running" /\ p THEN "paused"
              ELSE IF phase = "paused" /\ ~p /\ visible /\ inView THEN "running"
              ELSE phase
  /\ UNCHANGED <<supported, inView, visible, leaving, actuallyLeaving, poisoned,
                 mounted, reportedError, reloaded, mountedHidden, missedError>>

ContextLost ==
  /\ CanStep
  /\ mounted
  /\ phase' = "contextLost"
  /\ UNCHANGED <<supported, inView, visible, motionPaused, leaving, actuallyLeaving, poisoned,
                 mounted, reportedError, reloaded, mountedHidden, missedError>>

ContextRestored ==
  /\ CanStep
  /\ phase = "contextLost" /\ mounted
  /\ phase' = IF visible /\ ~motionPaused THEN "running" ELSE "paused"
  /\ UNCHANGED <<supported, inView, visible, motionPaused, leaving, actuallyLeaving, poisoned,
                 mounted, reportedError, reloaded, mountedHidden, missedError>>

DisposedIdle ==
  /\ phase = "disposed"
  /\ UNCHANGED vars

Next ==
  \/ Dispose
  \/ NavigateStart
  \/ NavigateError
  \/ \E per \in BOOLEAN : Pageshow(per)
  \/ \E sup \in {"true", "false"} : ProbeResult(sup)
  \/ \E iv, vis \in BOOLEAN : ViewChange(iv, vis)
  \/ LoadOk
  \/ LoadFail
  \/ MountFail
  \/ \E p \in BOOLEAN : SetMotionPaused(p)
  \/ ContextLost
  \/ ContextRestored
  \/ DisposedIdle

Spec == Init /\ [][Next]_vars

-----------------------------------------------------------------------------
TypeOK ==
  /\ phase \in Phases
  /\ supported \in SupportVals
  /\ inView \in BOOLEAN
  /\ visible \in BOOLEAN
  /\ motionPaused \in BOOLEAN
  /\ leaving \in BOOLEAN
  /\ poisoned \in BOOLEAN
  /\ mounted \in BOOLEAN
  /\ reportedError \in BOOLEAN

NeverMountHidden == ~mountedHidden

MountedMatchesPhase ==
  mounted <=> (phase \in {"running", "paused", "contextLost"})

PoisonedImpliesInterrupted ==
  poisoned => (phase = "interrupted" \/ phase = "disposed")

NoSilentError ==
  ~missedError /\ ((phase = "fallback" /\ supported = "true") => reportedError)

DisposedTerminal ==
  [][(phase = "disposed") => (phase' = "disposed" /\ ~mounted')]_vars
=============================================================================
