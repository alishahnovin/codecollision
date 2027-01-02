// What each game is and how it is won. Shown to players during launch and read by
// AI agents, so keep it in step with the game code. Plain text only.
var GameInfo = (function() {
	"use strict";

	var games = {
		CaptureTheFlag: {
			name: "Capture the Flag",
			tags: ["Capture & Control"],
			summary: "Steal their flag and carry it home.",
			players: "-1, 0, 1",
			description: "Two teams of three on a rectangular field, each with a flag at its own end and an end zone behind it.",
			objective: "Bring the other team's flag back to your end zone. The first team to 3 points wins.",
			rules: [
				"Touching the other team's flag picks it up. Only one player holds it at a time.",
				"Bumping into a teammate passes the flag to them.",
				"Bumping into an opponent on their half captures you, and a carried flag returns to its spot. If both players are on the other team's half, both are captured.",
				"A captured player sits out three turns, then returns at the center of their own half.",
				"The match lasts 90 seconds. The higher score wins; equal scores draw."
			]
		},
		Crokinole: {
			name: "Crokinole",
			tags: [],
			summary: "Shoot your pieces into the center hole.",
			players: "1, 2, 3, 4, 5",
			description: "A round board with a hole in the middle, eight pegs around it and a gutter around the edge. Each team has five pieces, starting alternately around the edge.",
			objective: "Sink more pieces in the center hole than the other team.",
			rules: [
				"All pieces shoot at the same time each turn.",
				"Angle 0 aims at the hole, 90 is left, -90 is right and 180 is away from it.",
				"Power 100 travels about half the distance from the starting edge to the hole.",
				"A piece sinks only if it crosses the hole slowly enough; fast pieces skip over.",
				"A piece that falls into the gutter is out. Sunk and fallen pieces leave the board.",
				"The match ends when a team can no longer catch up, no pieces remain, or after 90 seconds. Equal counts draw."
			]
		},
		FloorIsLava: {
			name: "Floor is Lava",
			tags: ["Elimination"],
			summary: "Stay in the ring and out of the holes.",
			players: "1, 2, 3",
			description: "Two teams of three inside a ring where a new lava hole appears every turn.",
			objective: "Be the last team with a player still standing.",
			rules: [
				"A player who leaves the ring is out.",
				"A player who touches a hole is out.",
				"Holes vary in size and never go away.",
				"There is no time limit. If both teams are wiped out at once, away wins."
			]
		},
		KingOfTheHill: {
			name: "King of the Hill",
			tags: ["Capture & Control"],
			summary: "Grab the crown and keep it.",
			players: "-1, 0, 1",
			description: "Two teams of three on a walled rectangular field with a crown in the center.",
			objective: "Keep the crown on your team for longer than the other team does.",
			rules: [
				"The first player to touch the crown becomes king and carries it.",
				"Any new bump with the king takes the crown, even from a teammate.",
				"A team's clock runs while one of its players is king, including between turns.",
				"After 90 seconds the longer total wins; equal totals draw."
			]
		},
		LaserTag: {
			name: "Laser Tag PbP",
			tags: ["Play by Play", "Elimination"],
			summary: "Move through the maze and zap the other team.",
			players: "1, 2, 3",
			description: "Two teams of three in a walled maze that is randomly generated for each round.",
			objective: "Eliminate the other team to win a round. The first team to win 2 rounds takes the match.",
			rules: [
				"Each turn, a player returns an angle and a power, and may also fire by returning blastLaser: true with a blastAngle.",
				"Players bounce off walls. Shots are fired together, after all movement stops.",
				"A beam stops at the first wall or player it touches, including a teammate. A player who is hit is out for the round.",
				"After 120 seconds the team with more players left wins the round.",
				"If both teams have the same number left, or are wiped out together, the round is replayed."
			]
		},
		LaserTagRealTime: {
			name: "Laser Tag",
			tags: ["Real-Time", "Elimination"],
			summary: "Move and fire independently in a real-time maze.",
			players: "1, 2, 3",
			description: "Two teams of three in a walled maze that is randomly generated for each round.",
			objective: "Eliminate the other team to win a round. The first team to win 2 rounds takes the match.",
			rules: [
				"Players choose movements independently, without waiting for other players; arrows show their starting directions for 300 ms.",
				"Return blastLaser: true and a blastAngle to fire when that player's movement stops. The shooter waits 800 ms before choosing again; other players keep moving.",
				"Shots that finish on the same tick fire simultaneously. A beam stops at the first wall or player, including teammates, and hit players are removed immediately.",
				"Beams stay visible for 800 ms. When a round ends, the next round waits for visible beams to clear.",
				"After 120 seconds the team with more players left wins the round. Equal survivors or simultaneous elimination replay the round."
			]
		},
		RollerDerby: {
			name: "Roller Derby PbP",
			tags: ["Play by Play", "Sports"],
			summary: "Race a lap and bounce rivals on the way.",
			players: "1, 2, 3",
			description: "Two teams of three on a rink-shaped track with walls on the inside and outside.",
			objective: "Be the first to get one of your players around the track and across the line.",
			rules: [
				"All players choose a move together, then wait for movement to stop before the next turn.",
				"Players cannot leave the track; they rebound off both walls.",
				"Angles follow the track: 0 is forward, 90 is toward the inner wall, -90 is toward the outer wall and 180 is backwards.",
				"Bumping other players is allowed and slows them down.",
				"Skating backwards over the line does not count as a lap.",
				"If nobody finishes within 180 seconds, the match is a draw."
			]
		},
		RollerDerbyRealTime: {
			name: "Roller Derby",
			tags: ["Sports", "Real-Time"],
			summary: "Race a lap with independent, continuous movement.",
			players: "1, 2, 3",
			description: "Two teams of three on a rink-shaped track with walls on the inside and outside.",
			objective: "Be the first to get one of your players around the track and across the line.",
			rules: [
				"Players choose movements independently as they slow down, without waiting for others. Arrows show their starting directions for 300 ms.",
				"Players cannot leave the track; they rebound off both walls.",
				"Angles follow the track: 0 is forward, 90 is toward the inner wall, -90 is toward the outer wall and 180 is backwards.",
				"Bumping other players is allowed and slows them down.",
				"Skating backwards over the line does not count as a lap.",
				"If nobody finishes within 180 seconds, the match is a draw."
			]
		},
		Soccer: {
			name: "Soccer PbP",
			tags: ["Play by Play", "Sports", "Ball Games"],
			summary: "Knock the ball into their net.",
			players: "-1, 0, 1",
			description: "Two teams of three on a walled field with a ball and a goal at each end.",
			objective: "Push the ball into the other team's net. The first team to 3 goals wins.",
			rules: [
				"All players choose a move together, then wait for movement to stop before the next turn.",
				"There is no kick: players move the ball by running into it.",
				"Players and the ball rebound off the walls.",
				"Positions reset after each goal.",
				"The match lasts 90 seconds. The higher score wins; equal scores draw."
			]
		},
		SoccerRealTime: {
			name: "Soccer",
			tags: ["Sports", "Ball Games", "Real-Time"],
			summary: "Soccer without waiting for turns.",
			players: "-1, 0, 1",
			description: "Two teams of three on a walled field with a ball and a goal at each end.",
			objective: "Push the ball into the other team's net. The first team to 3 goals wins.",
			rules: [
				"Play is continuous: each player chooses a new movement as soon as it slows to a stop, without waiting for the ball or other players.",
				"Movement arrows stay visible for about 300 ms while play continues.",
				"There is no kick: players move the ball by running into it. Players and the ball rebound off the walls.",
				"Positions reset after each goal.",
				"The match lasts 90 seconds. The higher score wins; equal scores draw."
			]
		},
		SoccerChess: {
			name: "Soccer Chess",
			tags: ["Sports", "Ball Games"],
			summary: "Soccer, one team turn at a time.",
			players: "-1, 0, 1",
			description: "Soccer where the teams take turns moving, like a board game. The home team goes first.",
			objective: "Push the ball into the other team's net. The first team to 3 goals wins.",
			rules: [
				"Only one team moves on each turn; your strategy is not called on the other team's turn.",
				"There is no kick: players move the ball by running into it.",
				"Positions reset after each goal.",
				"The match lasts 180 seconds. The higher score wins; equal scores draw."
			]
		},
		SoccerSML: {
			name: "Soccer SML",
			tags: ["Sports", "Ball Games"],
			summary: "Soccer with small, medium or large players.",
			players: "-1, 0, 1",
			description: "Soccer where your strategy chooses a size for each player.",
			objective: "Push the ball into the other team's net. The first team to 3 goals wins.",
			rules: [
				"Each player is small, medium or large, chosen by calling initSize(SMALL), initSize(MEDIUM) or initSize(LARGE).",
				"Larger players hit harder but move more slowly; smaller players are quicker.",
				"There is no kick: players move the ball by running into it.",
				"Positions reset after each goal.",
				"The match lasts 90 seconds. The higher score wins; equal scores draw."
			]
		},
		Sumo: {
			name: "Sumo PbP",
			tags: ["Play by Play", "Sports", "Elimination"],
			summary: "Shove rivals out of the ring.",
			players: "1, 2, 3",
			description: "Two teams of three inside a ring with no walls.",
			objective: "Push every player on the other team out of the ring.",
			rules: [
				"All players choose a move together, then wait for movement to stop before the next turn.",
				"A player whose center leaves the ring is out.",
				"Players are moved only by their own strategy and by collisions.",
				"There is no time limit. If both teams are wiped out at once, away wins."
			]
		},
		SumoRealTime: {
			name: "Sumo",
			tags: ["Sports", "Real-Time", "Elimination"],
			summary: "Shove rivals out of the ring in real time.",
			players: "1, 2, 3",
			description: "Two teams of three inside a ring with no walls.",
			objective: "Push every player on the other team out of the ring.",
			rules: [
				"Players choose movements independently as they slow down, without waiting for others. Arrows show their starting directions for 300 ms.",
				"A player whose center leaves the ring is out.",
				"Players are moved only by their own strategy and by collisions.",
				"There is no time limit. If both teams are wiped out at once, away wins."
			]
		},
		Volleyball: {
			name: "Volleyball",
			tags: ["Sports", "Ball Games", "Real-Time"],
			summary: "Jump and knock the ball over the net.",
			players: "1, 2, 3",
			description: "Two teams of three on a walled court with gravity and a net in the middle that reaches three quarters of the way up.",
			objective: "Land the ball on the other team's floor. Win 2 rounds to take the match.",
			rules: [
				"Angle 0 is toward the net, 90 is straight up and 180 is toward your back wall. Nobody can aim downward.",
				"Play is real time. A player on the floor is asked for an angle and power and jumps right away; in the air it cannot steer. A very flat jump slides along the floor.",
				"Movement arrows stay visible for about 300 ms while play continues.",
				"A ball that touches a player flies off at that player's angle, faster with more power.",
				"The ball bounces off the walls, ceiling and net. A point goes to the other team when it hits your floor.",
				"Away serves five balls, then home serves five. The team with more points wins the round; at 5-5, away serves one deciding ball."
			]
		}
	};

	Object.keys(games).forEach(function(key) {
		Object.freeze(games[key].tags);
		Object.freeze(games[key].rules);
		Object.freeze(games[key]);
	});
	return Object.freeze(games);
})();

var GameFilters = (function() {
	"use strict";

	var categories = ["Play by Play", "Sports", "Ball Games", "Real-Time", "Elimination", "Capture & Control"];

	function create(doc, cards, selected)
	{
		var container = doc.createElement("div");
		container.className = "gameFilters";
		var hint = doc.createElement("p");
		hint.className = "gameFiltersHint";
		hint.textContent = "Filter games by category";
		var buttons = doc.createElement("div");
		buttons.className = "gameFilterButtons";
		buttons.setAttribute("role", "group");
		buttons.setAttribute("aria-label", "Game categories");
		var status = doc.createElement("p");
		status.className = "gameFilterStatus";
		status.setAttribute("role", "status");
		status.setAttribute("aria-live", "polite");

		function update()
		{
			var visible = 0;
			var activeTag = selected.values().next().value;
			cards.forEach(function(card) {
				card.element.hidden = !!activeTag && !card.tags.includes(activeTag);
				if (!card.element.hidden) { visible++; }
			});
			buttons.querySelectorAll("button").forEach(function(button) {
				var tag = button.dataset.tag;
				button.setAttribute("aria-pressed", String(tag ? selected.has(tag) : selected.size === 0));
			});
			status.textContent = visible ? "Showing " + visible + " of " + cards.length + " games." :
				"No games match this filter. Select All games to clear it.";
		}

		function addButton(label, tag)
		{
			var button = doc.createElement("button");
			button.type = "button";
			button.className = "gameFilter";
			button.textContent = label;
			button.dataset.tag = tag;
			button.addEventListener("click", function() {
				var wasSelected = selected.has(tag);
				selected.clear();
				if (tag && !wasSelected) { selected.add(tag); }
				update();
			});
			buttons.appendChild(button);
		}

		addButton("All games", "");
		categories.forEach(function(tag) { addButton(tag, tag); });
		container.append(hint, buttons, status);
		update();
		return container;
	}

	return Object.freeze({ create: create });
})();
