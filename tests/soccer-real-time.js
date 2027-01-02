(function() {
	function setup(home, away)
	{
		var game = createGame(SoccerRealTimeGame, home);
		if (away)
		{
			game.awayTeam.strategy = away;
			game.awayTeam.players.forEach(function(player) { player.strategy = away; });
		}
		attachTimer(game);
		return game;
	}

	test("Real-time soccer starts both sides immediately and mirrors movement", function() {
		var game = setup(createStrategy(0, 100));
		var home = game.homeTeam.players[0];
		var away = game.awayTeam.players[0];
		var homeX = home.x, awayX = away.x;
		game.tick();
		assert(home.x > homeX && away.x < awayX);
		assertClose(home.vx, -away.vx, 1e-10);
	});

	test("Real-time soccer lets an idle player decide while another player and the ball move", function() {
		var calls = [];
		var game = setup(createStrategy(90, 0, function(state) { calls.push(state.id); }), createStrategy(90, 0));
		var moving = game.homeTeam.players[0];
		moving.vx = 5;
		game.ball.vx = 3;
		var x = moving.x, ballX = game.ball.x;
		game.tick();
		assert(moving.x > x && game.ball.x > ballX);
		assertEqual(calls.length, 2);
		assert(!calls.includes(moving.id));
		game.tick();
		assertEqual(calls.length, 4);
		assert(!game.paused);
	});

	test("Real-time soccer asks a slowing player again without waiting for the ball", function() {
		var calls = 0;
		var game = setup(createStrategy(0, 100, function() { calls++; }));
		game.tick();
		var player = game.homeTeam.players[0];
		var first = calls;
		player.vx = 0.24;
		player.vy = 0;
		game.ball.vx = 5;
		game.tick();
		assertEqual(calls, first + 1);
		assert(player.vx > 1);
		assert(game.ball.vx > 1);
	});

	test("Real-time soccer keeps ball contact active while players move", function() {
		var game = setup(createStrategy(0, 0));
		var player = game.homeTeam.players[0];
		player.vx = 5;
		game.ball.x = player.x + player.radius + game.ball.radius - 1;
		game.ball.y = player.y;
		game.tick();
		assert(game.ball.vx > 0);
		assert(game.ball.x > player.x);
	});

	test("Real-time soccer resets after a goal and stops decisions at timeout", function() {
		var calls = 0;
		var game = setup(createStrategy(0, 0, function() { calls++; }));
		game.ball.x = game.homeTeam.net.topPost.x - 20;
		game.ball.y = game.homeTeam.net.topPost.y + 50;
		game.tick();
		assertEqual(game.awayTeam.score, 1);
		assertEqual([game.ball.x, game.ball.y], [game.width / 2, game.height / 2]);
		assertEqual(calls, 6);
		game.timer.hasTimedOut = true;
		game.tick();
		assertEqual(calls, 6);
	});

	[
		{ name: "Soccer", type: SoccerRealTimeGame },
		{ name: "Volleyball", type: VolleyballGame }
	].forEach(function(spec) {
		test(spec.name + " draws movement arrows for 300 ms while players keep moving", function() {
			var realNow = Date.now;
			var now = 10000;
			try
			{
				Date.now = function() { return now; };
				var game = createGame(spec.type, createStrategy(60, 100));
				attachTimer(game);
				var drawn = [];
				game.drawVector = function(vector) { drawn.push(vector); };
				var home = game.homeTeam.players[0];
				var x = home.x;
				var y = home.y;
				var startX = x;
				game.tick();
				assert(home.x > x && !game.paused);
				assertEqual(drawn.length, 6);
				assert(drawn.some(function(vector) { return vector.color === game.homeTeam.color && vector.vx > 0; }));
				assert(drawn.some(function(vector) { return vector.color === game.awayTeam.color && vector.vx < 0; }));
				now += 299;
				drawn.length = 0;
				x = home.x;
				game.tick();
				assert(home.x > x && !game.paused);
				assertEqual(drawn.length, 6);
				assert(drawn.some(function(vector) { return vector.x === startX && vector.y === y; }));
				now++;
				drawn.length = 0;
				game.tick();
				assertEqual(drawn.length, 0);
				game.recordMovementArrow(home, { x: home.x, y: home.y, vx: 1, vy: 0 });
				game.recordMovementArrow(home, { x: home.x, y: home.y, vx: 0, vy: 0 });
				assertEqual(game.movementArrows.get(home).vx, 1);
				game.recordMovementArrow(home, { x: home.x, y: home.y, vx: -1, vy: 0 });
				assertEqual(game.movementArrows.get(home).vx, -1);
				game.reset();
				assertEqual(game.movementArrows.size, 0);
			}
			finally { Date.now = realNow; }
		});
	});
})();
