<p align="center">
  <img src="docs/hero.png" alt="Iris Agent: control your Windows PC with your hands and your voice" width="100%">
</p>

<p align="center">
  <b>Point at it. Say it. Done.</b><br>
  Iris floats over Windows, follows your hands through an ordinary webcam and listens when you say its name.
</p>

<p align="center">
  <a href="#get-started">Get started</a> ·
  <a href="#hands">Hands</a> ·
  <a href="#voice">Voice</a> ·
  <a href="#iris-and-openai-skydive">Iris vs. Skydive</a> ·
  <a href="#privacy">Privacy</a>
</p>

---

Voice agents are good at *what* and bad at *where*. "Make that bigger" means nothing until someone points. Iris gives your PC both: **your hand says where, your voice says what.**

- **No headset, no gloves, no extra hardware.** A webcam and a microphone are enough.
- **Works in the programs you already use.** Iris moves the real mouse pointer, real windows and real browser tabs.
- **Hand tracking and speech recognition run on your PC.** Camera and microphone data never leave it.
- **An agent when you want one.** Fixed commands work offline, without any AI service. Everything else goes to Claude, through the Claude Code login you already have. No API key.
- **English and German.** English is the default. Switch any time in the menu at the eye, or say "Iris, speak German".

## Hands

<table>
  <tr>
    <td width="33%" valign="top"><img src="app/ui/bilder/klicken.svg" alt="A hand points at a button and taps thumb and index finger together to click"><br><b>Point and click</b><br>Your index finger is the mouse. Tap it with your thumb to click.</td>
    <td width="33%" valign="top"><img src="app/ui/bilder/scrollen.svg" alt="Two fingers pull a page upwards"><br><b>Scroll</b><br>Two fingers, with momentum. Move them a little and hold to keep scrolling slowly.</td>
    <td width="33%" valign="top"><img src="app/ui/bilder/ziehen.svg" alt="Thumb and index finger held together drag a block into a frame"><br><b>Drag</b><br>Keep thumb and finger together and move. Selects text, moves files.</td>
  </tr>
  <tr>
    <td valign="top"><img src="app/ui/bilder/greifen.svg" alt="An open hand closes to a fist and moves a window"><br><b>Grab windows</b><br>Open hand, then a fist. Throw a window to the side to snap it.</td>
    <td valign="top"><img src="app/ui/bilder/wechseln.svg" alt="The back of a hand swipes to the next window"><br><b>Switch</b><br>Swipe with the back of your hand: next tab in a browser, next program elsewhere.</td>
    <td valign="top"><img src="app/ui/bilder/uebersicht.svg" alt="Two hands move apart and all windows appear"><br><b>See everything</b><br>Both hands apart shows all windows. Both together clears the desktop.</td>
  </tr>
</table>

Clicks snap to the nearest button, so you don't need a steady hand. Touch your mouse or keyboard and they take over at once.

## Voice

Say "Iris" and what you want, in one go.

| You say | Iris does |
|---|---|
| "Iris, open Spotify" | Starts the program or brings it to the front |
| "Iris, make this big" *(while pointing)* | Maximises the window you point at |
| "Iris, bring YouTube to the front" | Finds the tab, even in the background |
| "Iris, click Save" | Presses the button with that name |
| *Click into a text field and just talk* | Types what you say. "Send" sends it |
| "Iris, remember that I listen to music on Spotify" | Keeps a note you can read, edit and delete |
| "Iris, when I say *closing time*, minimise everything and open Spotify" | Creates your own shortcut |
| "Iris, speak German" | Switches the language. "Iris, sprich Englisch" brings you back |
| "Stop" | Stops everything, no "Iris" needed |

For anything that isn't a fixed command, Claude plans the steps and Iris carries them out on screen. Switch between Claude Sonnet and Claude Haiku in the menu at the eye.

<p align="center"><img src="docs/menu.png" alt="The Iris menu below the eye, with switches for hands, Claude, voice and language" width="640"></p>

## Iris and OpenAI Skydive

[Skydive](https://openai.com/index/meet-skydive/) showed how good it feels to talk to your computer, and it inspired the voice side of Iris. The two make different bets:

| | **Iris Agent** | **OpenAI Skydive** |
|---|---|---|
| Hands | Point, click, scroll, drag, grab and throw windows | No gestures announced |
| Voice | Yes | Yes, plus typing |
| Speech recognition | On your PC | Audio is streamed to OpenAI |
| Your screen | Screenshots to Claude for free-form requests, only if you allow it | Live video of the whole desktop is streamed to OpenAI, which says it isn't stored |
| Without an AI plan | Gestures and fixed commands work | Not available |
| You need | Windows. Claude Code login for free-form requests | ChatGPT Pro or Business Premium |
| Regions | No restriction by Iris | Pro not yet in the EEA, UK and Switzerland |
| Platforms | Windows | macOS and Windows |
| Long, many-step tasks | Works, but slower: one screenshot at a time | **Faster**, it watches the screen live |

Want an agent to race through long tasks on its own? Skydive is ahead. Want to lean back and *steer* your PC without touching it? That is what Iris is for.

<sub>Skydive details from OpenAI's announcement, as of 25 December 2026. Iris Agent is an independent project and is not affiliated with OpenAI or Anthropic.</sub>

## Get started

**You need**

- Windows 11, 64-bit
- A webcam and a microphone
- A graphics card with WebGPU support for the speech model
- About 1.2 GB of disk space
- Optional: [Claude Code](https://claude.com/claude-code), logged in, for free-form requests

**Install**

1. Download **[Iris-Setup.exe](https://github.com/fabi1902/Iris-Agent/releases/latest/download/Iris-Setup.exe)** and open it.
2. Click **Install**, then **Start Iris**.

That's all. No administrator rights, no Node.js. Setup downloads about 0.9 GB from GitHub, Google and Hugging Face, checks every file and continues where it left off if your connection drops.

> [!NOTE]
> The setup file isn't code-signed yet, so Windows may show a blue "Windows protected your PC" box. **More info → Run anyway** continues. If you'd rather not, [run Iris from source](#run-from-source).

A short introduction starts by itself. For more practice, open **Hub → Tutorial**: seven small exercises that notice when you've got it.

<p align="center"><img src="docs/tutorial.png" alt="The tutorial in the Iris hub, showing the back-of-hand swipe" width="760"></p>

**Pause** any time with `Ctrl+Alt+I`. This also turns off the camera and the microphone. To uninstall, open **Windows Settings → Apps → Iris Agent**. Your notes and shortcuts stay unless you tick the box.

> [!IMPORTANT]
> Iris is young. It has been built and tested on a single machine (Windows 11, RTX 4060 laptop). If something doesn't work on yours, please [open an issue](https://github.com/fabi1902/Iris-Agent/issues) with your graphics card and webcam.

## Privacy

| | Where it goes |
|---|---|
| Camera picture | Stays on your PC. Not saved |
| Microphone | Stays on your PC. Speech becomes text on your graphics card |
| Fixed commands | Stay on your PC |
| Free-form requests *(off until you turn them on)* | Your sentence, window titles, notes and shortcuts go to Claude |
| Screenshots *(separate switch)* | Go to Claude with free-form requests, only if you allow it |

The window that sees your camera and hears your microphone is blocked from the internet in code. On free-form requests, Iris asks before it presses anything that looks like sending, deleting or buying, unless you asked it to send, and it doesn't type into password fields. Still, an agent that controls your PC can make mistakes, so keep an eye on it and say "Stop" when it gets something wrong.

## How it works

```
webcam ──► MediaPipe hand tracking ──► gestures ──┐
                                                  ├──► Windows helper ──► mouse, keys, windows
microphone ──► Whisper on your GPU ──► commands ──┤
                                          │       │
                                          └► Claude (optional)
```

- **Overlay:** Electron, transparent and click-through
- **Hands:** MediaPipe Hand Landmarker in three parallel workers
- **Speech:** Whisper large-v3-turbo with Transformers.js on WebGPU
- **Windows:** a small C# helper, compiled on your PC with the compiler that ships with Windows

| Folder | What's inside |
|---|---|
| `app/ui` | Overlay, eye, gestures, speech, hub |
| `app/kopf` | Commands, languages, Claude, notes, shortcuts |
| `app/helfer` | The Windows helper |
| `app/test` | Tests, including a simulated hand |
| `setup` | The one-file installer |

### Run from source

You need [Node.js](https://nodejs.org) 22 or newer. Clone this repository, double-click `install.cmd`, then `Start Iris.vbs`. To build the installer yourself, run `node setup/bauen.mjs`. It uses only tools that ship with Windows.

Run the quick tests with `node app/test/gesten.mjs`, `node app/test/befehle.mjs` (German) and `node app/test/befehle-en.mjs` (English).

To add a language, start with `app/kopf/sprache.js` (all texts) and `app/kopf/befehle-en.js` (what people say).

## Join in

The most useful contributions right now: **more languages**, reports from other webcams and graphics cards, and new gestures.

If you'd like to steer your PC like this, a ⭐ helps others find Iris.
