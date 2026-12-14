----------------------------- MODULE ExplorerUI -----------------------------
(***************************************************************************)
(* Explicit UI state machine for the Anatomy explorer port selection,      *)
(* isolate toggle, and 64-layer Qwen3.8-27B layer/context selector         *)
(* (src/lib/machines/explorer-ui-machine.ts).                              *)
(*                                                                         *)
(* MODE = "fixed": clearing or un-porting selection resets `isolated`.     *)
(* MODE = "bug": leaves `isolated = TRUE` when a component/port without    *)
(* a matching port clears selection, violating IsolateRequiresPort.        *)
(***************************************************************************)
EXTENDS Integers

CONSTANTS MODE

Components == {"c1", "c2"}
DefaultComp == "c1"

VARIABLES
  componentId, selectedPortId, isolated, layer, contextIdx

vars == <<componentId, selectedPortId, isolated, layer, contextIdx>>

qwenLayerKind(l) == IF l % 4 = 3 THEN "attention" ELSE "linear_recurrent"

Init ==
  /\ componentId = DefaultComp
  /\ selectedPortId = DefaultComp
  /\ isolated = FALSE
  /\ layer = 2
  /\ contextIdx = 0

SelectComponent(id, hasPort) ==
  /\ componentId' = id
  /\ selectedPortId' = IF hasPort THEN id ELSE "none"
  /\ isolated' = IF hasPort \/ MODE = "bug" THEN isolated ELSE FALSE
  /\ UNCHANGED <<layer, contextIdx>>

SelectPort(id, isComp) ==
  /\ componentId' = IF id # "none" /\ isComp THEN id ELSE componentId
  /\ selectedPortId' = id
  /\ isolated' = IF id # "none" \/ MODE = "bug" THEN isolated ELSE FALSE
  /\ UNCHANGED <<layer, contextIdx>>

ToggleIsolate ==
  /\ \/ /\ selectedPortId = "none"
        /\ UNCHANGED vars
     \/ /\ selectedPortId # "none"
        /\ isolated' = ~isolated
        /\ UNCHANGED <<componentId, selectedPortId, layer, contextIdx>>

Reset ==
  /\ componentId' = DefaultComp
  /\ selectedPortId' = DefaultComp
  /\ isolated' = FALSE
  /\ UNCHANGED <<layer, contextIdx>>

SetLayer(l) ==
  /\ layer' = IF l < 0 THEN 0 ELSE IF l > 63 THEN 63 ELSE l
  /\ UNCHANGED <<componentId, selectedPortId, isolated, contextIdx>>

SetContextIdx(idx) ==
  /\ contextIdx' = IF idx < 0 THEN 0 ELSE IF idx > 4 THEN 4 ELSE idx
  /\ UNCHANGED <<componentId, selectedPortId, isolated, layer>>

Next ==
  \/ \E id \in Components, hp \in BOOLEAN : SelectComponent(id, hp)
  \/ \E id \in Components \cup {"none"}, ic \in BOOLEAN : SelectPort(id, ic)
  \/ ToggleIsolate
  \/ Reset
  \/ \E l \in {0, 1, 2, 3, 4, 62, 63, -1, 64} : SetLayer(l)
  \/ \E idx \in {-1, 0, 1, 2, 3, 4, 5} : SetContextIdx(idx)

Spec == Init /\ [][Next]_vars

-----------------------------------------------------------------------------
TypeOK ==
  /\ componentId \in Components
  /\ selectedPortId \in (Components \cup {"none"})
  /\ isolated \in BOOLEAN
  /\ layer \in 0..63
  /\ contextIdx \in 0..4

IsolateRequiresPort == isolated => (selectedPortId # "none")

LayerKindRatio ==
  (qwenLayerKind(layer) = "attention") <=> (layer % 4 = 3)
=============================================================================
