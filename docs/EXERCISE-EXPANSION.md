# Expand Roz Thoda to 24 exercises

## Outcome

Keep short, hands-free sessions that adapt to today's constraints, with 24 complete exercises available to the deterministic planner. A session selects a subset; it does not prescribe all 24. Preserve existing exercise IDs and saved history.

## Team and ownership

1. Catalogue and planner: exercise metadata, doses, timing, body-state output, bounded session selection, safety/planner regression tests.
2. Figures: distinct SVG demonstrations for every addition, both coaches, smooth movement, stable support, finite geometry tests.
3. Voice content: names, instructions and explanations in English, Hindi and Marathi; check that spoken lines cannot trigger commands.
4. Integration: scalable session shortening, recordings for both coaches in all three languages, echo vocabulary, health disclosure, documentation, complete tests and browser review.

## Catalogue

Keep seated march, ankle stretch, mini-squats, calf raises, wall press-ups, standing side bend, neck turn and upper-body twist.

Add these 16:

| Seated | Free-standing, no chair | Chair-supported standing |
|---|---|---|
| Arm raises | Shoulder rolls | March |
| Chest stretch | Shoulder-blade squeeze | Sideways leg lift |
| Knee extensions | Elbow bends | Backward leg lift |
| Heel raises | Palm turns | Knee bends |
| Toe raises | Open and close hands | |
| Side bend | Neck tilt | |

The free-standing moves keep a session possible when there is no chair. People who must stay seated do not get them. When there is no chair, neck turn is also done standing, so a sore arm still has one move; it counts as the same exercise, not a 25th.

## Implementation sequence

1. Confirm IDs and the body-state contract across parallel work; use published NHS movement guidance and document our adaptations.
2. Replace both subset enumerations: planning at startup and shortening during a session. Keep predictable ordering, time limits, pain exclusions, posture constraints and recent-move variety.
3. Add all metadata, animations and three-language content. Keep support visible during standing exercises; distinguish small hand and foot motions clearly.
4. Generate missing recordings using the existing Sarvam workflow. Validate audio decoding and coverage; refresh recognition vocabulary from recordings.
5. Update the doctor-clearance description and safety catalogue so they cover the larger repertoire.
6. Run unit, exhaustive constraint, performance, content, recording and browser checks. Inspect every demonstration, and fix failures before delivery.

## Acceptance gates

- Exactly 24 exercises, each with a name, cue, explanation, animation and explicit sore-area exclusions.
- Both coaches and all three languages have usable recordings for every added line.
- Counts, holds, side changes and pace changes stay synchronized and bilateral sets remain equal.
- Every constraint combination still produces permitted movements or the existing rest outcome.
- Planning and shortening stay bounded at 24 exercises and respond without freezing the UI.
- Existing stop, pain, danger, quiet mode and microphone-loss flows pass regression checks.
- Browser review covers all 24 demonstrations plus representative phone layouts and languages.
- No push. Report any remaining real-device, language or clinical review limitations explicitly.

## Guidance and limits

Movement references are listed in SAFETY.md. Published exercises inform movement selection, not clinical validation of this application's doses, combinations or exclusions. Our reduced repetitions/holds and conservative exclusion rules remain product choices. A clinician has not reviewed the programme.

## Verification completed

- 193 unit tests passed, including exhaustive constraint combinations, timing/count/side-change regressions, catalogue and recording coverage, and bounded planner/shortening checks.
- Full Chrome sweep on 27 December, after the chair-free change: 305 checks, 609 assertions, zero failures. An additional offline-audio quiet-mode check passed after switching missing-clip timing to the measured duration manifest.
- All 24 exercises passed individual browser playback/rendering/count/pause/resume checks across representative phone layouts, languages and both coaches. A contact sheet of all 24 demonstrations was inspected.
- 864 MP3 files have measured positive durations. All 288 added clips decoded completely; the 38 subsequently revised clips also decoded completely.
- Real Saaras replay caught Marathi seated-word truncations and an English name mishearing. Reworded and regenerated those lines without weakening stop detection. The follow-up replay produced 1,551 partial/final transcripts across 12 streams with zero actionable safety or session commands.
- Independent review compared 240 resumed-session shortening cases with exhaustive selection; all matched.
- No push or commit was made. Existing unrelated files were left alone.

Real-phone microphone/echo behavior, fluent-speaker review of the new translations and clinical review remain outside these automated checks. The existing recent-session policy favours short movements in four-minute sessions; availability in the catalogue does not guarantee every movement appears in that default rotation.
