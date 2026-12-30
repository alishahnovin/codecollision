(function() {
	function setup(strategy)
	{
		var game = createGame(CaptureTheFlagGame, strategy);
		var player = function(team, id) { return team.players.filter(function(p) { return p.id === id; })[0]; };
		return {
			game: game,
			home: player(game.homeTeam, "0"), homeMate: player(game.homeTeam, "-1"),
			away: player(game.awayTeam, "0"), awayMate: player(game.awayTeam, "-1"),
			left: game.field.x, mid: game.field.x + game.field.width / 2, y: game.field.y + 60
		};
	}

	function place(player, x, y)
	{
		player.x = x;
		player.y = y;
		player.vx = player.vy = 0;
	}

	test("Capture-the-Flag flag posts stand 15 pixels in from each end, halfway up", function() {
		var t = setup();
		var home = t.game.homeTeam.flag;
		var away = t.game.awayTeam.flag;
		assertEqual([home.x - t.left, t.left + t.game.field.width - away.x], [15, 15]);
		assertEqual([home.y, away.y], [t.game.height / 2, t.game.height / 2]);
		assert(t.game.objects.indexOf(home) === -1, "Flags must not be physical objects");
	});

	test("Capture-the-Flag draws the post on center with the pennant to one side", function() {
		var t = setup();
		[[t.game.homeTeam.flag, 1], [t.game.awayTeam.flag, -1]].forEach(function(side) {
			var xs = [];
			var context = { beginPath: function() {}, closePath: function() {}, stroke: function() {}, fill: function() {},
				moveTo: function(x) { xs.push(x - 100); }, lineTo: function(x) { xs.push(x - 100); } };
			side[0].draw(context, 100, 100, 40, 1);
			assertEqual(xs, [0, 0, 0, side[1] * 24, 0]);
		});
	});

	test("Capture-the-Flag touching the enemy flag picks it up, but not your own", function() {
		var t = setup();
		var flag = t.game.awayTeam.flag;
		place(t.away, flag.x, flag.y);
		t.game.checkGameConditions();
		assertEqual(flag.holder, null);
		place(t.away, t.mid + 100, t.y);
		place(t.home, flag.x, flag.y);
		t.game.checkGameConditions();
		assert(flag.holder === t.home);
		place(t.homeMate, flag.x, flag.y);
		t.game.checkGameConditions();
		assert(flag.holder === t.home, "Only one player can hold a flag");
	});

	test("Capture-the-Flag carrier scores only in its own end zone and the field resets", function() {
		var t = setup();
		var right = t.left + t.game.field.width;
		assertEqual(t.game.endZoneWidth, t.home.radius * 2);
		[[t.home, t.game.homeTeam, t.game.awayTeam, t.left, 1], [t.away, t.game.awayTeam, t.game.homeTeam, right, -1]].forEach(function(side) {
			var carrier = side[0];
			var own = side[1];
			var other = side[2];
			other.flag.holder = carrier;
			place(carrier, side[3] + side[4] * 41, t.y);
			t.game.checkGameConditions();
			assertEqual(own.score, 0);
			place(carrier, side[3] + side[4] * 39, t.y);
			t.game.checkGameConditions();
			assertEqual([own.score, other.flag.holder, other.flag.x], [1, null, other.flag.initialX]);
			assertEqual([carrier.x, carrier.y], [carrier.initialX, carrier.initialY]);
			own.score = 0;
		});
	});

	test("Capture-the-Flag third capture stops the match and declares the winner", function() {
		var t = setup();
		var stopped = attachTimer(t.game);
		CodeCollision.finishCount = 0;
		t.game.homeTeam.score = 2;
		t.game.awayTeam.flag.holder = t.home;
		place(t.home, t.left + 20, t.y);
		t.game.checkGameConditions();
		assertEqual([t.game.homeTeam.score, CodeCollision.finishCount], [3, 1]);
		assert(t.game.winner === t.game.homeTeam.strategy);
		assert(stopped());
	});

	test("Capture-the-Flag teammate bump transfers the flag once per contact", function() {
		var t = setup();
		var flag = t.game.awayTeam.flag;
		flag.holder = t.home;
		place(t.home, t.mid - 100, t.y);
		place(t.homeMate, t.mid - 100 + 30, t.y);
		t.home.vx = 2;
		t.game.checkCollisions();
		assert(flag.holder === t.homeMate);
		place(t.home, t.mid - 100, t.y);
		place(t.homeMate, t.mid - 100 + 30, t.y);
		t.game.checkCollisions();
		assert(flag.holder === t.homeMate, "Continuing contact must not hand the flag back");
		place(t.homeMate, t.mid - 200, t.y);
		t.game.checkCollisions();
		place(t.homeMate, t.mid - 100 + 30, t.y);
		t.game.checkCollisions();
		assert(flag.holder === t.home);
	});

	test("Capture-the-Flag tags only the trespasser, on either half, and returns a carried flag", function() {
		var t = setup();
		[[t.home, t.away, t.game.awayTeam, 1], [t.away, t.home, t.game.homeTeam, -1]].forEach(function(side) {
			t.game.reset();
			var attacker = side[0];
			side[2].flag.holder = attacker;
			place(attacker, t.mid + side[3] * 100, t.y);
			place(side[1], t.mid + side[3] * 130, t.y);
			t.game.checkCollisions();
			assertEqual([attacker.roundsOut, side[1].roundsOut], [3, 0]);
			assertEqual([side[2].flag.holder, side[2].flag.x], [null, side[2].flag.initialX]);
			assert(t.game.objects.indexOf(attacker) === -1);
			// Waiting players sit outside the field at the opponent's end.
			assert(side[3] > 0 ? attacker.x > t.left + t.game.field.width : attacker.x < t.left);
		});
	});

	test("Capture-the-Flag captured player misses three rounds and returns to its half center", function() {
		var calls = [];
		var t = setup(createStrategy(0, 0, function(state) { calls.push(state.id); }));
		t.game.capture(t.home);
		[3, 2, 1].forEach(function(remaining) {
			calls.length = 0;
			t.game.nextMove();
			assertEqual([t.home.roundsOut, calls.length], [remaining, 5]);
		});
		calls.length = 0;
		t.game.nextMove();
		assertEqual([t.home.roundsOut, calls.length], [0, 6]);
		assertEqual([t.home.x, t.home.y], [t.left + t.game.field.width / 4, t.game.height / 2]);
		assert(t.game.objects.indexOf(t.home) !== -1);
	});

	test("Capture-the-Flag restored player shifts to avoid overlapping others", function() {
		var t = setup();
		var centerX = t.left + t.game.field.width * 3 / 4;
		place(t.awayMate, centerX, t.game.height / 2);
		t.game.capture(t.away);
		t.game.restore(t.away);
		t.game.objects.forEach(function(other) {
			if (other !== t.away) { assert(Math.hypot(other.x - t.away.x, other.y - t.away.y) >= 40); }
		});
		assert(t.away.x > t.mid);
	});

	test("Capture-the-Flag strategies observe flag possession and captured players", function() {
		var states = {};
		var t = setup(createStrategy(0, 0, function(state) { states[state.id] = state; }));
		t.game.awayTeam.flag.holder = t.home;
		place(t.home, t.mid + 50, t.y);
		t.game.capture(t.awayMate);
		t.home.setDirection();
		var state = states["0"];
		assertEqual([state.hasFlag, state.otherFlag.carried, state.ownFlag.carried], [true, true, false]);
		assertEqual([state.otherFlag.distance, state.otherFlag.x], [0, state.position.x]);
		assertEqual(state.otherTeam.filter(function(p) { return p.roundsOut === 3; }).length, 1);
		t.homeMate.setDirection();
		assertEqual(states["-1"].teamMates.filter(function(p) { return p.hasFlag; }).length, 1);
	});

	test("Capture-the-Flag draws the carrier as an outline and countdown outside the field", function() {
		var t = setup();
		t.game.awayTeam.flag.holder = t.home;
		t.game.capture(t.away);
		var fills = [];
		var texts = [];
		var context = t.game.context;
		var lastRadius;
		var originalArc = context.arc;
		var originalFill = context.fill;
		var originalText = context.fillText;
		context.arc = function(x, y, radius) { lastRadius = [x, y, radius]; return originalArc.apply(this, arguments); };
		context.fill = function() { if (lastRadius) { fills.push(lastRadius.join()); } lastRadius = null; return originalFill.apply(this, arguments); };
		context.fillText = function(text) { texts.push(text); return originalText.apply(this, arguments); };
		try { t.game.redraw(); }
		finally { context.arc = originalArc; context.fill = originalFill; context.fillText = originalText; }
		var disc = function(p) { return [p.x * t.game.scale, p.y * t.game.scale, p.radius * t.game.scale].join(); };
		assertEqual(fills.indexOf(disc(t.home)), -1);
		assert(fills.indexOf(disc(t.homeMate)) !== -1);
		assert(texts.indexOf("3") !== -1);
	});
})();
