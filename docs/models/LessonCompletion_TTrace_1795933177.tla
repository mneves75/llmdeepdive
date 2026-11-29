---- MODULE LessonCompletion_TTrace_1795933177 ----
EXTENDS Sequences, TLCExt, LessonCompletion, Toolbox, Naturals, TLC

_expression ==
    LET LessonCompletion_TEExpression == INSTANCE LessonCompletion_TEExpression
    IN LessonCompletion_TEExpression!expression
----

_trace ==
    LET LessonCompletion_TETrace == INSTANCE LessonCompletion_TETrace
    IN LessonCompletion_TETrace!trace
----

_inv ==
    ~(
        TLCGet("level") = Len(_TETrace)
        /\
        sTB = (TRUE)
        /\
        sLast = (FALSE)
        /\
        sComplete = (FALSE)
        /\
        pc = ("actLesson")
        /\
        sQuiz = (TRUE)
        /\
        otherTab = (1)
        /\
        prerenderWrite = (FALSE)
        /\
        active = (FALSE)
        /\
        lQuiz = (FALSE)
        /\
        prerendering = (FALSE)
        /\
        lTB = (TRUE)
        /\
        tbDs = (TRUE)
    )
----

_init ==
    /\ sLast = _TETrace[1].sLast
    /\ prerenderWrite = _TETrace[1].prerenderWrite
    /\ lTB = _TETrace[1].lTB
    /\ sComplete = _TETrace[1].sComplete
    /\ active = _TETrace[1].active
    /\ sTB = _TETrace[1].sTB
    /\ lQuiz = _TETrace[1].lQuiz
    /\ otherTab = _TETrace[1].otherTab
    /\ tbDs = _TETrace[1].tbDs
    /\ pc = _TETrace[1].pc
    /\ sQuiz = _TETrace[1].sQuiz
    /\ prerendering = _TETrace[1].prerendering
----

_next ==
    /\ \E i,j \in DOMAIN _TETrace:
        /\ \/ /\ j = i + 1
              /\ i = TLCGet("level")
        /\ sLast  = _TETrace[i].sLast
        /\ sLast' = _TETrace[j].sLast
        /\ prerenderWrite  = _TETrace[i].prerenderWrite
        /\ prerenderWrite' = _TETrace[j].prerenderWrite
        /\ lTB  = _TETrace[i].lTB
        /\ lTB' = _TETrace[j].lTB
        /\ sComplete  = _TETrace[i].sComplete
        /\ sComplete' = _TETrace[j].sComplete
        /\ active  = _TETrace[i].active
        /\ active' = _TETrace[j].active
        /\ sTB  = _TETrace[i].sTB
        /\ sTB' = _TETrace[j].sTB
        /\ lQuiz  = _TETrace[i].lQuiz
        /\ lQuiz' = _TETrace[j].lQuiz
        /\ otherTab  = _TETrace[i].otherTab
        /\ otherTab' = _TETrace[j].otherTab
        /\ tbDs  = _TETrace[i].tbDs
        /\ tbDs' = _TETrace[j].tbDs
        /\ pc  = _TETrace[i].pc
        /\ pc' = _TETrace[j].pc
        /\ sQuiz  = _TETrace[i].sQuiz
        /\ sQuiz' = _TETrace[j].sQuiz
        /\ prerendering  = _TETrace[i].prerendering
        /\ prerendering' = _TETrace[j].prerendering

\* Uncomment the ASSUME below to write the states of the error trace
\* to the given file in Json format. Note that you can pass any tuple
\* to `JsonSerialize`. For example, a sub-sequence of _TETrace.
    \* ASSUME
    \*     LET J == INSTANCE Json
    \*         IN J!JsonSerialize("LessonCompletion_TTrace_1795933177.json", _TETrace)

=============================================================================

 Note that you can extract this module `LessonCompletion_TEExpression`
  to a dedicated file to reuse `expression` (the module in the 
  dedicated `LessonCompletion_TEExpression.tla` file takes precedence 
  over the module `LessonCompletion_TEExpression` below).

---- MODULE LessonCompletion_TEExpression ----
EXTENDS Sequences, TLCExt, LessonCompletion, Toolbox, Naturals, TLC

expression == 
    [
        \* To hide variables of the `LessonCompletion` spec from the error trace,
        \* remove the variables below.  The trace will be written in the order
        \* of the fields of this record.
        sLast |-> sLast
        ,prerenderWrite |-> prerenderWrite
        ,lTB |-> lTB
        ,sComplete |-> sComplete
        ,active |-> active
        ,sTB |-> sTB
        ,lQuiz |-> lQuiz
        ,otherTab |-> otherTab
        ,tbDs |-> tbDs
        ,pc |-> pc
        ,sQuiz |-> sQuiz
        ,prerendering |-> prerendering
        
        \* Put additional constant-, state-, and action-level expressions here:
        \* ,_stateNumber |-> _TEPosition
        \* ,_sLastUnchanged |-> sLast = sLast'
        
        \* Format the `sLast` variable as Json value.
        \* ,_sLastJson |->
        \*     LET J == INSTANCE Json
        \*     IN J!ToJson(sLast)
        
        \* Lastly, you may build expressions over arbitrary sets of states by
        \* leveraging the _TETrace operator.  For example, this is how to
        \* count the number of times a spec variable changed up to the current
        \* state in the trace.
        \* ,_sLastModCount |->
        \*     LET F[s \in DOMAIN _TETrace] ==
        \*         IF s = 1 THEN 0
        \*         ELSE IF _TETrace[s].sLast # _TETrace[s-1].sLast
        \*             THEN 1 + F[s-1] ELSE F[s-1]
        \*     IN F[_TEPosition - 1]
    ]

=============================================================================



Parsing and semantic processing can take forever if the trace below is long.
 In this case, it is advised to uncomment the module below to deserialize the
 trace from a generated binary file.

\*
\*---- MODULE LessonCompletion_TETrace ----
\*EXTENDS IOUtils, LessonCompletion, TLC
\*
\*trace == IODeserialize("LessonCompletion_TTrace_1795933177.bin", TRUE)
\*
\*=============================================================================
\*

---- MODULE LessonCompletion_TETrace ----
EXTENDS LessonCompletion, TLC

trace == 
    <<
    ([sTB |-> FALSE,sLast |-> FALSE,sComplete |-> FALSE,pc |-> "bootTB",sQuiz |-> FALSE,otherTab |-> 0,prerenderWrite |-> FALSE,active |-> FALSE,lQuiz |-> FALSE,prerendering |-> TRUE,lTB |-> FALSE,tbDs |-> FALSE]),
    ([sTB |-> FALSE,sLast |-> FALSE,sComplete |-> FALSE,pc |-> "bootLesson",sQuiz |-> FALSE,otherTab |-> 0,prerenderWrite |-> FALSE,active |-> FALSE,lQuiz |-> FALSE,prerendering |-> TRUE,lTB |-> FALSE,tbDs |-> FALSE]),
    ([sTB |-> FALSE,sLast |-> FALSE,sComplete |-> FALSE,pc |-> "idle",sQuiz |-> FALSE,otherTab |-> 0,prerenderWrite |-> FALSE,active |-> FALSE,lQuiz |-> FALSE,prerendering |-> TRUE,lTB |-> FALSE,tbDs |-> FALSE]),
    ([sTB |-> TRUE,sLast |-> FALSE,sComplete |-> TRUE,pc |-> "idle",sQuiz |-> TRUE,otherTab |-> 1,prerenderWrite |-> FALSE,active |-> FALSE,lQuiz |-> FALSE,prerendering |-> TRUE,lTB |-> FALSE,tbDs |-> FALSE]),
    ([sTB |-> TRUE,sLast |-> FALSE,sComplete |-> TRUE,pc |-> "actTB",sQuiz |-> TRUE,otherTab |-> 1,prerenderWrite |-> FALSE,active |-> FALSE,lQuiz |-> FALSE,prerendering |-> FALSE,lTB |-> FALSE,tbDs |-> FALSE]),
    ([sTB |-> TRUE,sLast |-> FALSE,sComplete |-> FALSE,pc |-> "actLesson",sQuiz |-> TRUE,otherTab |-> 1,prerenderWrite |-> FALSE,active |-> FALSE,lQuiz |-> FALSE,prerendering |-> FALSE,lTB |-> TRUE,tbDs |-> TRUE])
    >>
----


=============================================================================

---- CONFIG LessonCompletion_TTrace_1795933177 ----
CONSTANTS
    MODE = "racy"
    MaxOtherTab = 2

INVARIANT
    _inv

CHECK_DEADLOCK
    \* CHECK_DEADLOCK off because of PROPERTY or INVARIANT above.
    FALSE

INIT
    _init

NEXT
    _next

CONSTANT
    _TETrace <- _trace

ALIAS
    _expression
=============================================================================
\* Generated on Sun Nov 29 03:19:42 BRT 2026