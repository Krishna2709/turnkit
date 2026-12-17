# Turnkit

Voice UI components for a modern browser or Electron renderer. Open `demo.html` locally to try the dictionary, meter and mode chooser. The demo simulates input. The library has no model, dependencies, storage, microphone permissions or network calls.

## Embed

Use `npm install ./turnkit-0.3.0.tgz` and `import 'turnkit'` in a bundled renderer. Or copy the script into your app and load it before assigning element properties.

```html
<script src="./turnkit.js"></script>
<turn-wave aria-hidden="true"></turn-wave>
<turn-modes></turn-modes>
<turn-dictionary></turn-dictionary>
<script>
  const editor = document.querySelector('turn-dictionary')
  let entries = [{term:'API', heard:'a p i', say:'ay pee eye'}]
  editor.entries = entries
  editor.addEventListener('turn-save', event => { entries = event.detail })
  document.querySelector('turn-modes').addEventListener('turn-mode', event => {
    editor.hidden = event.detail !== 'dictionary'
  })
  const meter = document.querySelector('turn-wave')
  meter.value = 0.55
</script>
```

Each meter sample updates one of seven bars. Supply a normalized level at about 10 Hz. Feed seven zeros to clear. Apply CSS variables `--turn-accent` and `--turn-ink` on the host. Components use open shadow roots, inherit text color and support `hidden`. Allow component styles via your app's style policy.

The dictionary accepts up to 500 rows with single-line fields of up to 160 UTF-16 code units. Save requires a term plus a heard or say value. Read `.entries` for current edits or listen for `turn-save` to accept changes. Store the emitted array in the correct user and workspace scope. Both component events bubble across shadow roots.

## Agent integration

* Pass only the new transcript to `Turnkit.correct(transcript, entries)` for heard → term replacement. Show the draft before submission. Keep existing text, attachments and session identity intact.
* Use `Turnkit.pronounce(reply, entries)` for term → say replacement on the plain text going to the synthesizer. Keep the original reply for history and citations. Both functions match literal phrases at Unicode token boundaries, ignore case, prefer longest matches and run a single pass. Last duplicate source wins.
* Handle `turn-mode` values via a fixed dispatch table. Map `think` to a private draft, `research` to a research request, `screen` to a screen selection preview, `team` to a delegation review and `dictionary` to this editor. These events carry intent only. Keep screen capture, tool access, spending, confirmation and cancellation under host control. Discard stale async results after a session change.
* Treat all transcript and dictionary text as untrusted input. Render text as text. Do not use it as executable code or privileged instructions.

Run `npm test` for the pure transformations and `npm pack` for a local archive. The package is private and unpublished.

## Optional sound and characters

Load `typewriter.js` and `arcade.js` separately as classic scripts or side-effect imports. Each can be used independently.

```html
<script src="./typewriter.js"></script>
<script src="./arcade.js"></script>
<textarea aria-label="Question"></textarea>
<turn-arcade></turn-arcade>
<script>
  const detach = TurnKeys.bind(document.querySelector('textarea'))
  const duo = document.querySelector('turn-arcade')
  duo.mode = 'debate'
  duo.reply = 'CAT: Try a streak.\nDOG: Only for checking the soil.'
  // Call detach() to turn the sound off.
</script>
```

The extra turn-mode values are debate, devil, roast and founder. Set mode first, then supply a plain text reply. Use one line per character, prefixed CAT or DOG followed by a colon. The host chooses when to request a response.

### Streaming a round

Call `duo.begin(question)`, then `duo.stream(accumulatedText)` for each update. Call `duo.finish(finalText)` once, or `duo.fail(message)` on interruption. The final VERDICT line is optional. Assigning `.mode` or `.reply` resets the log. Handle `turn-cue` on the element with `TurnKeys.cue(ctx, event.detail)` for cat, dog and tick. The host can call `TurnKeys.cue(ctx, 'done')` once when a new response completes. Create or resume the AudioContext during a user gesture and honor mute preferences.
