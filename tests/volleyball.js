(function() {
	function setup(home, away)
	{
		var game = createGame(VolleyballGame, home);
		if (away)
		{
			game.awayTeam.strategy = away;
			game.awayTeam.players.forEach(function(player) { player.strategy = away; });
		}
		attachTimer(game);
		return game;
	}

	function place(object, x, y, vx, vy)
	{
		object.x = x;
		object.y = y;
		object.vx = vx || 0;
		object.vy = vy || 0;
	}

	test("Volleyball starts three a side on the floor and tosses the ball to the away side", function() {
		var game = setup();
		assertEqual([game.players.length, game.objects.length, game.netHeight / game.field.height], [6, 7, 0.75]);
		assert(game.players.every(function(player) { return player.isGrounded(); }));
		assert(game.servingTeam() === game.awayTeam && game.ball.x > game.netX);
	});

	test("Volleyball never lets a player jump downward", function() {
		[[-30, 0], [-90, 0], [-91, 180], [270, 0], [200, 180], [90, 90]].forEach(function(pair) {
			var game = setup(createStrategy(pair[0], 100), createStrategy(pair[0], 100));
			game.nextMove();
			game.players.forEach(function(player) {
				assert(player.vy <= 0, "Moves down for " + pair[0]);
				assert(Math.abs(player.aim - pair[1] * Math.PI / 180) < 1e-9, "Wrong angle for " + pair[0]);
			});
		});
	});

	test("Volleyball gives both teams the same mirrored view", function() {
		var home = [];
		var away = [];
		var game = setup(
			createStrategy(90, 0, function(state) { home.push(state); }),
			createStrategy(90, 0, function(state) { away.push(state); }));
		place(game.ball, game.netX, 150, 3, -2);
		game.nextMove();
		var rounded = function(value) { return Math.round(value * 1000) / 1000; };
		assertEqual([rounded(home[0].position.x), home[0].position.y], [rounded(away[0].position.x), away[0].position.y]);
		assertEqual([home[0].ball.x, away[0].ball.x, home[0].ball.y], [500, 500, 550]);
		assertEqual([home[0].ball.vx, away[0].ball.vx, home[0].ball.vy], [3, -3, 2]);
		assertEqual(rounded(home[0].ball.angle), rounded(away[0].ball.angle));
		assertEqual([home[0].isServing, away[0].isServing], [false, true]);
	});

	test("Volleyball gravity brings a jump back down on the jumper's own half", function() {
		var game = setup(createStrategy(30, 100), createStrategy(30, 100));
		place(game.ball, game.netX, 150);
		game.nextMove();
		var peak = game.floor;
		var crossed = false;
		for (var i = 0; i < 300; i++)
		{
			game.players.forEach(function(player) {
				player.advance();
				peak = Math.min(peak, player.y);
				crossed = crossed || (player.isMirrored? player.x - player.radius < game.netX : player.x + player.radius > game.netX);
			});
		}
		assert(!crossed, "A player passed the net");
		assert(peak < game.floor - 100, "Players left the floor");
		assert(game.players.every(function(player) { return player.isGrounded(); }));
	});

	test("Volleyball lets a flat jump slide along the floor", function() {
		var game = setup(createStrategy(0, 100));
		var player = game.homeTeam.players[0];
		var start = player.x;
		player.setDirection();
		for (var i = 0; i < 200; i++) { player.advance(); }
		assert(player.x > start + 100 && player.isGrounded());
		assertEqual(player.y, game.floor - player.radius);
	});

	test("Volleyball sends a touched ball the way the player jumped, once per contact", function() {
		var game = setup();
		var player = game.awayTeam.players[1];
		player.jump(Math.PI / 4, 1);
		place(game.ball, player.x, player.y - 30, 0, 5);
		game.playerCollision();
		var speed = game.maxHitSpeed * Math.SQRT1_2;
		assert(Math.abs(game.ball.vx + speed) < 1e-9 && Math.abs(game.ball.vy + speed) < 1e-9);
		assert(Math.abs(Math.hypot(game.ball.x - player.x, game.ball.y - player.y) - 42) < 1e-9);
		place(game.ball, player.x, player.y - 30, 0, 5);
		game.playerCollision();
		assertEqual(game.ball.vy, 5);
	});

	test("Volleyball rebounds the ball off the net and never balances it on top", function() {
		var game = setup();
		place(game.ball, game.netX - 24, game.floor - 100, 5, 0);
		game.netCollision();
		assert(game.ball.vx < 0 && game.ball.x <= game.netX - 26);
		place(game.ball, game.netX, game.netTop - 20, 0, 2);
		game.netCollision();
		assert(game.ball.vy < 0 && game.ball.vx !== 0);
	});

	test("Volleyball awards the point to the team opposite where the ball lands", function() {
		var game = setup();
		place(game.ball, game.netX - 200, game.floor - 23, 0, 3);
		assert(game.step() === game.awayTeam);
		place(game.ball, game.netX + 200, game.floor - 23, 0, 3);
		assert(game.step() === game.homeTeam);
		place(game.ball, game.netX + 200, 200);
		game.rallyTicks = game.maxRallyTicks;
		assert(game.step() === game.homeTeam, "An endless rally goes against the side holding the ball");
	});

	test("Volleyball swaps serve after five and settles a tie with one away serve", function() {
		var game = setup();
		var order = "";
		for (var i = 0; i < 11; i++)
		{
			order += game.servingTeam() === game.awayTeam? "a" : "h";
			game.scorePoint(i % 2? game.awayTeam : game.homeTeam);
		}
		assertEqual(order, "aaaaahhhhha");
		assertEqual([game.homeTeam.score, game.servesTaken], [1, 0]);
	});

	test("Volleyball takes the match after two round wins", function() {
		var game = setup();
		var finishes = CodeCollision.finishCount;
		var play = function(team, times) { for (var i = 0; i < times; i++) { game.scorePoint(team); } };
		play(game.homeTeam, 9);
		assertEqual(game.homeTeam.score, 0);
		play(game.homeTeam, 1);
		assertEqual([game.homeTeam.score, game.points[0], game.servesTaken], [1, 0, 0]);
		play(game.awayTeam, 5);
		play(game.homeTeam, 5);
		play(game.awayTeam, 1);
		assertEqual([game.awayTeam.score, CodeCollision.finishCount], [1, finishes]);
		play(game.awayTeam, 10);
		assertEqual([game.awayTeam.score, CodeCollision.finishCount], [2, finishes + 1]);
		assert(game.winner === game.awayTeam.strategy);
		game.reset();
		assertEqual([game.homeTeam.score, game.awayTeam.score, game.points[1], game.winner], [0, 0, 0, false]);
	});

	test("Volleyball's baseline leaves the other side's ball and gets behind its own", function() {
		var plan = new RandomVolleyball();
		var decide = function(ballX) {
			return plan.execute({ position: { x: 250, y: 20 }, field: { netX: 500 }, ball: { x: ballX } });
		};
		var original = Math.random;
		try
		{
			[0, 0.999].forEach(function(sample) {
				Math.random = function() { return sample; };
				assertEqual(decide(600).power, 0);
				var back = decide(100);
				var forward = decide(400);
				assert(back.angle > 90 && back.angle < 180 && back.power > 0);
				assert(forward.angle > 0 && forward.angle < 90 && forward.power > 0);
			});
		}
		finally { Math.random = original; }
	});

	test("Volleyball asks only players on the floor, while the ball keeps moving every tick", function() {
		var asked = [];
		var jumper = createStrategy(90, 50, function(state) { asked.push(state.id); });
		var game = setup(jumper, createStrategy(90, 0));
		var previous = game.ball.vy;
		for (var i = 1; i <= 20; i++)
		{
			game.tick(i * 10);
			assert(game.ball.vy !== previous, "The ball waited on tick " + i);
			previous = game.ball.vy;
		}
		assertEqual(asked, ["1", "2", "3"]);
		assert(game.homeTeam.players.every(function(player) { return !player.isGrounded(); }));
		for (i = 21; i <= 80; i++) { game.tick(i * 10); }
		assert(asked.length > 3, "Landed players should be asked again");
	});

	test("Volleyball lets airborne players land while the ball is dead", function() {
		var game = setup(createStrategy(90, 0), createStrategy(90, 0));
		var player = game.homeTeam.players[0];
		player.jump(Math.PI / 2, 1);
		place(game.ball, game.netX + 200, game.floor - 23, 0, 3);
		game.tick(0);
		assertEqual(game.phase, 'point');
		var height = player.y;
		for (var i = 1; i < 60; i++) { game.tick(i * 10); }
		assert(player.y !== height, "The player froze in mid-air");
	});

	function playMatch(game)
	{
		var finishes = CodeCollision.finishCount;
		var now = 0;
		var crossings = 0;
		var side = game.ball.x > game.netX;
		for (var i = 0; i < 400000 && CodeCollision.finishCount === finishes; i++)
		{
			game.tick(now += 10);
			if (game.phase === 'rally' && (game.ball.x > game.netX) !== side) { crossings++; }
			side = game.ball.x > game.netX;
		}
		assertEqual(CodeCollision.finishCount, finishes + 1, "The match should end");
		return crossings;
	}

	test("Volleyball's example strategy returns the ball over the net and beats a team that stands still", function() {
		justBumpItOver.label = "justBumpItOver"; // normally set by CodeCollision.Register
		[0, 1].forEach(function(side) {
			var still = createStrategy(90, 0);
			var game = side? setup(still, justBumpItOver) : setup(justBumpItOver, still);
			assert(playMatch(game) > 5, "The ball should cross the net");
			assert(game.winner === justBumpItOver, "Example wins from side " + side);
		});
	});
})();
