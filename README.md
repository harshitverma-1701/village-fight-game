<img width="1549" height="865" alt="image" src="https://github.com/user-attachments/assets/c1cbf3ac-408a-44ad-a4a7-91bc7e7b4f1d" /># Afternoon Panchayat Clash

A comic 2D arcade fighter set in a summer village courtyard. 1P vs AI or local 2P, best of 3 rounds of 60 seconds.

<img width="1549" height="865" alt="image" src="https://github.com/user-attachments/assets/69b76b28-b405-49fd-a337-0134b4032ac2" />


## ▶ [Play it in your browser](https://labs.google.com/pillowfort/g/83c6e4b3-5d77-479d-8d66-3f171b8ca99d)

Playing on Pillowfort needs an eligible personal Google account. At launch it is limited to users 18+ in the US, India, Japan, Mexico, Nigeria, Pakistan and the Philippines, with a waitlist elsewhere.

> Fan-made parody for learning. Not affiliated with any show, studio or performer.

## Run it locally

```bash
python3 -m http.server 8000   # in the game folder
# open http://localhost:8000
```

Needs internet: Phaser 4.2.1 and a touch-gamepad script load from CDNs. Press Enter on the title screen for 1P.

## Controls

| Action | Player 1 | Player 2 |
|---|---|---|
| Move / jump | A, D / W | Arrows |
| Block | S | Down |
| Hit / kick | F / G | J / K |
| Special | R | L |

H shows hitboxes, M mutes, Esc opens the menu.

## Specials

| Fighter | Move | Effect |
|---|---|---|
| Pradhan Ji | Lauki Fenk | Arcing bottle gourd, 20% damage |
| Banrakas | Cooker Tantrum | Pressure cooker, 20% damage, 1 s stun |

Blocked specials do 50 damage (out of 1000 HP). The super bar starts full and refills in about 6 s.

## Tech stack

TypeScript, Phaser 4.2.1, HTML5 Canvas/WebGL, Web Audio API, bundled into `dist/bundle.js`.

## Game flow

```mermaid
flowchart TD
    A[BootScene: load art, fonts, audio] --> B[Title screen]
    B --> C[Round intro]
    C --> D{Fixed 60 Hz tick}
    D --> E[Read keyboard or AI input]
    E --> F[CombatEngine: moves, physics, hits]
    F --> G[Combat events]
    G --> H[FightScene: HUD, particles, sound]
    F --> I[FighterRig: pose and motion]
    H --> D
    I --> D
    F -->|KO or time over| J{2 rounds won?}
    J -->|No| C
    J -->|Yes| K[Match over]
```

## AI technical development

### Built with Google Labs Pillowfort

[Pillowfort](https://labs.google.com/pillowfort/about) is an experimental game creation canvas built on Gemini 4. A chat model can also write game code, but you would assemble the rest yourself. Pillowfort adds:

| Need | Plain chat with a model | Pillowfort |
|---|---|---|
| Project setup and code | Copy, save and wire up files by hand | Sets up and updates the project for you |
| Art and audio | Separate tools, then import | Generates assets and accepts your uploads |
| Testing | Run it yourself, describe bugs in words | Live playtest beside the editor |
| Visual fixes | Explain positions in text | Circle, sketch or pin comments on the game screen |
| Sharing | Arrange your own hosting | Hosted play link, optional remix |
| Ownership | Your files | ZIP export of the whole project |

### From prompt to code

```mermaid
flowchart LR
    P1[Screenshot] --> P2[Style analysis] --> P3[Style prompt block]
    P3 --> P4[Character sheets and background]
    P4 --> P5[Face and expression edits]
    P5 --> P6[Pose and walk frames]
    P6 --> P7[Change prompt to game builder]
    P7 --> P8[TypeScript code]
    P8 --> P9[Playtest]
    P9 -->|refine| P7
```

### File flow

```
index.html                    loads fonts, Phaser and dist/bundle.js
src/main.ts                   Phaser config, registers scenes
src/scenes/BootScene.ts       preloads images and fonts, creates SoundBank
src/scenes/FightScene.ts      game loop, input, HUD, menus, effects
src/combat/CombatEngine.ts    rules: state machine, hitboxes, projectiles, rounds
src/data/moves.ts             fighter stats and frame data
src/ai/FighterAI.ts           computer opponent
src/fighters/FighterRig.ts    pose swapping, squash/stretch, weapon motion
src/ambient/TabelaAmbience.ts cow breathing, tail swishes, flies, moos
src/audio/sfx.ts              music, voice clips, synthesised effects
src/types.ts                  shared types
assets/                       background, portraits, sprites, audio, fonts
```

`CombatEngine` returns events (hit, block, speech, splat). `FightScene` turns them into visuals and sound.

### Sprite styling

- 512x512 transparent PNG poses, one file each, anchored at the feet
- Poses: stance, guard, wind-up, swing, kick, block, hurt, KO, victory, plus stumble (Pradhan Ji), tantrum (Banrakas) and 7 walk frames
- Weapons and projectiles are separate props (bamboo, broom, lauki, cooker)
- 2048x1024 background shown at a 1280x720 stage
- Motion is procedural: rotation, offset, squash and stretch layered on pose swaps

### Prompts used

**Style block**

```
STYLE: Hand-inked 2D game art in an Indian graphic-novel animation style. Clean dark brown-black outlines, thicker on the silhouette and thinner for inner folds and facial lines. Semi-realistic, lightly stylised proportions. Cel shading with two or three tones plus soft gradients, small warm highlights, matte surfaces, subtle paper grain, dusty lived-in texture. Sun-baked palette: mustard ochre, sandy gold, terracotta, mango yellow, leaf green, faded turquoise sky, gulmohar red accents; warm, slightly higher saturation. Summer afternoon lighting: strong warm sun from the upper right, short crisp shadows with cool violet-blue tint, bright bounce light from the ground, medium-high contrast. Crisp readable silhouette.
AVOID: photorealism, 3D render, anime, chibi, glossy or plastic skin, neon colours, superhero muscles, masks, capes, text, watermarks.
```

**Character sheet**

```
2D fighting-game character sheet of an ordinary middle-aged village man: fighting stance, front view, and three head close-ups (neutral, angry, grin). Same face, clothes and proportions in every view, feet visible, flat bright green background, no text. [STYLE block]
```

**Pose sheet**

```
Same man, face, clothes and style. 8 full-body poses in a 4x2 grid, same scale, side view, green background. Funny untrained villager fighting: nervous guard, windmill swing wind-up and overshoot, flailing kick, eyes-shut block, two-hand throw, got hit, knocked flat.
```

**Game change prompt (shortened)**

```
Keep the engine, HUD, timer and 2-player mode. Replace both fighters with my cut-outs. Summer afternoon background with falling petals. Simple controls: hit, kick, block, one special each. Comic clumsy movement. Voice lines only when a special hits.
```

These are condensed versions of the prompts; the builder's output was refined over several rounds.

## Known gaps

- `package.json`, build config and the `@pillowfort/web-kit` package are not included, so the bundle cannot be rebuilt from this source alone
- `assets/audio/dekh.mp3` is loaded but never played

## Credits and licences

Fonts Bangers and Chakra Petch are under the SIL Open Font License (`assets/fonts/OFL.txt`). Third-party code notices are in `LICENSES.txt`.
