# Turnkit • Talk through the work

**For Craft users** — Apple Silicon, Craft Agents 0.16.4 and [uv](https://docs.astral.sh/uv/) required. Keep this folder somewhere permanent. Review and run `zsh setup.command`. It downloads local speech models and builds a locally signed copy at ~/Applications/Craft Voice.app. Leave room for about 3 GB of files plus working memory and swap. Quit the original before opening the copy. Both use the same profile. No automatic vendor updates in the copy.

**For an agent** — Paste this request into a trusted local coding agent.

> Inspect the supplied Turnkit folder and setup.command. Check my Mac, free storage, uv and the exact Craft build. If compatible, run the installer from a permanent directory, verify the signature and show me how to switch editions. Preserve the original app and profile. Don't publish, send messages, or install a different Craft version.

**For developers** — Open library/demo.html. Import library/turnkit.js or install the local npm archive. Handle the turn-mode and turn-save events in your application. See library/README.md. The components do not need access to your models, microphone or session history.

## Six workflows

* **Tools → Think aloud.** Talk for up to ten minutes. Silence is fine. Say “finish my notes” and pause, or tap Finish. Review before sending. Craft organizes decisions, hypotheses, disagreements and open questions. In Conversation, “let me think out loud” as a separate turn starts this mode.
* **Speak now.** Interrupt playback with one click. In Conversation, enable the optional interruption microphone to interrupt by speaking. Wear headphones. The follow-up includes the current passage, not an exact word timestamp. Interrupted turns require review.
* **Tools → Research.** Request a short spoken answer with evidence below it. If the agent omits the Evidence heading the whole response may play. Sources still need checking.
* **Tools → Ask screen.** Select text inside Craft before opening Tools. For another app, copy the selection or use Control-Shift-Command-4 and paste context. Review before sending. Image understanding requires a vision-capable provider.
* **Tools → Pronunciation.** Example term “PostgreSQL”, heard “post grass”, say “post gres cue ell”. Saved on this Mac across workspaces. Use only personal non-sensitive terms. Changes apply to new transcripts and speech, leaving old replies untouched.
* **Tools → Agent team.** Request up to three read-only sessions. Review the delegation instructions. Craft permissions and provider charges apply. Explore can block session creation. Check the actual child sessions and results in Craft.

Voice recognition and speech synthesis run locally. Sending sends reviewed content through Craft and may invoke tools. Dictation and playback continue on app switches. Hands-free capture and automatic sending stop on focus loss. No continuous screen capture.
