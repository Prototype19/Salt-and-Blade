# Salt & Blade

A single-player pirate adventure set in the Cinder Isles. Command a brigantine, trade across eight ports, and earn the three seals of the Cinder Crown.

![A brigantine offshore at Lantern Cay](previews/harbour.jpg)

## Set sail

Open **index.html** in a desktop browser with WebGL 2 and hardware acceleration enabled. Use a keyboard and a mouse. All models, effects and sound are generated locally. The game needs no account, server, network connection or package installation.

Choose **New voyage**. Press **F** at Lantern Cay, buy five rum using **+5**, then cast off. Tap **W** three times and steer right with **D** until the gold diamond lines up with the white marker on your compass. Follow the coast northeast to Gullwatch. When the port prompt appears, press **F** and sell your rum.

The game saves in the current browser every 20 seconds, on leaving port, and when you pause by switching windows. You can also save from the pause menu. Opening another copy, changing browsers, clearing site data or moving the file can separate you from a local save. Use the same copy for a continuing campaign.

## Sailing

| Input | Action |
| --- | --- |
| W / S | Raise or shorten sail one step. Lower past anchor for reverse |
| A / D | Turn the wheel. Let the rudder return to centre when you release it |
| Mouse drag / double-click | Look around / centre camera |
| Wheel / V / Shift | Zoom chase view / cycle chase, helm and bow views / hold spyglass |
| M / J | Inspect prices and set a bearing / check the captain’s log |
| F | Enter port inside the harbour approach |
| Q / Space / E | Fire port broadside, bow gun or starboard broadside. Hold to fire when reloaded |
| Z | Cycle round shot, chain shot and grapeshot |
| R / L | Spend one timber to repair 25 hull / hold to pump the bilge |
| B | Board a ship within 38 metres |
| H | Hide or restore sailing instruments |
| Esc / P | Pause, save, change graphics or mute sound |

Gun labels turn gold when a target is in the firing arc. Round shot damages hulls at up to 345 m. Chain shot slows ships within 210 m by damaging the rig. Grapeshot weakens crews and sea creatures within 95 m. Align your guns and check the highlighted target before firing near neutral merchants.

The chase camera is offset so you can see beyond the sails. The compass follows the ship. The sea chart marks your course without steering for you. Use the gold diamond on the compass and minimap to locate hazards and moving targets.

![A view from the helm](previews/helm.jpg)

## Boarding

Move with **W/S**, dodge with **A/D**, and choose an attack angle with the **arrow keys**. Match the incoming direction and hold **right mouse** or **Shift** to parry. Attack with **left mouse** or **Space** during the counterattack window. You can also strike around a guard, break it with a broadsword, or interrupt with a throwing knife.

| Keys | Weapons |
| --- | --- |
| 1, 2, 3 | Cutlass, rapier, broadsword |
| 4, 5, 6 | Flintlock, blunderbuss, musket |
| 7, 8, 9 | Throwing knife, fire flask, grenade |
| X | Retreat at a cost of nine hull |

Guns share an ammunition supply and reload timer. Refill shots and throwables at a shipyard. Capturing a ship earns more gold than sinking it and transfers available cargo into your hold. Sail close to floating crates to collect the rest.

![A duel aboard the treasure flagship](previews/boarding.jpg)

## The Cinder Crown

- **Salt Seal** — Deliver five imported rum to Gullwatch. Rum bought there and sold back does not count.
- **Iron Seal** — Capture or sink a gold-marked treasure flagship. Follow the moving fleet on the chart and watch for its escorts.
- **Deep Seal** — Defeat the kraken, megalodon or sirens. Use the chart to find their hunting grounds.

Return to Lantern Cay and claim the Crown for 1,000 gold. Your voyage can continue after the award.

![The kraken approaches](previews/kraken.jpg)

## Living off the sea

Ports produce and consume different goods. Each unit bought or sold changes the next quote. Merchants take real inventory from their departure ports and deliver it to their destinations. Intercepting a merchant can leave its destination short of goods. Eruptions destroy local inventory. Use the chart to compare prices before committing your hold.

Each shipyard offers three grades of hull, rigging, guns and cargo space. Keep timber on board. Below 45% hull your ship floods outside port, and a full bilge sinks you. Pumps buy time. Repair the hull to stop leaks and visit port to drain the bilge. A wreck costs 20% of your gold and half of each cargo stack. Your upgrades and seals survive.

Avoid magma landing circles and the dark centres of whirlpools. Raise all sail, steer outward and keep correcting for the rotating current. The kraken slows the ship, a megalodon can charge, and siren song pulls your bow toward the rocks. Storms bring heavy swell, poor visibility and faster flooding.

![Sailing in the evening light](previews/dusk.jpg)

## Project and tests

The game uses a fixed 60 Hz simulation, procedural WebGL 2 scenes, illustrated Canvas boarding encounters and synthesized Web Audio. The previews above were rendered from game code in an offscreen graphics harness. Individual machines may differ in antialiasing, typefaces and colour.

- `world.js` contains the simulation, combat, trading, AI, campaign and saved state.
- `sea.js`, `lighting.js`, `ships.js`, `islands.js` and `beasts.js` generate and render the world.
- `game.js`, `hud.js`, `duel-art.js`, `sound.js` and `style.css` provide the interface and effects.

With Node.js 20 or later, run these commands from the project directory.

```sh
node tests/world.test.cjs
node tests/seamanship.test.cjs
node tests/input.test.cjs
node tools/pack.cjs
node tests/input.test.cjs --portable
```

The packer writes **dist/Salt and Blade.html**, a self-contained file. The input test runs the game scripts with simulated browser events and stubbed graphics devices. It does not measure browser frame rate.

## Publishing from the original Windows checkout

**Publish to GitHub.cmd** is for the original owner’s working copy. It checks the configured destination, uses GitHub CLI if available to create a private repository, and otherwise opens GitHub’s new repository form if necessary. Use an empty private repository named **salt-and-blade** with no generated README, ignore file or license. The helper pushes committed `main` without forcing history and verifies the fetched commit. No credentials are stored in the project.
