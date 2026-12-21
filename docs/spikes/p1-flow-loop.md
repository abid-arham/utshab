# P1.2: can one WhatsApp Flow serve 10 questions plus "play again"?

**Verdict: yes in Flow Builder's preview. Not confirmed on a phone, because Meta blocks our account from sending Flows.**

Tested 19–20 December 2026 with a draft Flow (Flow JSON 7.3, data API 3.0) and a throwaway endpoint behind a tunnel.

## How it works

Meta forbids a screen routing to itself, loops and backward routes. The endpoint can still answer with the screen the player is already on, which redraws it with new data. So the Flow has two screens, `QUESTION → RESULT`, and:

- each answer returns `QUESTION` again with the next question;
- after question 10, `QUESTION` shows the score with "আবার খেলুন" and "শেষ করুন";
- "আবার খেলুন" returns question 1, and "শেষ করুন" goes to `RESULT`.

## What we saw in the preview

- Two full 10-question games completed. Option ids were unique per question, and the client always sent ids from the current question, so each redraw did show new data.
- "আবার খেলুন" started a second game in the same Flow.
- No answer left over from an earlier question was ever submitted.
- After pressing back, the preview sent a new `INIT` and the game restarted at question 1.

## If we build this

- **Resume on `INIT`.** Otherwise a player can see the questions, press back and replay for a clean score.
- Put `data_api_version` in the Flow JSON. Flow Builder requires it, although Meta's error-code page says otherwise.
- The public key must be uploaded through the Graph API. Flow Builder has no field for it.

## What blocked the phone test

Sending the draft failed with `139000 Blocked by Integrity`. The Flow's health status said "WABA is below mid trust tier", and the business is not verified. Meta doesn't document how to raise the tier; business verification is our best guess.

## Not tested

- Any real phone, including Bangla rendering and speed on mobile data (P1.4, P1.6).
- Whether screen changes are billed (P1.3).
- The fallback of ten chained screens, which passed only our own endpoint test. It can't offer "play again", because that needs a backward route.

## What this means for P1.7

The Flow design is sound, but we can't ship or test it until Meta lifts the block. Messenger is the first channel instead ([p1-messenger.md](p1-messenger.md)).
