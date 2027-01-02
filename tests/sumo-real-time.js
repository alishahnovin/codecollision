(function() {
	function setup(strategy)
	{
		var game = createGame(SumoRealTimeGame, strategy);
		attachTimer(game);
		return game;
	}

	test("Real-time Sumo starts both sides moving from their opening positions", function() {
		var game = setup(createStrategy(0, 100));
		var home = game.homeTeam.players[0], away = game.awayTeam.players[0];
		var homeX = home.x, awayX = away.x;
		for (var tick = 0; tick < 3; tick++) { game.tick(); }
		assert(home.x > homeX && away.x < awayX);
		assert(!game.paused);
	});

	test("Real-time Sumo lets idle players decide while another player moves", function() {
		var calls = 0;
		var game = setup(createStrategy(0, 0, function() { calls++; }));
		var moving = game.homeTeam.players[0];
		moving.vx = 5;
		var x = moving.x;
		game.tick();
		assert(moving.x > x);
		assertEqual(calls, 5);
		game.tick();
		assertEqual(calls, 10);
		moving.vx = 0.24;
		moving.vy = 0;
		game.tick();
		assertEqual(calls, 16);
		assert(!game.paused);
	});

	test("Real-time Sumo continues to resolve collisions", function() {
		var game = setup(createStrategy(0, 0));
		var moving = game.homeTeam.players[0], target = game.awayTeam.players[0];
		Object.assign(moving, { x: 520, y: 550, vx: 5, vy: 0 });
		Object.assign(target, { x: 559, y: 550, vx: 0, vy: 0 });
		game.tick();
		assert(target.vx > 0, "Contact transfers momentum to the other player");
	});

	test("Real-time Sumo arrows stay at movement origins for 300 ms", function() {
		var originalNow = Date.now, now = 10000;
		try
		{
			Date.now = function() { return now; };
			var game = setup(createStrategy(0, 100));
			var home = game.homeTeam.players[0], x = home.x, y = home.y;
			var arrows = [];
			game.drawVector = function(vector) { arrows.push(vector); };
			game.tick();
			assertEqual(arrows.length, 6);
			assert(home.x > x && !game.paused);
			now += 299;
			arrows.length = 0;
			game.tick();
			assertEqual(arrows.length, 6);
			assert(arrows.some(function(arrow) { return arrow.x === x && arrow.y === y; }));
			now++;
			arrows.length = 0;
			game.tick();
			assertEqual(arrows.length, 0);
		}
		finally { Date.now = originalNow; }
	});

	test("Real-time Sumo removes a ringed-out player and its arrow without stopping others", function() {
		var game = setup(createStrategy(0, 0));
		var victim = game.awayTeam.players[0];
		Object.assign(victim, { x: 899, y: 550, vx: 5, vy: 0 });
		game.recordMovementArrow(victim, { x: victim.x, y: victim.y, vx: 5, vy: 0 });
		game.tick();
		assert(victim.x > 900);
		game.tick();
		assert(!game.players.includes(victim) && !game.objects.includes(victim));
		assert(!game.awayTeam.players.includes(victim) && !game.movementArrows.has(victim));
		assert(game.isReady && !game.paused);
	});

	test("Real-time Sumo ends when a team is eliminated before another decision", function() {
		var calls = 0;
		var game = setup(createStrategy(0, 100, function() { calls++; }));
		game.awayTeam.players.forEach(function(player) { player.x = 0; player.y = 0; });
		game.tick();
		assertEqual(calls, 0);
		assert(game.winner === game.homeTeam.strategy && !game.isReady && game.paused);
	});

	test("Real-time Sumo continues after the inherited timer expires", function() {
		var calls = 0;
		var game = setup(createStrategy(0, 100, function() { calls++; }));
		var home = game.homeTeam.players[0], x = home.x;
		game.timer.hasTimedOut = true;
		game.tick();
		assertEqual(calls, 6);
		assert(home.x > x && game.isReady && !game.paused);
	});
})();
