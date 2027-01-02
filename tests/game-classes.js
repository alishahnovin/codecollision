function createStrategy(angle, power, observe)
{
	var StrategyType = class extends Strategy
	{
		execute(state)
		{
			if (observe) { observe(state); }
			return { angle: angle, power: power };
		}
	};
	StrategyType.label = "Test strategy";
	return StrategyType;
}

function createGame(GameType, strategyType)
{
	strategyType = strategyType || createStrategy(0, 100);
	var metadata = Object.values(CodeCollision.GameTypes).filter(function(info) {
		return info.gameType === GameType;
	})[0];
	assert(metadata, "Missing game registration for " + GameType.name);
	return new GameType({
		homeStrategy: strategyType,
		awayStrategy: strategyType,
		playerType: metadata.playerType,
		teamType: metadata.teamType,
		isEditMode: true
	});
}

function attachTimer(game, hasTimedOut)
{
	var stopped = false;
	game.timer = {
		hasTimedOut: hasTimedOut || false,
		stop: function() { stopped = true; }
	};
	return function() { return stopped; };
}

test("All registered game types construct and render in a local browser", function() {
	var games = [
		{ type: SoccerGame, objectCount: 7 },
		{ type: SoccerRealTimeGame, objectCount: 7 },
		{ type: SoccerChessGame, objectCount: 7 },
		{ type: SoccerSMLGame, objectCount: 7 },
		{ type: CaptureTheFlagGame, objectCount: 6 },
		{ type: FloorIsLavaGame, objectCount: 6 },
		{ type: SumoGame, objectCount: 6 },
		{ type: SumoRealTimeGame, objectCount: 6 },
		{ type: RollerDerbyGame, objectCount: 6 },
		{ type: RollerDerbyRealTimeGame, objectCount: 6 },
		{ type: KingOfTheHillGame, objectCount: 6 },
		{ type: CrokinoleGame, objectCount: 10, playerCount: 10 },
		{ type: LaserTagGame, objectCount: 6 },
		{ type: LaserTagRealTimeGame, objectCount: 6 },
		{ type: VolleyballGame, objectCount: 7 }
	];
	for (var i = 0; i < games.length; i++)
	{
		var game = createGame(games[i].type, games[i].strategy);
		assert(game.isReady);
		assertEqual([game.players.length, game.objects.length], [games[i].playerCount || 6, games[i].objectCount], games[i].type.name);
		assert(game.canvas.getContext("2d"));
		game.redraw();
	}
	assertEqual(Object.values(CodeCollision.GameTypes).filter(function(info) { return info.hasLaunched; }).length, 15);
});

test("Browser canvas rendering draws game objects for each game type", function() {
	var types = [SoccerGame, SoccerChessGame, SoccerSMLGame, CaptureTheFlagGame, FloorIsLavaGame, SumoGame, RollerDerbyGame, KingOfTheHillGame, CrokinoleGame];
	for (var i = 0; i < types.length; i++)
	{
		var game = createGame(types[i]);
		var arcs = 0;
		var originalArc = game.context.arc;
		game.context.arc = function() {
			arcs++;
			return originalArc.apply(this, arguments);
		};
		game.redraw();
		assert(arcs >= game.objects.length, types[i].name + " should render its objects");
		game.context.arc = originalArc;
	}
});

test("Browser simulation moves a soccer player and redraws the field", function() {
	var game = createGame(SoccerGame);
	game.timer = { hasTimedOut: false };
	game.nextMove();
	var player = game.homeTeam.players.filter(function(candidate) { return candidate.id === "-1"; })[0];
	var startingX = player.x;
	game.paused = false;
	game.tick();
	assert(player.x !== startingX);
});

test("Soccer player supplies a complete strategy state and clamps power", function() {
	var observed;
	var strategyType = createStrategy(0, 1000, function(state) { observed = state; });
	var game = createGame(SoccerGame, strategyType);
	game.homeTeam.score = 2;
	game.awayTeam.score = 1;
	var player = game.homeTeam.players.filter(function(candidate) { return candidate.id === "-1"; })[0];
	var direction = player.setDirection();
	assertEqual([observed.id, observed.position.x, observed.field.width, observed.field.height], [player.id, 200, 1200, 700]);
	assertEqual([observed.teamMates.length, observed.otherTeam.length, observed.ownScore, observed.otherScore], [2, 3, 2, 1]);
	assert(observed.ball.distance > 0);
	assert(Number.isFinite(observed.ownGoal.topPost.x));
	assertEqual([direction.vx, direction.vy], [10, 0]);
});

test("Soccer player without a strategy remains stationary", function() {
	var game = createGame(SoccerGame);
	var player = game.homeTeam.players[0];
	player.strategy = undefined;
	player.vx = 3;
	var direction = player.setDirection();
	assertEqual([direction.vx, direction.vy, player.vx], [0, 0, 3]);
});

test("Soccer player mirrors coordinates and reverses its chosen direction", function() {
	var observed;
	var strategyType = createStrategy(0, 100, function(state) { observed = state; });
	var game = createGame(SoccerGame, strategyType);
	var player = game.awayTeam.players.filter(function(candidate) { return candidate.id === "-1"; })[0];
	var direction = player.setDirection();
	assertEqual(observed.position.x, 200);
	assertClose(direction.vx, -10, 1e-10);
	assertClose(direction.vy, 0, 1e-10);
});

test("Soccer goal awards a point and resets the ball before match point", function() {
	var game = createGame(SoccerGame);
	game.timer = { hasTimedOut: false };
	game.ball.x = game.homeTeam.net.topPost.x - 20;
	game.ball.y = game.homeTeam.net.topPost.y + 50;
	game.checkGameConditions();
	assertEqual(game.awayTeam.score, 1);
	assertEqual([game.ball.x, game.ball.y], [game.width / 2, game.height / 2]);
});

test("Soccer goal at match point stops and declares the scoring team", function() {
	var game = createGame(SoccerGame);
	game.awayTeam.score = game.maxScore - 1;
	var stopped = attachTimer(game);
	game.ball.x = game.homeTeam.net.topPost.x - 20;
	game.ball.y = game.homeTeam.net.topPost.y + 50;
	CodeCollision.finishCount = 0;
	game.checkGameConditions();
	assertEqual(game.awayTeam.score, game.maxScore);
	assert(game.winner === game.awayTeam.strategy);
	assert(stopped());
	assertEqual(CodeCollision.finishCount, 1);
});

test("Soccer timeout declares a draw or the team with the higher score", function() {
	var game = createGame(SoccerGame);
	attachTimer(game, true);
	CodeCollision.finishCount = 0;
	game.checkGameConditions();
	assertEqual(game.winner, false);
	game.homeTeam.score = 1;
	game.checkGameConditions();
	assert(game.winner === game.homeTeam.strategy);
	assertEqual(CodeCollision.finishCount, 2);
});

test("Soccer Chess permits only the team whose turn is active to choose a move", function() {
	var game = createGame(SoccerChessGame);
	var player = game.homeTeam.players[0];
	var calls = 0;
	player.strategy = createStrategy(0, 100, function() { calls++; });
	game.currentTeamTurn = game.awayTeam;
	assertEqual(player.setDirection().vx, 0);
	assertEqual(calls, 0);
	game.currentTeamTurn = game.homeTeam;
	assertEqual(player.setDirection().vx, 10);
	assertEqual(calls, 1);
});

test("Soccer Chess alternates turns starting with the home team", function() {
	var game = createGame(SoccerChessGame);
	game.nextMove();
	assert(game.currentTeamTurn === game.homeTeam);
	game.nextMove();
	assert(game.currentTeamTurn === game.awayTeam);
	game.nextMove();
	assert(game.currentTeamTurn === game.homeTeam);
});

test("Soccer SML applies the strategy-selected player size", function() {
	var strategyType = class extends SoccerStrategy
	{
		execute()
		{
			this.initSize(SMALL);
			return { angle: 0, power: 100 };
		}
	};
	strategyType.label = "Sizing strategy";
	var game = createGame(SoccerSMLGame, strategyType);
	assertEqual(game.players.map(function(player) { return player.radius; }), [SMALL, SMALL, SMALL, SMALL, SMALL, SMALL]);
	assert(game.players.every(function(player) { return player.strategyImplementation.size === SMALL; }));
});

test("Soccer SML strategy sizes are chosen from the supported set", function() {
	var values = [0.4, 0, 0.9, 0, 0.1];
	var index = 0;
	var originalRandom = Math.random;
	Math.random = function() { return values[index++]; };
	try
	{
		var strategies = [new SoccerSMLStrategy(), new SoccerSMLStrategy(), new SoccerSMLStrategy()];
		strategies.forEach(function(strategy) { strategy.execute({}); });
		assertEqual(strategies.map(function(strategy) { return strategy.size; }), [LARGE, SMALL, MEDIUM]);
	}
	finally
	{
		Math.random = originalRandom;
	}
});

test("Capture-the-Flag players expose their flag strategy result as movement", function() {
	var observed;
	var strategyType = createStrategy(0, 100, function(state) { observed = state; });
	var game = createGame(CaptureTheFlagGame, strategyType);
	var player = game.homeTeam.players.filter(function(candidate) { return candidate.id === "-1"; })[0];
	var direction = player.setDirection();
	assert(Number.isFinite(observed.position.x));
	assertEqual([observed.field.width, observed.field.height], [game.field.width, game.field.height]);
	assert(Number.isFinite(observed.ownFlag.distance));
	assertEqual([direction.vx, direction.vy], [10, 0]);
	assertEqual([player.radius, player.id], [20, "-1"]);
});

test("Capture-the-Flag scoring at match point stops and declares the winner", function() {
	var game = createGame(CaptureTheFlagGame);
	game.awayTeam.score = game.maxScore - 1;
	game.homeTeam.flag.holder = game.awayTeam.players[0];
	game.awayTeam.players[0].x = game.field.x + game.field.width - 20;
	var stopped = attachTimer(game);
	CodeCollision.finishCount = 0;
	game.checkGameConditions();
	assertEqual(game.awayTeam.score, game.maxScore);
	assert(game.winner === game.awayTeam.strategy);
	assert(stopped());
	assertEqual(CodeCollision.finishCount, 1);
});

test("Capture-the-Flag timeout awards the current score leader", function() {
	var game = createGame(CaptureTheFlagGame);
	game.homeTeam.score = 2;
	game.awayTeam.score = 1;
	attachTimer(game, true);
	CodeCollision.finishCount = 0;
	game.checkGameConditions();
	assert(game.winner === game.homeTeam.strategy);
	assertEqual(CodeCollision.finishCount, 1);
});

test("Floor-is-Lava forwards each hole and its radius to the strategy", function() {
	var observed;
	var strategyType = createStrategy(0, 100, function(state) { observed = state; });
	var game = createGame(FloorIsLavaGame, strategyType);
	game.holes.push({ x: 10, y: -5, radius: 30 });
	game.homeTeam.players[0].setDirection();
	assertEqual(observed.holes.length, 1);
	assertEqual(observed.holes[0].radius, 30);
	assertEqual(observed.field.radius, game.field.radius);
	assert(Number.isFinite(observed.position.x));
});

test("Floor-is-Lava generates holes inside the arena at a bounded radius", function() {
	var game = createGame(FloorIsLavaGame);
	var values = [0.5, 0.25, 0.4, 0.6];
	var index = 0;
	var originalRandom = Math.random;
	Math.random = function() { return values[index++]; };
	try
	{
		game.nextMove();
		assertEqual(game.holes.length, 1);
		assertEqual(game.holes[0].radius, 37);
		assert(Math.abs(game.holes[0].x) <= game.field.radius);
		assert(Math.abs(game.holes[0].y) <= game.field.radius);
	}
	finally
	{
		Math.random = originalRandom;
	}
});

test("Floor-is-Lava detects overlap but not exact tangency", function() {
	var game = createGame(FloorIsLavaGame);
	assert(game.lavaCollision(0, 0, 10, 19, 0, 10));
	assert(!game.lavaCollision(0, 0, 10, 20, 0, 10));
});

test("Floor-is-Lava removes players inside a hole from each game collection", function() {
	var game = createGame(FloorIsLavaGame);
	var player = game.homeTeam.players[0];
	var centerX = player.x * game.scale;
	var centerY = player.y * game.scale;
	game.holes.push({
		x: (centerX - game.canvas.width / 2) / game.scale,
		y: (centerY - game.canvas.height / 2) / game.scale,
		radius: 30
	});
	game.checkGameConditions();
	assert(game.players.indexOf(player) === -1);
	assert(game.homeTeam.players.indexOf(player) === -1);
	assert(game.objects.indexOf(player) === -1);
});

test("Floor-is-Lava awards the match when one team's players are all eliminated", function() {
	var game = createGame(FloorIsLavaGame);
	var stopped = attachTimer(game);
	game.homeTeam.players.forEach(function(player) { player.x = game.width + 100; });
	CodeCollision.finishCount = 0;
	game.checkGameConditions();
	assertEqual(game.homeTeam.players.length, 0);
	assert(game.winner === game.awayTeam.strategy);
	assert(stopped());
	assertEqual(CodeCollision.finishCount, 1);
});

test("Sumo strategy receives circular-field dimensions and player movement is capped", function() {
	var observed;
	var strategyType = createStrategy(180, 1000, function(state) { observed = state; });
	var game = createGame(SumoGame, strategyType);
	var player = game.homeTeam.players[0];
	var direction = player.setDirection();
	assertEqual(observed.field.radius, game.field.radius);
	assertEqual([observed.teamMates.length, observed.otherTeam.length], [2, 3]);
	assert(Number.isFinite(observed.position.x));
	assertClose(direction.vx, -10, 1e-10);
	assertClose(direction.vy, 0, 1e-10);
});

test("Sumo player leaving the ring is removed and awards the match", function() {
	var game = createGame(SumoGame);
	var stopped = attachTimer(game);
	game.homeTeam.players.forEach(function(player) { player.x = game.width + 100; });
	CodeCollision.finishCount = 0;
	game.checkGameConditions();
	assertEqual(game.homeTeam.players.length, 0);
	assert(game.winner === game.awayTeam.strategy);
	assert(stopped());
	assertEqual(CodeCollision.finishCount, 1);
});

test("Base game subclasses report the expected player and field types", function() {
	var soccer = createGame(SoccerGame);
	var capture = createGame(CaptureTheFlagGame);
	var lava = createGame(FloorIsLavaGame);
	var sumo = createGame(SumoGame);
	assert(soccer.homeTeam.players[0] instanceof SoccerPlayer);
	assert(capture.homeTeam.players[0] instanceof CaptureTheFlagPlayer);
	assert(lava.homeTeam.players[0] instanceof FloorIsLavaPlayer);
	assert(sumo.homeTeam.players[0] instanceof SumoPlayer);
	assert(capture.field instanceof RectangularField);
	assert(lava.field instanceof CircularField);
	assert(sumo.field instanceof CircularField);
	assert(soccer.ball instanceof SoccerBall);
});
