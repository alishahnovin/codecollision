(function() {
	function setup(strategy)
	{
		var game = createGame(RollerDerbyRealTimeGame, strategy);
		attachTimer(game);
		return game;
	}

	test("Real-time Roller Derby starts both teams forward from their grid positions", function() {
		var game = setup(createStrategy(0, 100));
		var starts = game.players.map(function(player) { return { x: player.x, progress: player.progress }; });
		for (var tick = 0; tick < 5; tick++) { game.tick(); }
		game.players.forEach(function(player, index) {
			assert(player.x > starts[index].x, "Both teams move in the track's forward direction");
			assert(player.progress > starts[index].progress, "Lap progress updates while moving");
		});
		assert(!game.paused);
	});

	test("Real-time Roller Derby asks idle skaters without waiting for moving skaters", function() {
		var calls = [];
		var game = setup(createStrategy(0, 0, function(state) { calls.push(state.id); }));
		var moving = game.homeTeam.players[0];
		moving.vx = 5;
		var x = moving.x;
		game.tick();
		assert(moving.x > x);
		assertEqual(calls.length, 5);
		game.tick();
		assertEqual(calls.length, 10);
		moving.vx = 0.24;
		moving.vy = 0;
		game.tick();
		assertEqual(calls.length, 16);
		assert(!game.paused);
	});

	test("Real-time Roller Derby keeps collisions active during independent movement", function() {
		var game = setup(createStrategy(0, 0));
		var moving = game.homeTeam.players[0];
		var target = game.awayTeam.players[0];
		placeOnTrack(game, moving, 0, 180);
		placeOnTrack(game, target, 35, 180);
		moving.vx = 5;
		game.tick();
		assert(target.vx > 0, "Contact transfers momentum to the other skater");
	});

	test("Real-time Roller Derby arrows remain at their origins for 300 ms", function() {
		var originalNow = Date.now;
		var now = 10000;
		try
		{
			Date.now = function() { return now; };
			var game = setup(createStrategy(0, 100));
			var player = game.homeTeam.players[0];
			var x = player.x, y = player.y;
			var arrows = [];
			game.drawVector = function(vector) { arrows.push(vector); };
			game.tick();
			assertEqual(arrows.length, 6);
			assert(player.x > x && !game.paused);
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

	["home", "away"].forEach(function(side) {
		test("Real-time Roller Derby can complete a lap from the " + side + " opening grid", function() {
			var forward = createStrategy(0, 50);
			var idle = createStrategy(0, 0);
			var game = setup(side === "home" ? forward : idle);
			if (side === "away")
			{
				game.awayTeam.strategy = forward;
				game.awayTeam.players.forEach(function(player) { player.strategy = forward; });
			}
			else
			{
				game.awayTeam.strategy = idle;
				game.awayTeam.players.forEach(function(player) { player.strategy = idle; });
			}
			game.redraw = function() {};
			for (var tick = 0; tick < 10000 && game.isReady; tick++) { game.tick(); }
			assert(game.winner === forward, "The forward team completes a lap");
			assert(game[side + "Team"].players.some(function(player) { return player.progress >= 1; }));
		});
	});

	test("Real-time Roller Derby ends at the finish or timeout before another decision", function() {
		var calls = 0;
		var game = setup(createStrategy(0, 100, function() { calls++; }));
		game.awayTeam.players[0].progress = 1.01;
		game.tick();
		assertEqual(calls, 0);
		assert(game.winner === game.awayTeam.strategy && game.awayTeam.score === 1);
		assert(!game.isReady && game.paused);

		game = setup(createStrategy(0, 100, function() { calls++; }));
		game.timer.hasTimedOut = true;
		game.tick();
		assertEqual(calls, 0);
		assert(game.winner === false && !game.isReady);
	});
})();
