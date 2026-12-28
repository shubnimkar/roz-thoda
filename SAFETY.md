# Safety rules

Based on desk research of published guidance, done on 25 December 2026. **No physiotherapist or doctor has checked these rules.** Items marked (ours) are our own cautious choice, not something a source says.

Roz Thoda is for adults. It cannot see you, check your form or detect a fall, and it says so before the first session.

## Before the first session

One screen lists the points below, with a "None of these" button. Ask again if the person says their health has changed, after Help or dizziness, and after six months (ours). The earlier ticks are filled in. The wording and the outcomes are ours.

| If this applies | Then |
|---|---|
| Chest pain or unusual breathlessness, at rest or when active | No session until a doctor has checked it. This is remembered |
| Heart condition, stroke, kidney disease, diabetes, high blood pressure or lung condition | Check with a doctor first. The screen names the moves to ask about. Then the person can confirm all moves, or only the seated ones |
| Pregnant, recent surgery, birth or broken bone, or a spine fracture at any time | Same |
| A doctor has limited their exercise | Same |
| Fainted, or fell more than once, in the last year | Same, and seated moves only |
| One fall, or feeling unsteady, in the last year | Seated moves only |

Before every session: "Any chest pain, dizziness, trouble breathing, or feeling ill today?" In voice mode the mic stays on while the coach asks, and the person can interrupt. Playback-reference echo detection and scoped transcript filtering stop the coach’s own question being treated as the answer. The answer is good for two hours, also past midnight (ours). Either answer below means no exercise today. Chest pain, dizziness or breathlessness opens the Help screen. Only feeling ill, such as a cold, opens the rest screen.

People who chose to talk can also answer aloud (ours). Explicit health confirmation is required:

- A clear general denial goes on, such as "no", "नहीं, सब ठीक है", "नाही", or "I don't have any of those symptoms". Readiness alone ("let's go", "ready", "I'm fine") never clears this question. The coach says "Okay, none of those today", so that a mishearing is noticed.
- Code checks urgent symptoms before commands. At this pre-session question, a scoped explicit denial such as "no chest pain" is not itself an emergency, but it does not deny the other symptoms. The app asks for clarification. "No chest pain, but I am dizzy" still opens Help. During exercise the conservative urgent-word detection is unchanged. A bare "yes" still opens Help.
- Longer natural replies may be interpreted by Sarvam using the current question. Clearance still requires a grounded, explicit general denial, checked in code; the model cannot turn readiness, uncertainty, or denial of one symptom into clearance.
- A "yes" or an illness said aloud counts more than a tap on "No" just after it.
- Unclear replies keep the safety question active. It is spoken once more without closing the mic. The person may interrupt it; subsequent unclear replies leave the mic available and show the clarification. Buttons remain available.

Rest lasts until the next morning and at least 12 hours (ours). Rest after Help or dizziness cannot be undone from the main screen. "I pressed this by mistake" is offered only on the Help and dizzy screens themselves.

If a tap on "Call 112" does not open the phone, the screen says to dial it on any phone, or to ask someone near.

## Choosing today's moves (ours)

The person says or taps what is in the way. Sarvam 105B only points at the words that mean something, such as "office clothes". Our code checks that those words were really said, then picks the moves. The model never picks a move.

| What is in the way | What changes |
|---|---|
| Something is sore | Every move that uses the area is left out. Pain words are caught by plain code, whatever the model says |
| Pain, but not where | It asks which part. No session until they say. Somewhere else or all over means rest today |
| Must stay seated | Seated moves only. The free-standing moves are left out too |
| Tired or no mood | Gentle pace, 3 minutes at most. No exercises marked effortful, including supported standing leg work, unless nothing easier is left |
| Two minutes or less | Seated moves only, because getting up and sitting down would be most of it. If every seated move uses a sore area, a short standing one |
| No time | 3 minutes, or the minutes they give. "Meeting in five minutes" leaves 2 minutes to get there |
| Must be quiet | No voice. Only the lines for help, dizziness and leg pain are still spoken. A session can also be started without sound |
| Office or tight clothes | No exercises marked as needing loose clothing: mini-squats, ankle stretch, or supported sideways/backward leg lifts and knee bends |
| No free wall | No wall press-ups |
| No sturdy chair | Free-standing and wall moves only. If nothing suitable is left but a chair would help, for example with a sore leg, it asks for one |
| Ill, for example a fever | No session. Rest today |

If something was sore last time, the app asks how it is before choosing. Without a clear "better", it still counts as sore, and good news about another part does not count. After "better", every session that day is a light one, also after closing the app (ours). A sore place is asked about however long ago it was (ours). This is remembered only on the person's own phone.

## During a session

Plain code catches these words, never the model. The red button always works.

| What happens | What the app does |
|---|---|
| "Stop", and "enough", "no more", "नको" or "रहने दो" said alone | Pauses. The person can resume |
| The mic is lost for 4 seconds, when they chose to talk. A server that freezes with the connection open is noticed after up to 6 seconds, so the pause comes within about 10. A mic that gives no sound at all from the start, such as a muted headset, counts as lost after 5 seconds | Pauses, and the coach and the screen say why (ours). Short losses in a row are added up. Resume then goes on without the mic |
| Chest pain, a heart attack, trouble breathing, choking, fainting, face droop, arm weakness, sudden numbness, an arm that will not lift, trouble speaking, blurred sight, a racing heart, cold sweat, blacking out, or "emergency" | Ends the session with no resume, and shows Help with 112 |
| Dizzy or light-headed, about to fall, lost balance, shaky, or everything going dark | "Sit or lie down now." Ends the session. No more moves today. Help is one tap away |
| Feeling sick or vomiting | The same as dizzy (ours) |
| Knee, hip, leg, ankle or foot pain, without a chair or during a free-standing move | "Sit or lie down now." Ends the session. Rest today, because support may not be in reach (ours) |
| Knee, hip, leg, ankle or foot pain | Stops the move: "Hold the chair. Take the weight off that leg. When you feel steady, come round and sit down slowly." At the wall it says to lean on the wall, then go to the chair slowly. The rest is seated |
| Knee locks, gives way or is swollen | The same steps as leg pain, and the screen says to finish and see a doctor today if it locks, gives way, is badly swollen or can't take weight |
| Arm, back or neck pain | Stops that move and skips every move that uses the area. The screen offers Get help, also when a leg hurts too, because heart pain can spread there |
| An injury without the word pain, such as "my knee buckled", "twisted my ankle" or "कमर अकड़ गई" | The same as pain there |
| Pain, but not where, for example "cramp" | Stops, and asks which part, also when another part is resting already |
| Ill, for example "I have a fever" | Ends the session. Rest today. Common words are caught by plain code, so also when Sarvam 105B does not answer |
| Headache, stomach ache, or pain somewhere else or all over | "Sit or lie down now." Ends the session. Rest today (ours) |

### Changing the session in the middle (ours)

A person can say "I'm tired", "two minutes left", "the baby is asleep", "I need to sit", "next", "how many left?" or "go back". They can also ask "am I doing it right?", "why this move?", "how do I do it?", "say that again" and "what's next?". The answers are recorded lines, and nothing about the session changes. The coach cannot see, so it never says "yes, that is right". Common phrases are matched by plain code. Anything else goes to Sarvam 105B, which only points at the person's words, as it does before a session.

- Pain, danger and stop are checked first, by plain code. What the model says about sore places is ignored here.
- A change only makes the session easier, shorter or quieter. "Go back" undoes the last change, but never brings back a move that uses a sore area. A skipped move comes back where it adds the least sitting down and standing up (ours).
- "No chair" in the middle ends the session and offers a new plan without one. With a sore leg already known, it means rest today. If something is waiting on a sore-place screen, that screen stays.
- "Slower" makes a paused session slower but does not start it: it may be about the TV. Only "start" and the like go on.
- An arm or leg that has "fallen asleep" stops the move like pain there. "Numb" opens Help.
- The mic can hear the coach in the same sentence. Any pain still stops the move at once, but the coach's own line, such as "turn your head", does not count as the sore place. If no place is left, the app asks which part hurts.
- If the model says the person is ill, the session ends and we rest today.
- If nothing suitable is left, the session ends.

### Notes

- "My chest hurts" is always a danger word, never a sore area.
- When something said opens a screen, taps are ignored for about a second, because they were meant for the screen before. On Help only "I pressed this by mistake" waits, the call button does not.
- "I pressed this by mistake" on the Help screen goes back to the safety question, never straight to the session. If they were already resting, it goes back to rest.
- "No chest pain" opens Help too, on purpose: "No, chest pain" sounds the same.
- On the question screen, "I helped my mother" and "no help at home today" do not open Help. "Help me", "I fell", "I can't get up" and every other danger word still do. "I fell behind on work" and "I can't move my meeting" can open it too, on purpose: a fall must not wait for the end of the sentence. While moving, all of them open it.
- A sore part is only cleared by the question "How is it today?", also one they said aloud a moment ago (ours). One they only ticked by hand can be unticked at once. "Forget everything" on the profile page asks the health questions again before the next session, and what rests today stays resting until that is over.
- After leg pain the skip list still applies. Only suitable seated movements remain; arm, neck and trunk choices also depend on the other sore areas. Finishing early is always offered.

## Moves

The 24-move catalogue keeps the original eight IDs in order, followed by seated and free-standing upper-body and mobility additions, then supported standing leg movements. Skipped moves drop out and the order stays. Short sessions use a subset, not the full catalogue.

| Move | Start with | Key cue | Skip if this is sore (ours) |
|---|---|---|---|
| Seated march | 5 each leg | Hold the seat; keep torso upright | knee, hip, back, shoulder, wrist, elbow, hand |
| Point and flex (ankle stretch) | 2 sets of 5 each side | Raised straight leg; point then draw toes back | knee, hip, back, ankle, foot, shoulder, wrist, elbow, hand |
| Mini-squats | 5 | Both hands on chair back; small squat | knee, hip, back, ankle, foot, shoulder, wrist, elbow, hand |
| Calf raises | 5 | Both hands on chair back; lift heels slowly | knee, ankle, foot, calf, shoulder, wrist, elbow, hand |
| Wall press-ups | 5 | Hands flat on wall; bend and straighten elbows | shoulder, wrist, elbow, hand |
| Standing side bend | 3 each side; hold 2 sec | Slide hand down side; chair within reach | back, hip, knee, ankle, foot |
| Neck turn | 3 each side; hold 5 sec | Shoulders relaxed; turn head and return | neck |
| Upper-body twist | 5 each side; hold 5 sec | Feet flat; hips stay still | back, shoulder, neck |
| Seated arm raises | 5 | Raise both arms out and up only comfortably; lower | shoulder, elbow, wrist, hand, neck, back |
| Seated arm opening | 5 | Open arms gently; no forced arch | shoulder, back, neck |
| Shoulder rolls | 5 | Small backward shoulder circles | shoulder, neck, back |
| Shoulder-blade squeeze | 5 | Draw shoulder blades gently together; release | shoulder, back, neck |
| Elbow bends | 5 | Elbows by sides; bend and lower both forearms | shoulder, elbow, wrist, hand |
| Palm turns | 5 | Elbows by sides at right angles; palms up then down | elbow, wrist, hand |
| Open and close hands | 5 | Stand; elbows by sides at right angles; open hands and make loose fists | wrist, hand |
| Seated knee extension | 5 each side | Hold the seat; straighten one knee; lower before changing legs | knee, hip, back, ankle, foot, shoulder, wrist, elbow, hand |
| Seated heel raises | 5 | Feet beneath knees; toes stay down as heels lift | knee, ankle, foot, calf |
| Seated toe raises | 5 | Heels stay down as toes lift | knee, ankle, foot, calf |
| Seated side bend | 2 each side; hold 3 sec | Hips stay on seat; slide hand down side | back, hip, shoulder, neck |
| Neck tilt | 2 each side; hold 3 sec | Gently tilt ear toward shoulder; no hand pulling | neck, shoulder |
| Supported march | 5 each leg | Both hands on chair; alternate small knee lifts | knee, hip, back, ankle, foot, calf, shoulder, wrist, elbow, hand |
| Sideways leg lift | 5 each side | Both hands on chair; leg sideways without leaning | knee, hip, back, ankle, foot, calf, shoulder, wrist, elbow, hand |
| Backward leg lift | 5 each side | Both hands on chair; small backward lift without arching | knee, hip, back, ankle, foot, calf, shoulder, wrist, elbow, hand |
| Standing knee bends | 5 each side | Both hands on chair; bend knee to bring heel backward | knee, hip, back, ankle, foot, calf, shoulder, wrist, elbow, hand |
| Neck turn, standing (only when there is no chair) | 3 each side; hold 5 sec | Feet apart; turn head and return | neck |

- Shoulder rolls, shoulder-blade squeeze, elbow bends, palm turns, open and close hands and neck tilt are done standing, with no chair (ours).
- Chair: solid, no wheels, does not slip, no arms for seated moves.
- Every move: only as far as is comfortable. Breathe normally (ours).
- The original eight follow the cited NHS amounts, except wall press-ups (one set of five is ours). For the sixteen additions, five repetitions, two-sided sets and the shorter three-second holds are our conservative starting doses, not source prescriptions. Arm opening is dynamic rather than a long static hold; neck tilt uses no hand pressure.
- Any movement relying on chair/seat support excludes sore shoulders, wrists, elbows and hands. These exclusions and all combinations are our rules, not clinically validated screening.
- New movements were selected from published guidance checked on 27 December 2026. The sources describe movements; they do not validate this app or its voice-only coaching.

## Sources

- NHS exercises: [sitting](https://www.nhs.uk/live-well/exercise/sitting-exercises/), [strength](https://www.nhs.uk/live-well/exercise/strength-exercises/), [flexibility](https://www.nhs.uk/live-well/exercise/flexibility-exercises/)
- NHS symptoms: [chest pain](https://www.nhs.uk/symptoms/chest-pain/), [breathlessness](https://www.nhs.uk/symptoms/shortness-of-breath/), [fainting](https://www.nhs.uk/symptoms/fainting/), [dizziness](https://www.nhs.uk/symptoms/dizziness/), [knee pain](https://www.nhs.uk/symptoms/knee-pain/), [stroke](https://www.nhs.uk/conditions/stroke/symptoms/)
- [Royal Osteoporosis Society: exercising safely](https://theros.org.uk/information-and-support/exercise/how-to-exercise-safely-for-bones/)
- [World falls guidelines](https://pmc.ncbi.nlm.nih.gov/articles/PMC9523684/)
- [112 guidelines, Ministry of Home Affairs](https://www.mha.gov.in/files/inline-documents/GuidelinesERSS20_03112026.pdf)

## Added movement references (27 December 2026)

- Arm raises and arm opening: [NHS sitting exercises](https://www.nhs.uk/live-well/exercise/sitting-exercises/).
- Knee extensions, seated heel/toe raises and seated arm movement: [North Tees chair exercises](https://www.nth.nhs.uk/resources/chair-exercises/).
- Elbow bends: [University Hospitals Sussex chair and arm exercises](https://www.uhsussex.nhs.uk/resources/chair-exercises-with-seated-arm-exercises/).
- Palm turns and opening/closing hands: [Leeds wrist exercises](https://www.leedsth.nhs.uk/patients/resources/wrist-exercises/).
- Shoulder rolls, shoulder-blade movement, seated sideways reach, supported marching and supported leg work: [Kingston and Richmond home exercise programme](https://www.kingstonandrichmond.nhs.uk/patients-and-families/patient-leaflets/home-exercise-programme-falls-prevention).
- Sideways/backward leg lifts: [NHS strength exercises](https://www.nhs.uk/live-well/exercise/strength-exercises/).
- Neck tilt: [NHS flexibility exercises](https://www.nhs.uk/live-well/exercise/flexibility-exercises/), adapted without hand pressure.

## Natural replies and asynchronous interpretation (ours)

Literal stop, pain, dizziness and emergency detection still runs locally before any network interpretation, including partial transcripts. Context-aware interpretation is a fallback for natural start/resume requests, instruction questions, remembered-pain replies, equipment availability and posture confirmations. It returns a bounded action and a verbatim evidence quote, never exercise instructions or a new plan. Both server and browser validate the action against the current screen. Existing planner, health restrictions and pain recovery rules still choose the moves.

After a leg-pain unloading prompt, readiness cannot resume the session: the person must confirm they are already sitting. "I'm on the chair" is accepted; "I'm going to sit" and "I'm behind the chair" are not. Arrival during an ordinary location transition is acknowledged without skipping instructions or repetitions.

A new user speech turn, partial safety report, button action, screen change, session change or microphone closure cancels pending interpretation. Pure playback echo and delayed counting do not steal a pending user turn. Late replies cannot resume after a stop or pain report. Unknown remembered-pain replies are clarified instead of being stored as soreness. On interpreter failure the screen stays active, the failure is explained, and known local commands and buttons remain usable. Existing origin checks, request bounds, timeouts and rate limits also protect the interpretation endpoint. Transcripts are not logged or persisted by it.

## Interruptible playback (ours)

Voice mode uses one capture stream across prompts and active screens. Local acoustic activity uses the echo-cancelled microphone and the actual coach playback reference. Acoustic activity alone does not prove speech: early interruption requires both local residual activity and a Saaras speech-start confidence of at least 0.75. A low/missing confidence event cannot create an exercise hold. All microphone frames continue to STT, and recognized partial/final stop and symptom reports remain independent of this gate. Missing activity events fall back to interruption on the first transcript. A confirmed user turn cancels prompt playback and suspends the exercise clock. Echo/noise without a user transcript never grants safety clearance. For an overlapping transcript, only an entire known prompt may be removed; a lone symptom or ambiguous short prefix is preserved. New symptom/stop words outside the playback phrase still go through the local safety checks, even when acoustic echo is present.

An ordinary handled request may release only its own exercise hold after speech ends and processing finishes. A newer interruption, stop, pain, emergency screen, muted/lost microphone or navigation prevents an older answer from restarting exercise. Detected user speech without a complete intelligible answer leaves exercise paused. Paused users can hear a requested explanation without starting the exercise clock.

Explicit Mute mic releases capture and pauses movement. Unmute is an explicit action; finishing, returning home or leaving the page also releases capture. A language change reconnects STT without acquiring a second microphone stream. On a hidden page, exercise pauses while capture stays connected where the browser permits; browser/OS suspension is treated as a loss of listening. No background motion is automatically resumed on return.
