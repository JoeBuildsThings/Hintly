# Send page as a note card (part 2)

Approved by Joseph on 2026-12-20.

## Intent

`/u/[username]` reads like a form. Make writing a message feel like writing a note to a person, using the same card craft as the inbox message page, so more visitors start and finish a message.

## Design

- One raised card (`rounded-2xl border border-line bg-raised`, amber left bar like `/inbox/[id]`). Inside: a monogram, `@username` as the page `h1`, the display name, the opener chips, the borderless writing area, and a footer row with the anonymity line and the counter. "Send anonymously" sits below the card.
- Monogram: the first character (grapheme) of the display name, else of the username, uppercased, on an amber circle. Decorative (`aria-hidden`). No photos.
- Openers, in the sender's voice, fixed: "Honestly…", "First impression:", "Unpopular opinion about you:", "I never told you…". Shown only while the box is empty. Tapping one fills the box with the phrase plus a space and puts the cursor at the end.
- Paused inbox: the same card with the pause notice in place of the writing area.
- The sent confirmation is unchanged.
- Motion: the card uses the existing `settle` entrance once. No hover fades.

## Approaches

Chips as owner-voice prompts ("Be honest with me") were rejected: on the sender's page they read as words the owner wrote. Owner-written questions arrive in part 6 as prompt links.

## Non-goals

No change to the send action, validation, honeypot, rate limits or auth. No new dependency.
