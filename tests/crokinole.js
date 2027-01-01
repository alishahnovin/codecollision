(function() {
	function setup(home, away)
	{
		var game = createGame(CrokinoleGame, home);
		if (away)
		{
			game.awayTeam.strategy = away;
			game.awayTeam.players.forEach(function(piece) { piece.strategy = away; });
		}
		attachTimer(game);
		return { game: game, x: game.field.centerX, y: game.field.centerY };
	}

	function fromCenter(game, piece)
	{
		return Math.hypot(piece.x - game.field.centerX, piece.y - game.field.centerY);
	}

	function place(piece, x, y, vx, vy)
	{
		piece.x = x;
		piece.y = y;
		piece.vx = vx || 0;
		piece.vy = vy || 0;
	}

	function collectStates(states, angle, power)
	{
		return createStrategy(angle, power, function(state) { states.push(state); });
	}

	test("Crokinole starts with two teams of five alternating around the edge of the gutter", function() {
		var t = setup();
		assertEqual([t.game.homeTeam.players.length, t.game.awayTeam.players.length, t.game.objects.length, t.game.pegs.length], [5, 5, 10, 8]);
		var around = t.game.players.slice().sort(function(a, b) {
			return Math.atan2(a.y - t.y, a.x - t.x) - Math.atan2(b.y - t.y, b.x - t.x);
		});
		for (var i = 0; i < around.length; i++)
		{
			assert(Math.abs(fromCenter(t.game, around[i]) - (t.game.field.radius - around[i].radius)) < 1e-6, "Pieces touch the gutter");
			assert(around[i].team !== around[(i + 1) % around.length].team, "Teams alternate");
		}
		t.game.checkGameConditions();
		assertEqual(t.game.players.length, 10);
	});

	test("Crokinole gives both teams the same view and aims angle 0 at the hole", function() {
		var home = [];
		var away = [];
		var t = setup(collectStates(home, 0, 50), collectStates(away, 0, 50));
		t.game.nextMove();
		var rounded = function(states) {
			return JSON.stringify(states, function(key, value) { return typeof value === "number" ? Math.round(value * 1000) / 1000 + 0 : value; });
		};
		assertEqual(rounded(away), rounded(home));
		assertEqual([home[0].teamMates.length, home[0].otherTeam.length, home[0].pegs.length, home[0].hole.angle], [4, 5, 8, 0]);
		t.game.players.forEach(function(piece) {
			var cross = piece.vx * (t.y - piece.y) - piece.vy * (t.x - piece.x);
			assert(Math.abs(cross) < 1e-6 && piece.vx * (t.x - piece.x) + piece.vy * (t.y - piece.y) > 0);
		});
	});

	test("Crokinole angle 90 shoots to the left of the hole for both teams", function() {
		var t = setup(createStrategy(90, 50), createStrategy(90, 50));
		t.game.nextMove();
		t.game.players.forEach(function(piece) {
			// Screen y grows downward, so a left turn has a negative cross product.
			var cross = (t.x - piece.x) * piece.vy - (t.y - piece.y) * piece.vx;
			assert(cross < 0);
		});
	});

	test("Crokinole sinks a slow piece for its owner but lets a fast one skip over", function() {
		var t = setup();
		var piece = t.game.awayTeam.players[0];
		place(piece, t.x, t.y, 5, 0);
		t.game.checkGameConditions();
		assertEqual([t.game.players.length, t.game.awayTeam.score], [10, 0]);
		place(piece, t.x, t.y, 2, 0);
		t.game.checkGameConditions();
		assertEqual([t.game.players.length, t.game.objects.length, t.game.awayTeam.players.length, t.game.awayTeam.score], [9, 9, 4, 1]);
	});

	test("Crokinole removes a piece that crosses into the gutter without scoring", function() {
		var t = setup();
		var piece = t.game.homeTeam.players[0];
		place(piece, t.x + t.game.field.radius, t.y);
		t.game.checkGameConditions();
		assertEqual(t.game.homeTeam.players.length, 5);
		piece.x += 1;
		t.game.checkGameConditions();
		assertEqual([t.game.homeTeam.players.length, t.game.homeTeam.score, t.game.awayTeam.score], [4, 0, 0]);
	});

	test("Crokinole pegs rebound pieces and never move", function() {
		var t = setup();
		var peg = t.game.pegs[0];
		var before = [peg.x, peg.y];
		var piece = t.game.homeTeam.players[0];
		place(piece, peg.x - 27, peg.y, 6, 0);
		t.game.pegCollision(piece);
		assertEqual([piece.vx, piece.vy, piece.x, peg.x, peg.y], [-6, 0, peg.x - 28, before[0], before[1]]);
	});

	test("Crokinole ends once the trailing team cannot catch up, or on time", function() {
		var t = setup();
		var finishes = CodeCollision.finishCount;
		t.game.homeTeam.score = 1;
		t.game.awayTeam.players.slice(1).forEach(function(piece) { t.game.remove(piece); });
		t.game.checkGameConditions();
		assertEqual(CodeCollision.finishCount, finishes, "One away piece can still tie");
		t.game.remove(t.game.awayTeam.players[0]);
		t.game.checkGameConditions();
		assertEqual(CodeCollision.finishCount, finishes + 1);
		assert(t.game.winner === t.game.homeTeam.strategy);

		var timed = setup();
		attachTimer(timed.game, true);
		timed.game.checkGameConditions();
		assertEqual([CodeCollision.finishCount, timed.game.winner], [finishes + 2, false]);
	});

	test("Crokinole reset returns removed pieces and clears scores", function() {
		var t = setup();
		place(t.game.homeTeam.players[0], t.x, t.y);
		place(t.game.awayTeam.players[0], 0, 0);
		t.game.checkGameConditions();
		t.game.reset();
		assertEqual([t.game.players.length, t.game.objects.length, t.game.homeTeam.players.length, t.game.awayTeam.players.length], [10, 10, 5, 5]);
		assertEqual([t.game.homeTeam.score, t.game.awayTeam.score], [0, 0]);
	});

	function playTurn(game)
	{
		game.nextMove();
		for (var i = 0; i < 300; i++)
		{
			game.checkCollisions();
			game.objects.forEach(function(piece) { piece.advance(); });
			game.objects.forEach(function(piece) {
				assert(fromCenter(game, piece) >= game.holeRadius || game.allowSink, "Reached the hole");
			});
		}
	}

	test("Crokinole full-power opening shots get only half way to the hole", function() {
		var t = setup(createStrategy(0, 100), createStrategy(0, 100));
		playTurn(t.game);
		var lone = setup(createStrategy(0, 100));
		var shooter = lone.game.homeTeam.players[0];
		lone.game.players.slice().forEach(function(piece) { if (piece !== shooter) { lone.game.remove(piece); } });
		playTurn(lone.game);
		var half = (lone.game.field.radius - shooter.radius) / 2;
		assert(Math.abs(fromCenter(lone.game, shooter) - half) < 5, "Covers half the distance");
	});

	test("Crokinole example strategy sinks an open shot on its second turn on both sides", function() {
		justGoForTheHole.label = "justGoForTheHole"; // normally set by CodeCollision.Register
		// The match runner rejects power above 100.
		assertEqual(new justGoForTheHole().execute({ hole: { angle: 0, distance: 330 } }).power, 100);
		[0, 1].forEach(function(side) {
			var t = setup(justGoForTheHole, justGoForTheHole);
			var team = side ? t.game.awayTeam : t.game.homeTeam;
			// Piece 1 starts with a clear lane between two pegs.
			var shooter = team.players[0];
			t.game.players.slice().forEach(function(piece) { if (piece !== shooter) { t.game.remove(piece); } });
			playTurn(t.game);
			assertEqual(team.score, 0);
			t.game.allowSink = true;
			playTurn(t.game);
			t.game.checkGameConditions();
			assertEqual(team.score, 1);
		});
	});
})();
