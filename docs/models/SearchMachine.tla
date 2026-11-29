---------------------------- MODULE SearchMachine ----------------------------
(***************************************************************************)
(* The Search dialog: the pure reducer in src/lib/machines/search-machine.ts *)
(* composed with the effect interpreter in src/lib/search-client.ts.       *)
(*                                                                         *)
(* Every JavaScript task boundary (a timer, a resolved promise, an awaited *)
(* call) is one TLA+ step, so TLC explores every interleaving of the       *)
(* reader's keystrokes with index loads and in-flight queries, including   *)
(* loads and queries that fail.  A dispatch and the synchronous effects it *)
(* runs are one atomic step, as they are on the browser's event loop.      *)
(*                                                                         *)
(* Inputs are abstracted to four values: empty, one character (too short  *)
(* to search) and two distinct searchable queries.                        *)
(***************************************************************************)
EXTENDS Naturals, Sequences, FiniteSets

CONSTANTS MaxSeq, MaxAttempt

Values == {"", "a", "ab", "cd"}
Searchable(v) == v \in {"ab", "cd"}
Attempts == 1..(MaxAttempt + 1)

VARIABLES
  st,        \* the reducer's SearchState
  input,     \* input.value
  timer,     \* seq of the pending debounce timer, 0 when none
  listSeq,   \* seq whose results the list shows, 0 when the list is empty
  pf,        \* `pagefind`: attempt number of the loaded module, 0 when null
  ip,        \* `indexPromise`: attempt it belongs to, 0 when null
  loads,     \* outcome of each load attempt
  queries,   \* executeQuery calls in flight
  syncFail   \* TRUE if RUN_QUERY ever found no module and no promise

vars == <<st, input, timer, listSeq, pf, ip, loads, queries, syncFail>>

Env == [timer |-> timer, listSeq |-> listSeq, pf |-> pf, ip |-> ip,
        loads |-> loads, queries |-> queries, syncFail |-> syncFail]

SetEnv(e) ==
  /\ timer' = e.timer /\ listSeq' = e.listSeq /\ pf' = e.pf /\ ip' = e.ip
  /\ loads' = e.loads /\ queries' = e.queries /\ syncFail' = e.syncFail

-----------------------------------------------------------------------------
(* Effects.  Every record carries the same fields so TLC can compare them. *)
Eff(t, a, q, n) == [t |-> t, a |-> a, q |-> q, n |-> n]
Cancel == Eff("CANCEL", 0, "", 0)
Clear == Eff("CLEAR", 0, "", 0)
Focus == Eff("FOCUS", 0, "", 0)
Sched(n) == Eff("SCHED", 0, "", n)
Load(a) == Eff("LOAD", a, "", 0)
Run(q, n) == Eff("RUN", 0, q, n)

(* startLoadIfNeeded *)
NeedsLoad(s) == s.ik \notin {"ready", "loading"}
WithLoad(s) == IF NeedsLoad(s) THEN [s EXCEPT !.ik = "loading", !.ia = s.ia + 1] ELSE s
LoadEffs(s) == IF NeedsLoad(s) THEN <<Load(s.ia + 1)>> ELSE <<>>

T(s, e) == [st |-> s, eff |-> e]

(* transitionSearch, event by event *)
Open(s, v) ==
  LET s1 == [WithLoad(s) EXCEPT !.open = TRUE] IN
  IF s.ik # "ready" /\ Searchable(v)
  THEN T([s1 EXCEPT !.qk = "searching", !.qt = v, !.qs = s.seq + 1, !.seq = s.seq + 1],
         LoadEffs(s) \o <<Clear, Run(v, s.seq + 1)>>)
  ELSE T(s1, LoadEffs(s))

Close(s) == T([s EXCEPT !.open = FALSE], <<>>)

Input(s, v) ==
  T([s EXCEPT !.seq = s.seq + 1, !.qk = "debouncing", !.qt = v, !.qs = s.seq + 1],
    <<Cancel, Clear, Sched(s.seq + 1)>>)

Debounced(s, v, n) ==
  IF n # s.seq THEN T(s, <<>>)
  ELSE IF ~Searchable(v) THEN T([s EXCEPT !.qk = "idle", !.qt = "", !.qs = 0], <<Clear>>)
  ELSE T([WithLoad(s) EXCEPT !.qk = "searching", !.qt = v, !.qs = n],
         <<Clear>> \o LoadEffs(s) \o <<Run(v, n)>>)

Submit(s, v) ==
  IF s.qk \in {"results", "empty"} /\ s.qt = v
  THEN T(s, IF s.qk = "results" THEN <<Cancel, Focus>> ELSE <<Cancel>>)
  ELSE IF ~Searchable(v)
  THEN T([s EXCEPT !.seq = s.seq + 1, !.qk = "idle", !.qt = "", !.qs = 0], <<Cancel, Clear>>)
  ELSE T([WithLoad(s) EXCEPT !.seq = s.seq + 1, !.qk = "searching", !.qt = v, !.qs = s.seq + 1],
         <<Cancel, Clear>> \o LoadEffs(s) \o <<Run(v, s.seq + 1)>>)

IndexLoaded(s, a) ==
  IF s.ik # "loading" \/ s.ia # a THEN T(s, <<>>)
  ELSE T([s EXCEPT !.ik = "ready", !.ia = a], <<>>)

IndexFailed(s, a) ==
  IF s.ik # "loading" \/ s.ia # a THEN T(s, <<>>)
  ELSE T([s EXCEPT !.ik = "unavailable", !.ia = a,
                   !.qk = IF s.qk = "searching" THEN "error" ELSE s.qk], <<>>)

QuerySucceeded(s, n, c) ==
  IF n # s.seq \/ s.qk # "searching" THEN T(s, <<>>)
  ELSE T([s EXCEPT !.qk = IF c > 0 THEN "results" ELSE "empty"], <<>>)

QueryFailed(s, n, broken) ==
  LET s1 == IF broken THEN [s EXCEPT !.ik = "unavailable"] ELSE s IN
  IF n # s.seq THEN T(s1, <<>>)
  ELSE T([s1 EXCEPT !.qk = IF s.qk = "searching" THEN "error" ELSE s.qk], <<>>)

-----------------------------------------------------------------------------
(* runEffect *)
Apply1(f, e) ==
  CASE f.t = "CANCEL" -> [e EXCEPT !.timer = 0]
    [] f.t = "CLEAR"  -> [e EXCEPT !.listSeq = 0]
    [] f.t = "FOCUS"  -> e
    [] f.t = "SCHED"  -> [e EXCEPT !.timer = f.n]
    [] f.t = "LOAD"   -> [e EXCEPT !.ip = f.a, !.loads[f.a] = "pending"]
    [] f.t = "RUN"    ->
         \* `pagefind ?? (indexPromise ? await indexPromise : null)`
         IF e.pf # 0 THEN [e EXCEPT !.queries = @ \cup {[s |-> f.n, q |-> f.q, ph |-> "run", x |-> e.pf]}]
         ELSE IF e.ip # 0 THEN [e EXCEPT !.queries = @ \cup {[s |-> f.n, q |-> f.q, ph |-> "await", x |-> e.ip]}]
         \* No module and no promise: executeQuery would dispatch from inside
         \* another dispatch's effect loop.  NoNestedDispatch says it never does.
         ELSE [e EXCEPT !.syncFail = TRUE]

RECURSIVE ApplyAll(_, _)
ApplyAll(fs, e) == IF fs = <<>> THEN e ELSE ApplyAll(Tail(fs), Apply1(Head(fs), e))

(* dispatch: reduce, then run the effects in order, from environment e0 *)
DispatchFrom(t, e0) == st' = t.st /\ SetEnv(ApplyAll(t.eff, e0))

-----------------------------------------------------------------------------
Init ==
  /\ st = [open |-> FALSE, ik |-> "unloaded", ia |-> 0,
           qk |-> "idle", qt |-> "", qs |-> 0, seq |-> 0]
  /\ input = ""
  /\ timer = 0 /\ listSeq = 0 /\ pf = 0 /\ ip = 0
  /\ loads = [a \in Attempts |-> "none"]
  /\ queries = {}
  /\ syncFail = FALSE

(* The reader *)
UserOpen == ~st.open /\ DispatchFrom(Open(st, input), Env) /\ UNCHANGED input
UserClose == st.open /\ DispatchFrom(Close(st), Env) /\ UNCHANGED input
UserType(v) == st.open /\ v # input /\ input' = v /\ DispatchFrom(Input(st, v), Env)
UserSubmit == st.open /\ DispatchFrom(Submit(st, input), Env) /\ UNCHANGED input

(* The browser *)
DebounceFire ==
  /\ timer # 0
  /\ DispatchFrom(Debounced(st, input, timer), [Env EXCEPT !.timer = 0])
  /\ UNCHANGED input

LoadOk(a) ==
  /\ loads[a] = "pending"
  /\ DispatchFrom(IndexLoaded(st, a), [Env EXCEPT !.pf = a, !.loads[a] = "ok"])
  /\ UNCHANGED input

LoadFail(a) ==
  /\ loads[a] = "pending"
  /\ DispatchFrom(IndexFailed(st, a), [Env EXCEPT !.pf = 0, !.ip = 0, !.loads[a] = "fail"])
  /\ UNCHANGED input

(* `await indexPromise` returns; the promise settled with its load attempt *)
AwaitResume(q) ==
  /\ q.ph = "await"
  /\ loads[q.x] \in {"ok", "fail"}
  /\ LET rest == queries \ {q} IN
       IF q.s # st.seq THEN queries' = rest /\ UNCHANGED <<st, timer, listSeq, pf, ip, loads, syncFail>>
       ELSE IF loads[q.x] = "fail"
         THEN DispatchFrom(QueryFailed(st, q.s, FALSE), [Env EXCEPT !.queries = rest])
         ELSE queries' = rest \cup {[q EXCEPT !.ph = "run"]} /\ UNCHANGED <<st, timer, listSeq, pf, ip, loads, syncFail>>
  /\ UNCHANGED input

(* pf.search and r.data() settle; c is the number of rendered results *)
QueryOk(q, c) ==
  /\ q.ph = "run"
  /\ LET rest == queries \ {q} IN
       IF q.s # st.seq THEN queries' = rest /\ UNCHANGED <<st, timer, listSeq, pf, ip, loads, syncFail>>
       ELSE DispatchFrom(QuerySucceeded(st, q.s, c),
                         [Env EXCEPT !.queries = rest, !.listSeq = IF c > 0 THEN q.s ELSE 0])
  /\ UNCHANGED input

(* the call throws: only the instance that failed is discarded *)
QueryThrow(q) ==
  /\ q.ph = "run"
  /\ LET broken == pf = q.x
         e0 == IF broken THEN [Env EXCEPT !.queries = queries \ {q}, !.pf = 0, !.ip = 0]
               ELSE [Env EXCEPT !.queries = queries \ {q}]
     IN DispatchFrom(QueryFailed(st, q.s, broken), e0)
  /\ UNCHANGED input

Reader == UserOpen \/ UserClose \/ UserSubmit \/ \E v \in Values : UserType(v)
Browser ==
  \/ DebounceFire
  \/ \E a \in Attempts : LoadOk(a) \/ LoadFail(a)
  \/ \E q \in queries : AwaitResume(q) \/ QueryThrow(q) \/ \E c \in {0, 1} : QueryOk(q, c)

Next == Reader \/ Browser

(* The browser always gets to run its pending tasks; the reader may stop. *)
Spec ==
  /\ Init /\ [][Next]_vars
  /\ WF_vars(DebounceFire)
  /\ \A a \in Attempts : WF_vars(LoadOk(a) \/ LoadFail(a))
  /\ WF_vars(\E q \in queries : AwaitResume(q) \/ QueryThrow(q) \/ \E c \in {0, 1} : QueryOk(q, c))

Bounds == st.seq <= MaxSeq /\ st.ia <= MaxAttempt

-----------------------------------------------------------------------------
(* Safety *)
NoNestedDispatch == ~syncFail

(* The query on screen is always the newest one: a stale answer cannot land. *)
QueryIsCurrent == st.qk # "idle" => st.qs = st.seq

(* Results in the list belong to the query the status describes. *)
ListMatchesStatus == listSeq # 0 => st.qk = "results" /\ st.qs = listSeq

(* "ready" always has a module behind it. *)
ReadyHasModule == st.ik = "ready" => pf = st.ia

(* "loading" always has a load in flight that will settle it. *)
LoadingIsInFlight == st.ik = "loading" => ip = st.ia /\ loads[st.ia] = "pending"

(* At most one load is ever in flight. *)
OneLoadAtATime == Cardinality({a \in Attempts : loads[a] = "pending"}) <= 1

(* Liveness: "Searching…" never stays on screen forever. *)
SearchSettles == (st.qk = "searching") ~> (st.qk # "searching")
=============================================================================
