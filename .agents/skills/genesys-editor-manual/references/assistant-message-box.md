# Assistant message box

The message box sits at the bottom of the Assistant panel (`1` toggles the panel). Every key below is also in [hotkeys.md](hotkeys.md).

## Toolbar

- **Left:** the run mode as an icon button (robot for Agent, list for Plan; its tooltip names it), then the model and thinking picker.
- **Right:** `@` **Add Context** (Tab switches between Assets and Scene Objects), **Attach Image**, **Capture Viewport** (not during Play), the context-usage ring (Genesys Agent only), then the mic and the action buttons.
- **Narrow panel (the default width):** **Add Context** and **Attach Image** move into a **+** (**Add**) menu, the ring drops its percentage, and the model name shortens. Widen the panel to get the buttons back. **Capture Viewport** always shows. Typing `@` in the box adds context at any width.
- Typing `/` at the start of a word opens the slash-command picker.

## Action buttons

The filled round button changes with the state of the box. The mic (desktop app) is always just left of the action buttons.

| State | Filled button | Between it and the mic |
| --- | --- | --- |
| Box empty | Send (arrow), disabled | — |
| Box holds text or images, or a dictation is running | Send (arrow) | — |
| Agent running, box empty | Stop (square) | — |
| Agent running, box holds a message | Steer (arrow), with a menu | Stop |
| Agent running, message cannot steer, or Alt/Option held | Queue (list icon), with a menu | Stop |

The mic sits just left of Send, or of Stop while the agent runs. The web editor has no mic.

## Sending while the agent runs

- **Enter steers:** the agent reads the message at its next step, without stopping the run.
- **Alt/Option+Enter queues:** the message sends after this turn ends.
- Images always send after the turn; they cannot steer. Agents that cannot steer queue every message.
- **Esc** stops the agent when the box is empty. The chevron beside Steer offers Steer Now, Send After This Turn and Stop.

## Queued messages

Messages waiting for the agent show above the box as flat full-width rows: a tag, the text, then a status.

- A **Steering** row is on its way into the running turn and reads Delivering at the next step. It has no buttons while the run goes on.
- A **Queued** row waits for the turn to end and reads Sends after this turn. A row that could not steer shows why in its status instead.
- A queued row's buttons: **Steer Now** while the agent runs (**Send Now** when it is idle), **Edit** and **Remove**. Rows with images never steer, so they have no Steer Now. Edit loads the message back into the box, and is disabled while the box holds a draft.
- When 2 or more messages wait and one of them is Queued, a **Clear** pill above the rows removes every queued message. Steering rows stay while the run goes on.
- After a Stop the queue pauses and nothing sends by itself: its rows read Paused, and with 2 or more rows the line above them reads Paused, run stopped. Send Now sends one; the queue drains again when a later turn ends.
- **Up** in an empty box edits the newest queued message.

## Voice dictation (desktop app)

Speech is turned into text on this computer.

- **Start:** click the mic, or press `Ctrl/Cmd+Shift+M`. With focus outside any text field, the shortcut opens the Assistant and dictates into its message box. The mic shows pressed while it listens.
- **While you speak:** the words appear in italics, highlighted, in the message box as they are heard, every second or so. In a box that already holds text they show under it. They are only a preview: they join the message when you stop, and the final text can differ slightly.
- **Stop and send:** click Send or press **Enter**. Recording stops and the message sends once the text is in the box. While the agent runs this steers, and **Alt/Option+Enter** queues. Nothing is sent when no speech was heard.
- **Stop and keep editing:** click the pressed mic or press the shortcut again. The text joins the message and nothing is sent.
- **Hold to talk:** hold the shortcut, or turn on **Hold to Record** and hold the mic; letting go stops and keeps the text in the box.
- **Discard:** **Esc**, or **Discard Dictation** in the mic's right-click menu, while recording or transcribing.
- While recording, a row of dots beside the model picker follows the microphone's level. Recording stops by itself at 2 minutes and transcribes what was said. The time shows in the last seconds.
- **Right-click the mic** for **Microphone**, **Language** (**Match System** by default, **Detect Automatically**, or one language) and **Hold to Record**.
- Only one message box dictates at a time. The text goes to the chat it was spoken in, even after switching chats.
- The first use asks for microphone access. When access is blocked, a note on the mic says where to allow it.

## Editing a sent message

Editing a message in the conversation opens the same toolbar in place. It has Send and the mic, never Stop, Steer or Queue.
