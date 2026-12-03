// 🏁 MY RACING GAME — SETTINGS
//
// HOW TO CHANGE THE GAME
//   1. Change a word or a number after a colon ( : ).
//   2. Save this file.
//   3. Reload the game page.
//
// RULES
//   - Keep the quotes " " around words.
//   - Keep the comma , at the end of each line.
//   - Colors: use a name ("red", "hotpink", "gold", "limegreen")
//     or a color code ("#ff8800").
//   - If a value is wrong, the game uses the normal value and tells you.

window.SETTINGS = {

  gameName: "Turbo Rally",
  driverName: "Player 1",

  // 🚗 YOUR CAR
  // These are the start values. In the game, the player wins race tokens and uses them
  // in the GARAGE menu to upgrade the car. The RESET button there brings these values back.
  car: {
    shape: "gt",             // supercars: "gt", "wedge", "speedster", "hyper". Others: "racer", "truck", "rocket"
    color: "red",
    stripeColor: "white",
    wheelColor: "black",
    size: 1,                 // 0.5 = small, 1 = normal, 2 = giant
    topSpeed: 60,            // 20 = slow, 60 = normal, 120 = super fast
    acceleration: 5,         // 1 to 10
    brakes: 5,               // 1 to 10
    steering: 5,             // 1 to 10
    jumpPower: 5,            // 0 = no jump, 10 = very high jump
    spoiler: true,           // true or false
    horn: "beep",            // "beep", "honk" or "laser"
    health: 100,             // the health of each car. A crash removes health (a fast crash removes more). At 0, the car explodes. 0 = never
  },

  // 🗺️ THE COURSES
  // The player selects a course on the start screen.
  // To make a new course: copy one block from { to }, paste it at the end of the list, and change it.
  //
  //   shape:    "circuit", "circle", "oval", "wiggly", "flower", "peanut" or "square"
  //   time:     "day", "sunset", "night" or "space"
  //   scenery:  "trees", "cactus", "rocks", "dunes", "candy", "crystals", "grandstands", "raceway" or "none"
  courses: [
    {
      name: "Green Hills",
      cars: "supercars",     // the type of car on this course: "supercars", "formula", "stock", "electric" or "buggies"
      shape: "wiggly",
      size: 5,               // 1 = small, 10 = huge
      width: 5,              // 1 = narrow, 10 = very wide
      roadColor: "#444444",
      lineColor: "white",
      curbs: false,          // true = red and white edges
      barriers: true,        // true = tyre walls at the edges that stop the cars
      boostPower: 5,         // 0 = no boost, 5 = normal, 10 = very strong
      laps: 3,               // 1 to 20
      boostPads: 4,          // 0 to 12
      coins: 20,             // 0 to 100
      time: "day",
      skyColor: "",          // "" = automatic. Or a color: "purple"
      groundColor: "",       // "" = automatic. Or a color: "orange"
      scenery: "trees",
      sceneryAmount: 80,     // 0 to 300
      crowds: 30,            // 0 to 60. The number of grandstands with people around the track
      fog: true,             // true or false
      gravity: 5,            // 1 = moon, 5 = normal, 10 = heavy
    },
    {
      name: "Desert Dash",
      cars: "buggies",
      shape: "peanut",
      size: 6,
      width: 6,
      surface: "sand",       // "road", "dirt" or "sand"
      bumps: 10,             // 0 to 30. Small sand dunes across the track. The cars hop over them.
      roadColor: "#e3c27c",
      lineColor: "#f5e6c4",
      curbs: false,
      laps: 3,
      boostPads: 5,
      coins: 20,
      time: "sunset",
      skyColor: "",
      groundColor: "#d7b06a",
      scenery: "dunes",
      sceneryAmount: 70,
      crowds: 30,
      fog: true,
      gravity: 5,
    },
    {
      name: "Grand Prix Circuit",
      cars: "formula",
      shape: "circuit",
      size: 6,
      width: 6,
      roadColor: "#33363b",
      lineColor: "white",
      curbs: true,
      laps: 3,
      boostPads: 3,
      coins: 20,
      time: "day",
      skyColor: "",
      groundColor: "#3f9d4d",
      scenery: "raceway",    // a full race circuit: stands, crowds, pit building, sign boards
      sceneryAmount: 24,     // for "raceway": the number of grandstands around the circuit
      fog: false,
      gravity: 5,
    },
    {
      name: "Space Loop",
      cars: "electric",
      shape: "flower",
      size: 6,
      width: 7,
      roadColor: "#3b2a66",
      lineColor: "cyan",
      curbs: false,
      laps: 3,
      boostPads: 6,
      coins: 30,
      time: "space",
      skyColor: "",
      groundColor: "",
      scenery: "crystals",
      sceneryAmount: 120,
      crowds: 30,
      fog: false,
      gravity: 2,
    },
    {
      name: "Dirt Speedway",
      cars: "stock",
      shape: "oval",
      size: 6,
      width: 8,
      surface: "dirt",       // "road", "dirt" or "sand". On dirt and sand, the cars slide a little.
      jumps: 3,              // 0 to 8. The number of dirt ramps on the track
      roadColor: "#a9713c",
      lineColor: "white",
      curbs: false,
      laps: 4,
      boostPads: 2,
      coins: 20,
      time: "day",
      skyColor: "",
      groundColor: "#7c9a4a",
      scenery: "rocks",
      sceneryAmount: 60,
      crowds: 40,
      fog: true,
      gravity: 4,
    },
  ],

  // 🏎️ THE OTHER RACERS
  rivals: {
    count: 7,                // 0 to 7. With 7, there are 8 cars in the race.
    skill: 5,                // 1 = easy, 10 = very hard
    colors: ["dodgerblue", "gold", "limegreen", "purple", "orange", "hotpink", "cyan"],
    names: ["Zoom", "Blaze", "Comet", "Nitro", "Dash", "Sparky", "Bolt"],
    shapes: ["wedge", "speedster", "hyper", "gt", "wedge", "speedster", "hyper"],   // the same words as for your car
  },

  // 🪙 RACE TOKENS AND UPGRADES
  garage: {
    winTokens: 20,           // the tokens for a win
    upgradeCost: 5,          // the cost of one upgrade
    expensiveCost: 10,       // the cost of one upgrade when the trait is already high
    expensiveFromSpeed: 80,  // top speed from which an upgrade is expensive
  },

  // 🏬 THE DEALERSHIP: the price of each car, in race tokens
  dealership: {
    electric: 100,
    buggy: 300,
    supercar: 300,
    rally: 500,
    hypercar: 600,
    formula: 800,
  },

  // 🔊 SOUND
  sound: {
    on: true,                // true or false
    engine: "normal",        // "normal", "deep", "buzzy" or "electric"
  },

};
