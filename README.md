# How to change the game

## Play
Open `index.html` in a browser. The computer must be connected to the internet.

| Key | Action |
|---|---|
| ⬅️ ➡️ (or A, D) | Steer |
| ⬆️ (or W) | Go |
| ⬇️ (or S) | Brake and reverse |
| SPACE | Jump |
| X | Drift. Hold it in a bend while you steer. |
| V | Change the view: first person (inside the car) or the camera behind the car |
| H | Horn |
| R | Put the car back on the track |
| ESC (or the EXIT button) | Stop the race and go back to the start screen |

## Garage and race tokens
A win gives you race tokens. On the start screen, push GARAGE and use the tokens to upgrade the car.
If you exit a race, you get no tokens for that race.

## Settings menu
On the start screen, push SETTINGS (top left). It shows all the keys. You can change the steering sensitivity, the field of view (FOV), and the sound. The browser keeps these values.

## Health and damage
Each car has 100 health. The bar is at the top of the screen.
- A crash with a different car removes health. A fast crash removes more health than a slow crash.
- The tyre walls are rubber. They slow the car, but they remove no health.
- The health does not come back during a race. A new race starts with full health.
- At 0 health, the car explodes and the race is over for that car.
- A damaged car is slower (at 100% damage, the top speed is 30% less).
- `health` (in `car`, in `settings.js`): the health at the start. 0 = the cars never explode.

## Weather
On the start screen, select Clear, Rain, Snow or Fog.
- Rain: the track is slippery and the brakes are weak.
- Snow: the cars are slow and they slide.
- Fog: you cannot see far.

## Parts shop
On the start screen, push PARTS SHOP (bottom centre). Buy accessories with race tokens. They stay on each car that you drive.
Rain tyres, snow tyres, drift tyres, racing brake pads, turbo, race engine, roll cage, bull bar, racing wing, sport suspension, fog lights, neon lights, nitro tank.
You can see each part on your car.

## Test drive
On the start screen, push TEST (top right). Select a car and a course, then push START TEST. You can test a car that you do not own. A test gives no tokens. Push END TEST to stop.

## Stunts
On the start screen, push STUNTS (bottom right). There are 20 different stunts. A stunt opens when the stunt before it is complete.
Stunt 1 gives 5 tokens and stunt 20 gives 100 tokens. A stunt gives tokens one time.

## Dealership
On the start screen, push DEALERSHIP (bottom left). Buy a car with race tokens, then push DRIVE THIS CAR.
- The prices are in the `dealership` list in `settings.js`.
- Each car is best on one type of course. On that course, its top speed is 10% more.
- Garage upgrades stay when you change the car.

## Car types
Each course has its type of car for the other racers. You drive the car that you selected in the dealership.
- `cars` (in each course): `"supercars"`, `"formula"`, `"stock"`, `"electric"` or `"buggies"`.

## Dirt and jumps
- `surface` (in each course): `"road"`, `"dirt"` or `"sand"`.
- `bumps` (in each course): the number of small dunes across the track, from 0 to 30. The cars hop over them.
- `jumps` (in each course): the number of ramps, from 0 to 8.

## Crowds and cars
- `crowds` (in each course): the number of grandstands with people. 0 = no crowds, 60 = the most.
- `count` (in `rivals`): the number of other cars. With 7, there are 8 cars in the race.

## Change
1. Open `settings.js` in a text editor.
2. Change a word or a number after a colon ( : ).
3. Save the file.
4. Reload the game page.

## Courses
The start screen shows a button for each course. The courses are in the `courses` list in `settings.js`.
To make a new course: copy one block from `{` to `},`, paste it at the end of the list, and change it.

## Sound
If the game shows a 🔇 warning, the browser cannot play sound on the computer at that time. Close the browser fully and open it again. If there is still no sound, restart the computer.

## Ideas
- **Moon course:** `time: "space"`, `gravity: 1`, `scenery: "crystals"`, and `jumpPower: 10` for the car
- **Candy land:** `scenery: "candy"`, `groundColor: "pink"`, `roadColor: "purple"`
- **Sports car:** `shape: "gt"`
- **Monster truck:** `shape: "truck"`, `size: 2`, `horn: "honk"`
- **Rocket race:** `shape: "rocket"`, `topSpeed: 120`, `boostPads: 12`
- **Hard mode:** `skill: 10`, `count: 7`, `width: 1`

## If the game shows a yellow warning
A value in `settings.js` is wrong. The warning tells you which one.
- Did you keep the quotes `" "` around the word?
- Did you keep the comma `,` at the end of the line?
- Is the word in the list that the comment shows?

## Files
| File | Purpose |
|---|---|
| `settings.js` | **Change this file.** |
| `game.js` | The game engine. Change it only for new features. |
| `index.html` | The page that starts the game. |
