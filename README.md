<p align="center"> <img src="https://www.codecollision.dev/git-head.png" alt="code / collision" /> </p>

People enter the coding world in a differently than when I was growing up. The internet increased our reach and many first-steps are in building business, productivity, & lifestyle applications.

I grew up coding games. My peer group was made up of many who built "casual games" with only a small handful building applications. Today's new class of coders has that inverted. 

Building games taught me a lot. There were the same basics you need in a business app - front end and back end, work.  But you also got to do lots of **other** stuff: *Game mechanics, game physics (movement, acceleration, friction, gravity), collision detection*

The best part was building the in-game AI. That's where magic happens - and not just magic. **So much learning.** Translating a game strategy into code ***hard***. And ultimately, it makes you a stronger coder. 

**code / collision is an attempt to expose application developers to the world of game development, while lowering the bar so you can focus on the interesting part.**

The game dynamics are handled. Object collision is handled. **You build the strategy.**

# How does it work?
code / collision is an ever-expanding library of games that work on the same set of principles:
- 2 teams
- Can be simultaneous or turn-based
- The game mechanics are handled
- You determine what your team's strategy is for the desired game
- You write the code for that strategy:
 - You are given the game-state in the parameters
 - You return 2 things: Angle you want to move, and overall Power.
- Your code is called periodically, **once per player on your team**
<p align="center"> <img src="https://www.codecollision.dev/git-codecollision.gif" alt="code / collision" /> </p>

# How do I code my strategy?
code / collision was built in vanilla JS. As long as you know some basic JavasScript, you can write a strategy:

```javascript
class mySoccerStrategy extends SoccerStrategy
{
	static strategy = CodeCollision.Register(this); //REQUIRED; DO NOT REMOVE
	
	execute //Return Power (0-100), and Angle (0 is forward, 90 is up, -90 is down, 180 is backwards)
	({
		id, //Represents which player this strategy is for  (Values: -1, 0, 1)
		position, // { x, y }
		field, // { width, height }
		teamMates, // [ {angle, distance, x, y, ball:{angle,distance} } ]
		otherTeam, // [ {angle, distance, x, y, ball:{angle,distance} } ]
		ball, // {angle, distance, x, y}
		ownGoal, //{ topPost{angle, distance, x, y},  bottomPost{angle, distance, x, y} }
		otherGoal //{ topPost{angle, distance, x, y},  bottomPost{angle, distance, x, y} }
		ownScore, //0, 1, 2, or 3 (game over)
		otherScore //0, 1, 2, or 3 (game over)
	})
	{
		if (id==0) { //this player will always go at the ball, with a random power-level
			return { angle: ball.angle, power:Math.random()*100 };
		}

		//this player will go for the ball if the ball is infront of the player,
		//otherwise they'll move straight back
		return { angle: Math.abs(ball.angle<90)? ball.angle : 180, power:Math.random()*100 };
	};
}
```

# Soccer

**Soccer** is real-time: each player chooses a new movement as soon as it
slows down, without waiting for the other players or the ball. **Soccer PbP**
retains the original turn-based game. Both use `SoccerStrategy`, the same
observations and scoring. Load `strategies/SoccerRealTime/RandomSoccerRealTime.js`
for a random real-time baseline.

Movement arrows in Soccer and Volleyball stay at the start of each movement
for about 300 ms while play continues.

# Sumo

**Sumo** is real-time: players decide independently as they slow down, with
fixed-origin movement arrows visible for 300 ms. **Sumo PbP** retains the
original shared turns. Both use `SumoStrategy` and elimination-only scoring.
Load `strategies/SumoRealTime/RandomSumoRealTime.js` for a random baseline.

# Roller Derby

**Roller Derby** is real-time: skaters decide independently as they slow down,
with fixed-origin movement arrows visible for 300 ms. **Roller Derby PbP**
retains the original shared turns. Both use `RollerDerbyStrategy`, the same
track-relative angles and lap scoring. Load
`strategies/RollerDerbyRealTime/RandomRollerDerbyRealTime.js` for a random baseline.

# Laser Tag

**Laser Tag** is real-time: players choose movements independently, and an
optional shot fires as soon as its shooter stops. Hits eliminate immediately;
simultaneous shots are resolved together. Beams remain visible for 800 ms, and
the shooter waits for its beam to clear before choosing again. Other players
keep moving. A round ends after visible beams clear.

Select **Laser Tag** and load
`strategies/LaserTagRealTime/RandomLaserTagRealTime.js` for a random baseline.
The observation and shot contract is the same as Laser Tag PbP below.

# Laser Tag PbP

Select **Laser Tag PbP** in `codecollision.html`, then load
`strategies/LaserTag/AimAtOpponents.js` and `strategies/LaserTag/RandomLaserTag.js`
to try the aiming example against the random baseline.

Two teams of three play in a connected rectangular maze with multiple routes.
Players bounce off walls. Eliminating the opposing team wins a round; the first
team to two round wins takes the match. Each round has a 120-second limit:
more survivors wins, while ties replay. Each new round or replay generates a
fresh maze and resets all players.

Extend `LaserTagStrategy` and register with `CodeCollision.Register(this)`.
Each decision receives `id` (`"1"`, `"2"`, `"3"`), `position`, `field`
(`width`, `height`, `playerRadius`), `walls`, `teamMates`, `otherTeam`,
`ownScore` and `otherScore`. Walls are detached rectangles
`{ x, y, width, height }` in field-relative coordinates, mirrored in x for away.
Player vectors contain `id, angle, distance, x, y`. Angles use the normal
team-relative convention.

Return `{ angle, power, blastLaser, blastAngle }`; firing is optional.
Movement arrows display for 800 ms, then players move and stop. After another
800 ms, simultaneous yellow laser beams appear for 800 ms. The first wall or
player blocks a beam, including teammates. Hit players are removed, leaving
translucent outlines until the round ends. Beams clear for 800 ms before the
next decision. Timeouts during a turn wait until its animation finishes.

The aiming example selects the nearest clear opponent, holds still and fires.
Without a clear shot it repositions randomly. It does not predict moving
opponents or provide full maze navigation.

# Volleyball

Select **Volleyball** in `codecollision.html`, then load
`strategies/Volleyball/justBumpItOver.js` and
`strategies/Volleyball/RandomVolleyball.js` to try the example against the
baseline.

Two teams of three play on a walled court with gravity and a net that reaches
three quarters of the way up. Land the ball on the other team's floor. Away
serves five balls, then home serves five; the higher score takes the round, and
at 5-5 away serves one deciding ball. The first team to two rounds wins.

Play is real time. Extend `VolleyballStrategy` and register with
`CodeCollision.Register(this)`. `execute` is called every tick (about 10 ms)
while a player is on the floor, and the jump starts at once. Airborne players
cannot steer. Return `{ angle, power }`: angle 0 is toward the net, 90 straight
up and 180 toward your back wall, and nobody can aim downward. Return power 0 to
wait. A ball that touches a player leaves at that player's angle, faster with
more power.

Each call receives `id` (`"1"` to `"3"`), `position`, `field`, `ball`,
`teamMates`, `otherTeam`, `ownScore`, `otherScore`, `ownRounds`, `otherRounds`
and `isServing`. `position` is `{ x, y }`: x from your own back wall and y up
from the floor. `field` is `{ width, height, netX, netHeight, gravity,
playerRadius, ballRadius, maxJumpSpeed }`. `ball` is `{ angle, distance, x, y,
vx, vy }`, with vx positive toward the opponent and vy positive upward. Player
entries are `{ id, angle, distance, x, y }`.

# How do I compete?
Right now, the idea is anyone to host their own "events." That is:
1. Get a bunch of coders together,
2. Pick one of the game types,
3. Give yourselves an agreed-upon coding time: 1 hour, 1 day, 1 week.
4. Host a competition where each strategy is pitted against the other! *(code / collision will manage the round-robin and leader-board)*

# How do I get started?
1.  Grab the code / collision repo.
2. Launch codecollision.html in the top level directory.
3. Click **Next** on the welcome screen and pick a game.
   Use the category tags to filter the tiles. Choose one category at a time;
   **All games** clears the filter.
4. Read its description, objective and rules, then click **Next**.
5. Hit **Create** to use the built-in editor to build your strategy.
6. You can test your strategy in real-time by hitting **Run**.
7. When you are happy with your strategy hit **Export** to save your strategy as a .JS file.
8. You can then load your strategy and others on the strategy screen by clicking **Load**.
9. Select which strategies you want to have compete and hit **Start**.

# Running the tests
Open `tests/index.html` directly in a browser. The standalone test page covers shared classes, current game types, and browser rendering without a build step, external packages, or network access.

`sh tools/check.sh` runs that page and the project principle checks in a headless browser.

# Contributing and fair play
Read [GUARDRAILS.md](GUARDRAILS.md) (AI agents start at [AGENTS.md](AGENTS.md)): competitors change only strategy files, and every commit must pass the tests and principle checks. Enable the hook once per clone:

```sh
git config core.hooksPath .githooks
```

The game runs entirely offline. The bundled Didact Gothic font has its own [license](assets/fonts/DidactGothic-OFL.txt).

# Check out a demo
[![code / collision demo](https://www.codecollision.dev/video.png)](https://www.youtube.com/watch?v=89jUgw39IP8)

# Release Notes
**Unreleased** - A step-by-step launch screen replaces the game drop-down, and every game now shows its description, objective and rules.

**[2026-12-31]** - Added Crokinole: two teams of five shoot from the edge of a round board, past eight pegs, into the center hole. A piece that falls into the gutter is out, and the most pieces sunk wins. Angle 0 aims at the hole, 90 is left, -90 is right and 180 is away, and power 100 gets about half way there from the opening spot.

**[2026-12-30]** - Added King of the Hill: touch the crown to become king, and bump the king to take it. A team's clock runs while one of its players is king, including between turns, and the longer total wins the 90 second match.

**[2026-12-29]** - Added Roller Derby: skate around a rink-shaped track, bounce the other team to slow them down, and be first to get a player back across the line. Unlike the other games, angles follow the track: 0 is forward, 90 is toward the inner wall, -90 is toward the outer wall, and 180 is backwards.

**[2021-12-19]** - After a few tournaments, I decided to add a new game: Basically 'soccer' only with different player masses. Participants can choose their team-makeup.

**[2021-11-11]** - code / collision is in pre-release. There's some definite code-cleanup that can be done, but in the interest of proving the concept, I'm making this available to a limited audience to help identify any issues, and where we can hopefully run an actual event together.
