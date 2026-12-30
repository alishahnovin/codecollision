(function() {
	function setup(strategy)
	{
		var game = createGame(KingOfTheHillGame, strategy);
		var player = function(team, id) { return team.players.filter(function(p) { return p.id === id; })[0]; };
		attachTimer(game);
		return {
			game: game, crown: game.crown,
			home: player(game.homeTeam, "0"), homeMate: player(game.homeTeam, "-1"),
			away: player(game.awayTeam, "0"),
			x: game.field.x + 200, y: game.field.y + 60
		};
	}

	function place(player, x, y)
	{
		player.x = x;
		player.y = y;
		player.vx = player.vy = 0;
	}

	test("King-of-the-Hill starts with an unclaimed crown in the center and stopped clocks", function() {
		var t = setup();
		assertEqual([t.crown.x, t.crown.y, t.crown.holder], [t.game.width / 2, t.game.height / 2, null]);
		assertEqual([t.game.homeTeam.players.length, t.game.awayTeam.players.length], [3, 3]);
		assert(t.game.objects.indexOf(t.crown) === -1, "The crown must not be a physical object");
		t.game.checkGameConditions();
		assertEqual([t.game.homeTeam.score, t.game.awayTeam.score, t.crown.holder], [0, 0, null]);
	});

	test("King-of-the-Hill first player to touch the crown is king and only that clock runs", function() {
		var t = setup();
		place(t.home, t.crown.x - 30, t.crown.y);
		t.game.checkGameConditions();
		assert(t.crown.holder === t.home);
		assertEqual([t.crown.x, t.crown.y], [t.home.x, t.home.y]);
		place(t.away, t.crown.x, t.crown.y);
		t.game.checkGameConditions();
		assert(t.crown.holder === t.home, "Standing on the old crown spot must not steal it");
		place(t.away, t.x + 400, t.y);
		t.game.paused = true;
		for (var i = 0; i < 100; i++) { t.game.tick(); }
		assertEqual([t.game.homeTeam.score, t.game.awayTeam.score], [1, 0]);
	});

	test("King-of-the-Hill clock keeps counting and redrawing between rounds, then stops with the match", function() {
		var t = setup();
		t.game.crownPlayer(t.home);
		t.game.redraw();
		var texts = [];
		var originalText = t.game.context.fillText;
		t.game.context.fillText = function(text) { texts.push(text); return originalText.apply(this, arguments); };
		try
		{
			t.game.paused = true;
			for (var i = 0; i < 50; i++) { t.game.tick(); }
		}
		finally { t.game.context.fillText = originalText; }
		assert(texts.indexOf("00:00.5") !== -1);
		attachTimer(t.game, true);
		t.game.tick();
		t.game.isReady = false;
		attachTimer(t.game);
		t.game.tick();
		assertEqual(t.game.homeTeam.score, 0.5);
	});

	test("King-of-the-Hill simultaneous touches are decided fairly", function() {
		var original = Math.random;
		try
		{
			[[0, "#F25F5C"], [0.99, "#247BA0"]].forEach(function(pick) {
				var t = setup();
				Math.random = function() { return pick[0]; };
				place(t.home, t.crown.x - 30, t.crown.y);
				place(t.away, t.crown.x + 30, t.crown.y);
				t.game.checkGameConditions();
				assertEqual(t.crown.holder.color, pick[1]);
			});
		}
		finally { Math.random = original; }
	});

	test("King-of-the-Hill any new bump takes the crown, once per contact", function() {
		var t = setup();
		[t.away, t.homeMate].forEach(function(challenger) {
			t.game.reset();
			t.game.crownPlayer(t.home);
			var bump = function() {
				place(t.home, t.x, t.y);
				place(challenger, t.x + 30, t.y);
				t.game.checkCollisions();
			};
			bump();
			assert(t.crown.holder === challenger);
			bump();
			assert(t.crown.holder === challenger, "Continuing contact must not hand the crown back");
			place(challenger, t.x + 200, t.y);
			t.game.checkCollisions();
			bump();
			assert(t.crown.holder === t.home);
		});
	});

	test("King-of-the-Hill clocks pause and resume as the crown changes teams", function() {
		var t = setup();
		var hold = function(player, ticks) {
			t.game.crownPlayer(player);
			t.game.paused = true;
			for (var i = 0; i < ticks; i++) { t.game.tick(); }
		};
		hold(t.home, 200);
		hold(t.away, 100);
		hold(t.homeMate, 50);
		assertEqual([t.game.homeTeam.score, t.game.awayTeam.score], [2.5, 1]);
		assertEqual([t.game.formatTime(2.5), t.game.formatTime(75.04)], ["00:02.5", "01:15.0"]);
		t.game.reset();
		assertEqual([t.game.homeTeam.score, t.game.awayTeam.score, t.crown.holder, t.crown.x],
			[0, 0, null, t.game.width / 2]);
	});

	test("King-of-the-Hill longest total wins when time expires, equal totals draw", function() {
		[[500, 300, "home"], [300, 500, "away"], [400, 400, false]].forEach(function(scenario) {
			var t = setup();
			attachTimer(t.game, true);
			CodeCollision.finishCount = 0;
			t.game.homeTeam.heldTicks = scenario[0];
			t.game.awayTeam.heldTicks = scenario[1];
			t.game.checkGameConditions();
			assertEqual(CodeCollision.finishCount, 1);
			var expected = scenario[2] === "home" ? t.game.homeTeam.strategy :
				scenario[2] === "away" ? t.game.awayTeam.strategy : false;
			assert(t.game.winner === expected);
		});
	});

	test("King-of-the-Hill strategies observe the crown, the king and both clocks", function() {
		var states = {};
		var t = setup(createStrategy(0, 0, function(state) { states[state.id] = state; }));
		t.game.homeTeam.score = 4;
		t.game.awayTeam.score = 7;
		t.game.crownPlayer(t.home);
		t.home.setDirection();
		var king = states["0"];
		assertEqual([king.isKing, king.crown.held, king.crown.distance], [true, true, 0]);
		assertEqual([king.ownTime, king.otherTime], [4, 7]);
		assertEqual([king.teamMates.length, king.otherTeam.length], [2, 3]);
		t.away.setDirection();
		var opponent = states["0"];
		assertEqual([opponent.isKing, opponent.ownTime, opponent.otherTime], [false, 7, 4]);
		assertEqual(opponent.otherTeam.filter(function(p) { return p.isKing; }).length, 1);
	});

	test("King-of-the-Hill draws the king as an outline wearing the crown", function() {
		var t = setup();
		t.game.crownPlayer(t.home);
		var context = t.game.context;
		var originals = [context.arc, context.fill, context.stroke];
		var last = null;
		var filled = [];
		var stroked = [];
		context.arc = function(x, y) { last = x + "," + y; return originals[0].apply(this, arguments); };
		context.fill = function() { filled.push(last); last = null; return originals[1].apply(this, arguments); };
		context.stroke = function() { stroked.push(last); last = null; return originals[2].apply(this, arguments); };
		try { t.game.redraw(); }
		finally { context.arc = originals[0]; context.fill = originals[1]; context.stroke = originals[2]; }
		var center = function(p) { return p.x * t.game.scale + "," + p.y * t.game.scale; };
		assert(stroked.indexOf(center(t.home)) !== -1);
		assertEqual(filled.indexOf(center(t.home)), -1);
		assert(filled.indexOf(center(t.away)) !== -1);
	});

	test("King-of-the-Hill editor template compiles into a working strategy", function() {
		var body = new KingOfTheHillStrategy().execute.toString();
		var Template = new Function("return class extends KingOfTheHillStrategy {\n" + body + "\n}")();
		Template.label = "Template";
		var vector = createGame(KingOfTheHillGame, Template).homeTeam.players[0].setDirection();
		assertEqual([vector.vx, vector.vy], [1, -0]);
	});
})();
