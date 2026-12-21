# Answer on story

## Why

Owners post messages to their stories. The usual post in this kind of app is the question with the owner's answer under it. Approved by the owner with the default "drawn on the device only, never saved".

## What

- On the message page, an optional "Your answer" field, up to 200 characters, hinted "Only on the image. Never saved."
- The story image keeps the card and draws the answer large under it, in paper on graphite.
- A small preview of the image appears once there is an answer.

## Constraints

- The answer is never sent or stored: no form, no field name, no request.
- Both the card and the answer always fit the 1080x1920 image. With an answer, the message gets 560px instead of 1000.
- The image stays drawn ahead of the tap (iOS share sheet).

## Approaches

1. Draw on the device (chosen): private, no server change.
2. Save answers with the message: lets an owner re-share later, but stores more about the owner. Rejected.
3. A separate "answer card" image: two images to share instead of one. Rejected.
