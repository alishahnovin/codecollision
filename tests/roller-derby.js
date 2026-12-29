function derbyRadius(game, player)
{
	return game.field.getNormal(player).distance;
}

function placeOnTrack(game, player, distance, radius)
{
	Object.assign(player, game.field.getPoint(distance, radius), { vx: 0, vy: 0 });
	player.resetProgress();
}

// Runs the real engine tick, without timers, until a match ends or the move limit.
function simulateDerby(homeStrategy, awayStrategy, maxMoves)
{
	var game = new RollerDerbyGame({ homeStrategy: homeStrategy, awayStrategy: awayStrategy,
		playerType: RollerDerbyPlayer, isEditMode: true });
	attachTimer(game);
	var moves = 0;
	var escaped = 0;
	var nextMove = game.nextMove;
	var originalSetTimeout = window.setTimeout;
	game.nextMove = function() { moves++; nextMove.call(this); };
	window.setTimeout = function() {};
	try
	{
		for (var tick = 0; tick < 100000 && game.isReady && moves <= maxMoves; tick++)
		{
			game.paused = false;
			game.tick();
			game.players.forEach(function(player) {
				var radius = derbyRadius(game, player);
				if (radius < game.field.innerRadius + player.radius - 0.001 ||
					radius > game.field.outerRadius - player.radius + 0.001) { escaped++; }
			});
		}
	}
	finally { window.setTimeout = originalSetTimeout; }
	return { game: game, moves: moves, escaped: escaped };
}

test("Roller Derby starts both teams behind the line in an alternating 2x3 grid", function() {
	var game = createGame(RollerDerbyGame);
	var columns = {};
	var lanes = {};
	game.players.forEach(function(player) {
		assert(player.progress < 0 && player.progress > -0.25, "Player must start just behind the line");
		var column = player.progress.toFixed(4);
		var lane = derbyRadius(game, player).toFixed(1);
		(columns[column] = columns[column] || []).push(player);
		(lanes[lane] = lanes[lane] || []).push(player);
	});
	assertEqual([Object.keys(columns).length, Object.keys(lanes).length], [3, 2]);
	Object.values(columns).forEach(function(pair) { assert(pair[0].team !== pair[1].team); });
	Object.values(lanes).forEach(function(row) {
		row.sort(function(a, b) { return a.progress - b.progress; });
		assert(row[0].team !== row[1].team && row[1].team !== row[2].team);
	});
	game.players.forEach(function(a) {
		game.players.forEach(function(b) {
			assert(a === b || Math.hypot(a.x - b.x, a.y - b.y) >= a.radius + b.radius, "Players must not overlap");
		});
	});
});

test("Roller Derby track distance and points round-trip around the whole rink", function() {
	var field = createGame(RollerDerbyGame).field;
	assertEqual([field.width, field.height], [1200, 700]);
	[100, 180, 260].forEach(function(radius) {
		for (var distance = 1; distance < field.length; distance += 7)
		{
			var point = field.getPoint(distance, radius);
			assertClose(field.getNormal(point).distance, radius, 1e-9);
			assertClose(field.wrapDistance(field.getTrackDistance(point) - distance), 0, 1e-9);
		}
	});
});

test("Roller Derby walls rebound players on straights, ends and rounded corners", function() {
	var game = createGame(RollerDerbyGame);
	var player = game.homeTeam.players[0];
	var field = game.field;
	var corner = field.coreHalfWidth + field.middleRadius * Math.PI / 4;
	var end = field.coreHalfWidth + field.middleRadius * Math.PI / 2 + field.coreHalfHeight;
	[0, corner, end, field.length / 2].forEach(function(distance) {
		[{ start: 255, speed: 10, limit: 260 }, { start: 105, speed: -10, limit: 100 }].forEach(function(wall) {
			placeOnTrack(game, player, distance, wall.start);
			var normal = field.getNormal(player);
			player.vx = wall.speed * normal.x;
			player.vy = wall.speed * normal.y;
			player.advance();
			assertClose(derbyRadius(game, player), wall.limit, 1e-9);
			assert((player.vx * normal.x + player.vy * normal.y) * wall.speed < 0, "Velocity into the wall must reverse");
		});
	});
	Object.assign(player, { x: field.centerX, y: field.centerY + 1 });
	player.boundaryCollision();
	assertClose(derbyRadius(game, player), 100, 1e-9);
	assert(player.y > field.centerY, "Player leaves the island by its nearest side");
});

test("Roller Derby angles are relative to the track everywhere on the loop", function() {
	var field = createGame(RollerDerbyGame).field;
	var corner = field.coreHalfWidth + field.middleRadius * Math.PI / 4;
	var end = field.coreHalfWidth + field.middleRadius * Math.PI / 2 + field.coreHalfHeight;
	var places = [
		{ distance: 0, heading: 0 }, { distance: corner, heading: 45 }, { distance: end, heading: 90 },
		{ distance: field.length / 2, heading: 180 }, { distance: field.length - corner, heading: 315 }
	];
	places.forEach(function(place) {
		[{ angle: 0, ahead: 1, inward: 0 }, { angle: 180, ahead: -1, inward: 0 },
			{ angle: 90, ahead: 0, inward: 1 }, { angle: -90, ahead: 0, inward: -1 }].forEach(function(move) {
			var game = createGame(RollerDerbyGame, createStrategy(move.angle, 50));
			[game.homeTeam.players[0], game.awayTeam.players[0]].forEach(function(player) {
				placeOnTrack(game, player, place.distance, 180);
				player.setDirection();
				var radians = place.heading * Math.PI / 180;
				var forward = player.vx * Math.cos(radians) - player.vy * Math.sin(radians);
				var inward = -player.vx * Math.sin(radians) - player.vy * Math.cos(radians);
				assertClose(forward, 5 * move.ahead, 1e-9);
				assertClose(inward, 5 * move.inward, 1e-9);
			});
		});
	});
});

test("Roller Derby strategies receive relative players, closest, furthest and leader", function() {
	var observed;
	var game = createGame(RollerDerbyGame, createStrategy(0, 0, function(state) { observed = state; }));
	var me = game.homeTeam.players[0];
	var layout = [
		[me, 0], [game.homeTeam.players[1], 90], [game.homeTeam.players[2], -130],
		[game.awayTeam.players[0], game.field.length / 2 - 50], [game.awayTeam.players[1], 450], [game.awayTeam.players[2], -270]
	];
	layout.forEach(function(entry) { placeOnTrack(game, entry[0], entry[1], 180); });
	me.setDirection();
	assertEqual([observed.teamMates.length, observed.otherTeam.length], [2, 3]);
	assert(observed.closest.isTeamMate && observed.closest.id === "2");
	assert(!observed.furthest.isTeamMate && observed.furthest.id === "1");
	assert(!observed.leader.isTeamMate && observed.leader.id === "1");
	assertClose(observed.closest.angle, 0, 1e-9);
	assertClose(Math.abs(observed.teamMates[1].angle), 180, 1e-9);
	assertClose(observed.position.progress, 0, 1e-9);
	assertClose(observed.position.lane, 0.5, 1e-9);
});

test("Roller Derby requires a full forward lap, not a backwards crossing", function() {
	var game = createGame(RollerDerbyGame);
	var player = game.awayTeam.players[0];
	var stopped = attachTimer(game);
	var lap = game.field.length;
	function skate(from, length)
	{
		var direction = length < 0 ? -1 : 1;
		for (var travelled = 5; travelled <= Math.abs(length); travelled += 5)
		{
			Object.assign(player, game.field.getPoint(from + travelled * direction, 180));
			game.checkGameConditions();
		}
	}
	placeOnTrack(game, player, -50, 180);
	CodeCollision.finishCount = 0;
	skate(-50, -200);
	skate(-250, 200);
	skate(-50, lap);
	assertEqual(CodeCollision.finishCount, 0);
	skate(lap - 50, 60);
	assertEqual(CodeCollision.finishCount, 1);
	assert(game.winner === game.awayTeam.strategy);
	assertEqual([game.homeTeam.score, game.awayTeam.score], [0, 1]);
	assert(stopped());
});

test("Roller Derby picks whoever is farthest past the line on a shared finish", function() {
	var game = createGame(RollerDerbyGame);
	attachTimer(game);
	game.homeTeam.players[0].progress = 1.01;
	game.awayTeam.players[2].progress = 1.2;
	game.checkGameConditions();
	assert(game.winner === game.awayTeam.strategy);
	assertEqual([game.homeTeam.score, game.awayTeam.score], [0, 1]);
});

test("Roller Derby reset returns skaters to the grid with fresh lap progress", function() {
	var game = createGame(RollerDerbyGame);
	var player = game.homeTeam.players[0];
	var start = [player.x, player.y, player.progress];
	placeOnTrack(game, player, 900, 180);
	player.progress = 0.8;
	game.reset();
	assertEqual([player.x, player.y, player.progress], start);
});

test("Roller Derby editor template compiles into a working strategy", function() {
	var body = new RollerDerbyStrategy().execute.toString();
	var Template = new Function("return class extends RollerDerbyStrategy {\n" + body + "\n}")();
	Template.label = "Template";
	var vector = createGame(RollerDerbyGame, Template).homeTeam.players[0].setDirection();
	assertClose(vector.vx, 1, 1e-9);
	assertClose(vector.vy, 0, 1e-9);
});

test("Roller Derby strategies clamp requested power to the shared range", function() {
	[[-10, 0], [50, 5], [1000, 10]].forEach(function(pair) {
		var game = createGame(RollerDerbyGame, createStrategy(0, pair[0]));
		var vector = game.homeTeam.players[0].setDirection();
		assertClose(Math.hypot(vector.vx, vector.vy), pair[1], 1e-10);
	});
});

test("Roller Derby draws when time expires before anyone finishes", function() {
	var game = createGame(RollerDerbyGame);
	attachTimer(game, true);
	CodeCollision.finishCount = 0;
	game.checkGameConditions();
	assertEqual([game.winner, CodeCollision.finishCount], [false, 1]);
});

[{ name: "home", sides: [justKeepSkating, null] }, { name: "away", sides: [null, justKeepSkating] }].forEach(function(scenario) {
	test("justKeepSkating completes a lap through the real engine as " + scenario.name, function() {
		var idle = createStrategy(0, 0);
		justKeepSkating.label = "justKeepSkating"; // normally set by CodeCollision.Register
		var run = simulateDerby(scenario.sides[0] || idle, scenario.sides[1] || idle, 40);
		assert(run.game.winner === justKeepSkating, "Skater must finish within 40 moves");
		assert(run.moves > 5, "A lap must take several moves");
		assertEqual(run.escaped, 0);
	});
});

test("Roller Derby players never leave the track during full-power chaos", function() {
	var seed = 7;
	var random = function() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
	var Chaos = class extends RollerDerbyStrategy
	{
		execute() { return { angle: random() * 360 - 180, power: 100 }; }
	};
	Chaos.label = "Chaos";
	var run = simulateDerby(Chaos, Chaos, 100);
	assertEqual(run.escaped, 0);
});
