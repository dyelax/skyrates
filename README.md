# Skyrates

[Play Skyrates](https://dyelax.github.io/skyrates/) · [Battle test](https://dyelax.github.io/skyrates/battle-test.html)

![Exploring the docks at Sunstep Quay in Skyrates](docs/harbor.webp)

Take the helm of the Wayfarer, a wooden schooner that rides a glowing lift keel beneath translucent solar sails. Your first commission is to restore the Skyway Beacon. The glassworkers have a replacement lens ready, and someone still has to pay them.

## At the quay

The Wayfarer starts at her berth in Sunstep Quay. Select a building to approach its landing and trade, refit, speak with a local, or collect a commission. Closing the ledger returns you to the same quay. You can steer between the port buildings without spending a travel day.

Cast off and fly with the helm, or choose an island as a waypoint. Turn with **A/D** or the arrow keys and set throttle with **W/S**. You can change course, turn back, or visit another unlocked port. Slow down alongside a berth and dock to deliver bonded mail or settle a passage. Press **C** to hold the selected course and **F** to dock or hail when in range. Direct trips take the sailing days shown in the chart. Long diversions can carry into another day. Your position, heading, cargo and encounters survive a reload.

Press **M** or tap the radar icon to toggle the north-up mini-map. **Region** shows your position and course among the four ports. **Nearby** shows the outlines of passing islands and the ships around you.

Between ports, look for orchard terraces, glass gardens, work yards and survey stations. Settlements near a regional boundary borrow buildings and colors from both neighbors. Ferries work short routes, and local ships circle the islands they serve. A merchant can exchange signals. A nearby raider can demand cargo or crowns while you keep control of the helm. Payment buys passage past that ship. Refusing starts a pursuit. Fire a broadside in the navigation view, board by bringing the rails together, or open enough distance to escape. You can also choose to raise hostile colors against a merchant. Defense bounties apply to raiders that attacked you.

A wreck offers half its marked purse. Boarding offers the whole purse. Prize chests share the hold with trade goods, with ten crowns of value to a space. At a port market you can sell the chests or store them locally. At the shipyard, compare sail speed, turn rate, capacity, armor and guns before spending. Open **Crew** to meet that port’s specialist, train a named hand or have the wounded treated.

## At battle stations

Harbormaster Vale and the shipyard offer a free Harbor Watch chalk-round exercise. You can cast off from Sunstep immediately for a protected first voyage. Dodge a signaled chalk shot, fire your single port cannon, then bring your rails alongside, hold while the lines are thrown, and watch the boarding parties decide the result. The exercise saves at each lesson. You can skip it or practice again at a shipyard.

| Order | Control |
| --- | --- |
| Turn | A / D or left / right arrows. In the Watch exercise and battle test, you can also click open sky to steer toward it. |
| Change throttle | W / S or up / down arrows |
| Fire in the Skyways | Tap Fire or press Space. Each short mark identifies one loaded gun bearing on an engaged ship. A single order can fire bow and rail mounts at different opponents. |
| Fire in the Harbor Watch or battle test | Tap a rail or press Q / E. Space fires the facing rail. The 1 and 2 keys fire port, 3 and 4 fire starboard. |
| Board alongside (campaign and Harbor Watch) | B. Hold parallel before the lines lock. |
| Close in or push off at contact (battle tester) | B |
| Break away | R |
| Pause | P |

The schooner can pivot while hove to. At full ahead it banks through a wider arc and takes a moment to straighten after you release the helm. On the Skyways, turn until a loaded mount can bear on a hostile hull. The Harbor Watch and battle test use manually fired, fixed perpendicular guns for rail drills. Wind carries the hull sideways and curves rounds downwind after they leave the gun. The arrow on the wind gauge points downwind. The Harbor Watch runs its exercise in sheltered air.

Copperfall also sells a separate bow chaser and two upgrades that improve its reach, damage and reload time. The first five rail refits add a single cannon each. Later refits bring total armament to 10, 16, 24, 36, and finally 48. The two rails reload independently, one gun at a time on each rail. Firing a rail commits every loaded gun on that side. The first barrels fire immediately and the rest roll down the rail as you steer. On the battle test’s starting gunship, you can fire early at 1/3 or 2/3 ready, or hold for all three rounds. Firing early preserves progress on the next gun. Pick the Capital gunship in the battle test to try 24 guns per rail against an armored flagship. [Campaign crossfire](battle-test.html?trial=gunnery) opens the live Skyways controls with a bow chaser and four rail guns between two raiders. It runs entirely in memory.

An impact costs hull on both ships. A bow striking a rail squarely inflicts more damage on the rail. Close gently to keep a prize afloat. In the campaign and Harbor Watch exercise, hold alongside for 1.35 seconds to lock the lines. Before they lock you can steer clear. Once they lock, both ships hold position and the crews fight until one yields. The battle tester uses immediate contact melee and allows pushing off. Crew size, veterans and leadership increase the strength you bring to the fight. An enemy with zero crew strength and a surviving hull strikes colors.

Open the destination’s **Raider lookout** before sailing. It appraises your purse and commercial crates at their home-port list prices. It shows the possible toll, the usual demand and the most likely enemy. A richer manifest attracts more dangerous ships on average. Your first passage and the Harbor Watch exercise are free.

When hailed, the raider names a price. Open **Appraise ship** to see its armament, both crew strengths, cargo and your options for commanding a prize. Pay from your purse or tender the listed crates. Whole crates earn change if their appraisal exceeds the demand, and you cover any shortfall in crowns. Refuse to fight or open distance. The chase ends when you stay beyond the raider’s reach. Defeat costs the posted settlement. Papers and bonded mail stay aboard.

The levy and ship weights are authored in `src/raiders.ts`. Each whole rate within a row is equally likely.

| Share of hails | Demand as a share of the manifest | Chance the raider brings a ship one class heavier |
| ---: | ---: | ---: |
| 65% | 5–12% | 0% |
| 25% | 13–22% | 10% |
| 8% | 23–35% | 30% |
| 2% | 36–50% | 65% |

Below 140 crowns, starting scout/cutter/corsair odds are 75/23/2%. At 140 crowns they become 44/47/9%, and at 320 crowns they become 32/45/23%. Promotion stops at corsair. A scout carries one gun, a cutter two, and a corsair four. Payment rounds to the nearest whole crown between 5% rounded up and half the manifest rounded down. A manifest worth zero or one crown passes free.

Each captain has a saved random seed. When a physical patrol hails, its identity and your manifest determine the rate, demand and ship. The quoted terms survive reloading and changing waypoints. Other raiders can find you on the same passage. Earlier saves already facing a raider keep their quoted enemy and price, subject to the half-manifest cap.

## Local edition

For conversations with your ChatGPT plan, start the personal edition on the computer where you will sign in. The hosted game also offers an on-device WebGPU model. A local Ollama installation can supply another voice.

```sh
git clone https://github.com/dyelax/skyrates.git
cd skyrates
npm ci
npm run play:local
```

Open [the local edition](http://127.0.0.1:4817/?voices=1), choose **Sign in with ChatGPT**, approve Skyrates in the official sign-in window, and pick one of your available models. The public game’s voice settings can carry your captain across. You can also choose an installed Ollama model. The browser model downloads to the device when you select it.

ChatGPT sign-in uses a loopback callback and PKCE. Only a registration identifier persists in your local user folder. Tokens stay in the running local process. **Disconnect ChatGPT** revokes the grant and **Manage usage** opens your plan controls. [OpenAI local integration guide](https://developers.openai.com/siwc/token-sharing-open-source/sign-in)

## Playtest chat

Click the small speech bubble at the right edge of the game, or press **F2**. Enter a mechanics question or bug report and choose **Open in Codex** to review the draft with the current screen, route, weather, cargo and objectives. The web option lets you copy the same report into Codex Web. The game remembers your unfinished text for this tab.

To use an existing private Codex playtest conversation, open the game once with `#playtest=THREAD_UUID` appended to its URL. That browser remembers the thread and removes the fragment from the address bar. **Unlink playtest thread** restores the new-chat behavior. Configure the private tracker inside the owner’s thread. The [playtest triage skill](.agents/skills/skyrates-playtest/SKILL.md) guides mechanics answers, reproduction and duplicate checks.

## Run locally

Use Node.js 22.12 or newer.

```sh
npm ci
npm run dev
```

`npm test` runs the economy, save, progression, and combat regression tests. `npm run build` type-checks the game and builds the static site into `dist/`. `npm run preview` serves that build locally.

The TypeScript game simulation is independent of the interface. Port definitions and chapter tuning live in [the game data](src/data.ts). Battlefields overlook the four port regions, with distant clouds below the ships. During squalls, higher banks cross the flight path and leave gaps to steer through. The battle test lets you choose a location independently of its repeatable calm, windy and storm forecasts. Campaign ports use Blender models with working lamps, service landings and nearby staff. Time aloft and the weather change the lighting. The flight camera looks ahead toward an approaching port, then tilts around its Blender model. Lightweight views rendered from the same geometry keep the harbor visible while it loads and on devices without WebGL. [Artwork and production prompts](docs/artwork.md) · [Bundled third-party notices](public/licenses)

The public game is served from the root of the `gh-pages` branch. Publish the contents of a tested `dist/` build to that branch with a `.nojekyll` file. The `main` branch contains the source and editable game data.

[Design research and first-voyage playtests](docs/design/merchant-and-pirate-games.md)

[The first voyage: training, trade, pirate tolls and captain progression](docs/design/first-voyage-decisions.md)
