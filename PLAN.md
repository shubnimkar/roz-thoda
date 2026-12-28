# Build plan

| Day | Build | Done when |
|---|---|---|
| Dec 25 | Coach voice lines | The voice sounds good in both languages |
| Dec 26 | Secure live link, test that it does not hear itself, moving figure, 3 moves | 18 of 20 "stop / रुको" caught, no false triggers in 3 minutes |
| Dec 27 | Obstacle to plan with reasons, "my knee hurts", 24 moves | All 24 have animations, localized recordings and exclusions; constraint and browser checks pass |
| Dec 28 | Silent mode, polish, hosting that stays awake | 3 new people finish without help |
| Dec 29 | Test on a phone from scratch, demo video, README | No new features |

## How it works

1. Saaras listens live.
2. Sarvam 105B turns what you said into limits: minutes, space, chair, clothes, sore areas.
3. Plain code picks moves that pass every limit. The model never picks a move.
4. Bulbul speaks. Counts and common replies are recorded ahead so they play instantly.

Stop, pain and danger words are caught by plain code, never by the model.

The API key lives only on the server.

The 24-exercise implementation and verification plan is in [docs/EXERCISE-EXPANSION.md](docs/EXERCISE-EXPANSION.md).
