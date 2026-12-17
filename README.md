# Turnkit

Talk through an idea, hear the reply or let a pixel cat and dog argue about it.

[Try the Moonseed demo](https://krishna2709.github.io/turnkit/) · [Download the kit and two short videos](https://github.com/Krishna2709/turnkit/releases/latest) · [Install on Mac](START.md) · [Embed components](library/README.md)

![Moonseed scripted example with a cat and dog debating a plant care app](docs/moonseed.png)

**Try it without installing Craft.** Download and unzip the source. Open `index.html` in a recent Chromium browser. Open Tools, enable Typewriter sound, then choose Debate and type a question. Moonseed always plays the same example dialogue. It has no microphone, model or provider connection. Clear the draft before switching modes.

**Use it in Craft.** This unofficial adapter targets Apple silicon and Craft Agents 0.16.4. Review the [setup and limitations](START.md) first. The locally modified copy shares the original profile and has automatic updates disabled. The download excludes Craft, model weights and personal data. Voice input and synthesis run locally. Messages and attachments you submit go through Craft to the configured provider.

* **Tools → Typewriter sound** toggles original synthesized clicks in the composer and Arcade. No timer or key history. The setting persists on this device.
* **Tools → Reply sounds** controls the completion chime for ordinary chat and the Arcade character sounds, streaming ticks and chime. This setting is on by default and independent of typing sounds. Active spoken replies skip the chime.
* **Tools → Arcade** offers Debate, Devil’s advocate, Roast my code and Honest cofounder. Start with an empty composer. Enter sends one roleplay prompt in your current Craft session. Shift+Enter adds a line. Exit closes the arcade view. Sent messages remain in Craft and exiting does not cancel running requests. The two characters share one model response. Normal Craft permissions and costs apply.

Arcade uses the active composer area. Questions and character dialogue appear together while the regular chat keeps the complete underlying messages. Exit restores the standard chat view. The local message bubble shows the topic for recognized Arcade prompts. Exports and other Craft clients can still show the full instructions.

The verdict comes from the model. If it omits the VERDICT line, the card is skipped. Another round, Switch sides and Summarize prepare editable follow-ups. Clear your draft first, then select a follow-up and press Send. Dialogue appears progressively when the provider supplies incremental text.

## Craft Voice for Craft Agents 0.16.4

Open **~/Applications/Craft Voice.app** after quitting Craft Agents. The two editions share your Craft profile, sessions and configured providers. Only one can run at a time. To roll back, quit Craft Voice and open **/Applications/Craft Agents.app**. The vendor app remains intact. Keep this folder in place because the speech worker runs from here.

See [Turnkit workflows](START.md) for voice tools, installation and agent integration.

## Using voice

* **Dictate** asks for microphone access on first use. Speak English, then press **Finish**. Edit the appended draft before sending, particularly names, numbers, technical terms and punctuation. The seven vertical bars show recent microphone levels. Recording continues across app switches until Finish, Stop or 60 seconds.
* **Read reply** speaks the last completed assistant response with the selected Qwen voice. Fenced code and web addresses are abbreviated. Audio streams in roughly one-second blocks. Aiden is the default. Vivian and Ono Anna are available for comparison. The choice is saved locally. All use English and the same persistent research style in tts.py. The female presets can have an accent in English.
* **Conversation** requires an empty draft and no pending files. Choose **Review before sending** for explicit Send, or **Hands-free** for a two-second countdown after transcription. Either mode waits for five seconds of quiet or **Finish**. Click the transcript to cancel the countdown and edit. **Keep talking** appends another recording and waits for explicit Send. The 60-second limit always requires review in Conversation. Background speech can trigger a send. Use a quiet space and a suitably restricted Craft permission mode. Craft can run tools. Choose Dictate for anything consequential.
* The microphone is off during the reply unless you opt into spoken interruptions. Listening resumes after playback. Use **Esc** or **End voice** to stop. Switching apps keeps dictation and playback running. Conversation stops automatic sending and listening on focus loss. Already submitted turns can still be read aloud. Changing Craft chats or opening a structured permission request can end the loop. Stopping voice does not undo a sent message or cancel work already running in Craft.
* If the microphone is blocked, check System Settings → Privacy & Security → Microphone and reopen the app. If controls are missing, check which edition is running and open a chat with a normal composer.

## Implementation order and boundaries

1. Inspect the installed build and hardware. Reuse the existing composer and session owner. The vendor bundle has no microphone-to-draft or reply-to-speech path.
2. Run [English Zipformer Small INT8](https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/sherpa-onnx-zipformer-small-en-2023-06-26.tar.bz2) through sherpa-onnx, and [Qwen3-TTS 1.7B CustomVoice](https://huggingface.co/mlx-community/Qwen3-TTS-12Hz-1.7B-CustomVoice-4bit) via mlx-audio. fetch_qwen.py retrieves the pinned 4-bit model into qwen/ and checks the SHA-256 of both weight files. No system dictation or Whisper. Python 3.11 dependencies are in requirements.lock.
3. Capture mono audio in audio.js. bridge.py restricts the private pipe to the main Craft renderer. worker.py loads stt.py and tts.py on demand and uses separate processes for recognition and synthesis, releasing them after one and five idle minutes respectively. No speech web server, external speech API, or recording files. Drafts and sent messages follow Craft's normal storage and provider behavior.
4. hooks.py connects the active FreeFormInput to voice.js. The ordinary submit function handles conversation turns. Only final assistant messages are eligible for playback.
5. install.py clones the original and signs the copy locally. Built-in update checks are disabled in the copy. The patch targets bundled JavaScript and checks the renderer hash. Recheck hooks, IPC, helper names and update handling on each Craft upgrade. Never run both editions against the same workspace concurrently.
6. Verify local engines with `.venv/bin/python voice_smoke.py`. The optional developer probes require both editions closed. probe.py temporarily inserts sample text into an empty composer then clears it. loop_probe.py substitutes recorded input and a simulated agent and mutes playback. Neither sends messages. These checks cannot establish physical mic behavior, audible quality or provider responses.

To rebuild this release, quit Craft, move the existing voice edition aside, and run `.venv/bin/python install.py` from this folder. The installer requires the original 0.16.4 app, this working directory and the local model files. The modified build is ad hoc signed, without vendor notarization or automatic security updates.

For an existing voice edition, close Craft and run `.venv/bin/python update_voice.py` to refresh the renderer controls and IPC in place. It checks the underlying vendor code, signs the copy again and verifies the signature.

## Qwen acceptance checks

Run `.venv/bin/python voice_smoke.py --samples` to generate local samples for comparison. With both apps closed and a blank chat selected, run `VOICE_FIXTURE=1 FEATURE_PROBE=debate .venv/bin/python loop_probe.py`. Repeat with devil, roast and founder separately. Look for submitted true, rendered true, one submission and finished. These checks intercept the outbound callback and inject a scripted response.

Close Craft before using the temporary probes. Run `.venv/bin/python loop_probe.py` for recorded speech through the real composer validation and submit function. The probe intercepts its outbound callback before the provider, simulates busy clearing before the reply arrives, and plays real Qwen output muted. Verify composer submitted true, scheduled audio, listen 2, session stopped true and cancel true. The foreground probe disables blur cancellation in its temporary copy. A whitespace-only composer previously reached preview but failed the submit guard.

Run `BACKGROUND_PROBE=1 VOICE_FIXTURE=1 .venv/bin/python loop_probe.py` to exercise the AudioWorklet with recorded speech, synthetic blur and visibility changes, draft capture and three silent playback blocks. Check for distinct waveform heights, background draft true and three scheduled blocks. Neither probe sends a prompt or tests physical mic and speaker behavior.

## Turn timing and local preloading

The first chat composer schedules one silent Qwen warm-up after 2.5 seconds. Opening Conversation, starting it, and submitting a spoken turn also request warm-up, sharing one synthesis worker. Recognition runs independently. With less than 2 GiB of available disk, speculative startup is skipped. Stopping active synthesis can release the model early. The agent must finish its reply before the first speech block can play.

Run `node pause_probe.js` for the capture timing checks. With Craft closed, `REVIEW_PROBE=1 .venv/bin/python loop_probe.py` exercises an edited and appended transcript, explicit submit and muted Qwen playback. The default probe uses Hands-free. `.venv/bin/python latency.py --warm` measures local synthesis separately from the provider and microphone. These probes do not send a message to a provider.

## Test the browser demo

Run `npm test --prefix library` and `node pause_probe.js` from the project root. The optional browser check exercises four scripted rounds, streaming effects, follow-up controls and the independent reply mute. It uses a separate browser profile and makes no provider requests.

```sh
npm install --no-save --package-lock=false playwright-core@1.66.0
npx playwright-core install chromium
node arcade_probe.cjs
```

To use an existing Chromium executable, set `CHROMIUM_PATH` and skip the browser download.
