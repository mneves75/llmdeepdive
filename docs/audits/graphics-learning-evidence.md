# Can a learner predict the next state?

**Pilot one change in lesson 7.4.** Before showing which tokens survive top-p filtering, ask learners to predict the cutoff. Keep the original probabilities visible for comparison. The test of success is whether they can explain a different distribution later. This memo proposes an experiment. No learners have been tested here.

## What the experiments support

The studies below concern university students learning from short explanations. None establishes an effect size for asynchronous, bilingual LLM lessons, or compares a 3D course map with a diagram.

| Design decision | Controlled comparison and result | Limit on the inference |
| --- | --- | --- |
| Signal which label belongs to which mark | [Ozcelik et al. (2009), abstract and method excerpts](https://doi.org/10.1016/j.compedu.2009.03.002) compared color-coded and conventional materials with 52 undergraduates. The color-coded group did better on retention and transfer. Eye movements suggested more efficient matching between text and illustration. | The gaze data suggest a mechanism. They do not establish that more color helps or that learners can decode an unlabeled legend. Test a repeated token name and a matching outline. |
| Ask for a prediction | [Hegarty, Kriz & Cate (2003), experiment 1](https://tecfa.unige.ch/tecfa/teaching/methodo/hegarty03.pdf#page=19) assigned 100 undergraduates to four conditions balanced for spatial ability. Those asked to infer how a toilet tank worked from phase diagrams identified an average of 5.74 plausible faults versus 4.66 without prediction. The treatments showed no significant effect on questions about component functions. | The exercise included several questions, diagrams and spoken reasoning. A single click may do less. Hold the diagrams fixed and vary the prompt. |
| Let learners set the pace | [Mayer & Chandler (2001), experiment 2, table 1](https://tecfa.unige.ch/tecfa/teaching/methodo/Mayer_Chandler01.pdf#page=6) gave 29 college students two presentations of a narrated explanation of lightning. Those advancing through 16 segments generated 5.73 acceptable solutions on average versus 3.71 after continuous presentations. Recall showed no significant difference. | The comparison bundles pauses with control over timing. It gives no optimal step count for reading. Pause where the mathematical operation changes. |
| Decide whether motion adds information | [Hegarty et al. (2003), experiments 2–3](https://tecfa.unige.ch/tecfa/teaching/methodo/hegarty03.pdf#page=26) found no significant comprehension advantage for animation with commentary over a static diagram with equivalent text. Without commentary, animation showed no clear advantage over three phase diagrams among 58 undergraduates in experiment 3. | The first comparison also changed the verbal medium. A nonsignificant result cannot establish equivalence. Compare motion against informative stills with identical explanations, keeping all other interactions fixed. |

## Worked design for sampling

The [existing figure](../../src/lib/figures/7-inference-and-efficiency.ts) compares two presets that change multiple settings. Keep that comparison for application. For a causal question, change only top-p. Derive lesson values from [the shared sampling implementation](../../src/lib/sampling-math.ts) in both languages.

1. **Show the starting state.** Keep candidates in descending probability order. Place the token, probability and running total together. Give the chosen threshold in text. Leave temperature fixed, min-p at zero and top-k large enough to include every candidate.
2. **Invite a prediction.** “Which token is the last one kept? Why?” / “Qual é o último token que fica? Por quê?” Allow a mental answer and an immediate reveal. A native HTML disclosure needs no script, saved answer or change to lesson completion.
3. **Show the boundary.** Mark the first row whose running total reaches or exceeds the threshold. Keep that row. Label the removed rows and show how dividing by the retained total restores a sum of one. Explain that the eventual draw is still random when several candidates survive. Keep both states available for inspection.
4. **Try a new case.** For an independent assessment item, give probabilities of 50%, 30% and 20% with a threshold of 75%. Keeping only the first would leave 50%, so keep the first two. Their new probabilities are 62.5% and 37.5%. A learner who discards the crossing token has identified a specific misconception. In pt-BR the answers display as 62,5% and 37,5%.

## Access checks before a learner trial

- Use HTML for every label and the ordered values. Make the conclusion and relationships available in reading order with the SVG hidden. Test keyboard-only reveal and return, screen reader output, and label wrapping at narrow widths in both locales. See [WAI complex images](https://www.w3.org/WAI/tutorials/images/complex/), [WCAG 2.2 keyboard](https://www.w3.org/TR/WCAG22/#keyboard) and [use of color](https://www.w3.org/TR/WCAG22/#use-of-color).
- Default to stable states. Under [SC 2.2.2, level A](https://www.w3.org/TR/WCAG22/#pause-stop-hide), nonessential moving content that starts automatically, lasts more than five seconds and runs alongside other content needs a pause, stop or hide mechanism. The five-second condition does not apply to the separate auto-update rule.
- Respect reduced motion and preserve the same evidence when transitions are disabled. Disabling nonessential interaction-triggered motion is [SC 2.3.3, level AAA](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html). Check that the task still works without JavaScript.

## How the proposal could fail

Run a small moderated walkthrough first. Ask novices in each language to find the cutoff and explain what happens to the removed mass. Include keyboard and reduced-motion users. Resolve mistranslations and access failures before comparing outcomes. A walkthrough can expose confusion but cannot estimate an instructional effect.

For a controlled trial, randomly assign learners within language and prior-knowledge bands to the same figures, boundaries, reveal control and feedback. One group predicts before revealing. The other receives a neutral invitation to inspect the values. Use the same time allowance. Have bilingual reviewers check that neither version hints at the answer.

- **Primary outcome** — proportion solving an unseen problem after a proposed one-week delay, unaided. Require the correct surviving set, a reason for including the crossing row and correct renormalization. Use new values and a different number of candidates. Score against a fixed key with condition concealed.
- **Secondary checks** — immediate transfer on a separate item, completion time, missed follow-ups and incorrect cutoff explanations by locale. Keep the delayed item out of practice. Report group sizes, attrition and the difference in success rates with a confidence interval. Clicks and course completion cannot establish transfer.
- **Decision** — before recruitment set the smallest gain worth the extra time and size the study accordingly. If the interval rules out that gain, retain the simpler version. If it spans harm and worthwhile benefit, call the result inconclusive. Investigate any locale-specific access failure before rollout. Test motion separately only if learners still struggle to track the state change.

Keep the production site unchanged during evaluation. Use a separate, consented session with locally scored exercises. An observer can tally anonymous pass counts by group without collecting learner text. Do not transmit answers, add analytics or use local progress records as research data.
