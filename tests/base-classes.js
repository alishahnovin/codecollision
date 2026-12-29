var testResults = [];
var pendingTests = [];

function assert(condition, message)
{
	if (!condition) { throw new Error(message || "Expected condition to be true"); }
}

function assertEqual(actual, expected, message)
{
	function equal(first, second)
	{
		if (first === second) { return true; }
		if (!first || !second || typeof first !== "object" || typeof second !== "object") { return false; }
		if (Array.isArray(first) !== Array.isArray(second)) { return false; }
		var keys = Object.keys(first);
		return keys.length === Object.keys(second).length && keys.every(function(key) {
			return Object.prototype.hasOwnProperty.call(second, key) && equal(first[key], second[key]);
		});
	}
	if (!equal(actual, expected))
	{
		throw new Error((message ? message + ": " : "") +
			"expected " + JSON.stringify(expected) + ", got " + JSON.stringify(actual));
	}
}

function assertClose(actual, expected, tolerance, message)
{
	if (!Number.isFinite(actual) || !Number.isFinite(expected) || !Number.isFinite(tolerance) ||
		tolerance < 0 || Math.abs(actual - expected) > tolerance)
	{
		throw new Error((message ? message + ": " : "") +
			"expected " + expected + " ± " + tolerance + ", got " + actual);
	}
}

function test(name, run)
{
	var result = { name: name, passed: false };
	testResults.push(result);
	try
	{
		var completion = run();
		if (completion && typeof completion.then === "function")
		{
			pendingTests.push(completion.then(function() {
				result.passed = true;
			}, function(error) {
				result.error = error;
			}));
		}
		else { result.passed = true; }
	}
	catch (error)
	{
		result.error = error;
	}
}

function assertThrows(run, expectedMessage)
{
	var thrown;
	try { run(); } catch (error) { thrown = error; }
	assert(thrown instanceof Error, "Expected an Error to be thrown");
	if (expectedMessage) { assert(thrown.message.indexOf(expectedMessage) !== -1, thrown.message); }
}

function assertStrategyResult(result)
{
	assert(result && Number.isFinite(result.angle), "Strategy angle must be finite");
	assert(Number.isFinite(result.power) && result.power >= 0 && result.power <= 100,
		"Strategy power must be finite and in [0, 100]");
}

function makeGame(options)
{
	options = options || {};
	var game = new Game({
		homeStrategy: options.homeStrategy || { label: "Home" },
		awayStrategy: options.awayStrategy || { label: "Away" },
		playerType: options.playerType,
		teamType: options.teamType,
		isEditMode: options.isEditMode
	});
	game.field = new RectangularField({ game: game, x: 0, y: 0, width: 100, height: 100, isWalled: false });
	return game;
}

function makeObject(options)
{
	var object = new GameObject(Object.assign({
		game: {
			drag: 1,
			field: { x: 0, y: 0, width: 100, height: 100, checkCollision: function() {
				return { x: 1, y: 1, collided: false };
			} }
		},
		radius: 2
	}, options || {}));
	if (options && Object.prototype.hasOwnProperty.call(options, "vx")) { object.vx = options.vx; }
	if (options && Object.prototype.hasOwnProperty.call(options, "vy")) { object.vy = options.vy; }
	return object;
}

test("Strategy defaults to a small forward move", function() {
	assertEqual(new Strategy().execute(), { angle: 0, power: 10 });
});

test("Strategy initializes size once", function() {
	var strategy = new Strategy();
	strategy.initSize(12);
	strategy.initSize(40);
	assertEqual(strategy.size, 12);
});

test("GameObject applies coordinate and state defaults", function() {
	var object = makeObject({});
	assertEqual([object.x, object.y, object.vx, object.vy, object.isMoving, object.isMirrored],
		[0, 0, 0, 0, false, false]);
});

test("GameObject remembers its starting position", function() {
	var object = makeObject({ x: 8, y: 13 });
	assertEqual([object.initialX, object.initialY], [8, 13]);
});

test("GameObject reset restores position and clears velocity", function() {
	var object = makeObject({ x: 8, y: 13 });
	object.x = 30;
	object.y = 40;
	object.vx = 3;
	object.vy = -2;
	object.reset();
	assertEqual([object.x, object.y, object.vx, object.vy], [8, 13, 0, 0]);
});

test("GameObject advance moves then applies drag", function() {
	var object = makeObject({ x: 10, y: 20, vx: 4, vy: -2 });
	object.game.drag = 2;
	object.advance();
	assertEqual([object.x, object.y, object.vx, object.vy], [14, 18, 2, -1]);
});

test("GameObject boundary collision reflects each collided axis", function() {
	var object = makeObject({ vx: 3, vy: -4 });
	object.game.field.checkCollision = function() {
		return { x: -1, y: -1, collided: true };
	};
	object.boundaryCollision();
	assertEqual([object.vx, object.vy], [-3, 4]);
});

test("GameObject boundary collision leaves velocity unchanged without contact", function() {
	var object = makeObject({ vx: 3, vy: -4 });
	object.boundaryCollision();
	assertEqual([object.vx, object.vy], [3, -4]);
});

test("GameObject vector reports local position, distance, and screen-coordinate angle", function() {
	var object = makeObject({ x: 20, y: 30 });
	object.game.field.x = 5;
	object.game.field.y = 7;
	assertEqual(object.getVectorToPoint({ x: 23, y: 34 }),
		{ angle: -53.13010235415598, distance: 5, x: 18, y: 27 });
});

test("Mirrored GameObject vector reverses direction and mirrors local x", function() {
	var object = makeObject({ x: 20, y: 30, isMirrored: true });
	object.game.field.x = 5;
	object.game.field.y = 7;
	object.game.field.width = 100;
	var vector = object.getVectorToPoint({ x: 23, y: 34 });
	assertClose(vector.angle, -126.86989764584402, 1e-10);
	assertEqual([vector.distance, vector.x, vector.y], [5, 82, 27]);
});

test("Static collision separates equal-sized overlapping objects", function() {
	var first = makeObject({ x: 0, y: 0, radius: 2 });
	var second = makeObject({ x: 3, y: 0, radius: 2 });
	first.staticCollision(second);
	assertClose(Math.abs(first.x - second.x), 4, 1e-10);
});

test("Static collision uses both radii for unequal-sized objects", function() {
	var first = makeObject({ x: 0, y: 0, radius: 2 });
	var second = makeObject({ x: 6, y: 0, radius: 5 });
	first.staticCollision(second);
	assertClose(Math.abs(first.x - second.x), 7, 1e-10);
});

test("Object collision does not change touching objects", function() {
	var first = makeObject({ x: 0, y: 0, radius: 2, vx: 1 });
	var second = makeObject({ x: 4, y: 0, radius: 2 });
	first.objectCollision(second);
	assertEqual([first.vx, second.vx, first.x, second.x], [1, 0, 0, 4]);
});

test("Object collision exchanges head-on velocities and resolves overlap", function() {
	var first = makeObject({ x: 0, y: 0, radius: 2, vx: 1 });
	var second = makeObject({ x: 3, y: 0, radius: 2 });
	first.objectCollision(second);
	assertClose(first.vx, 0, 1e-10);
	assertClose(second.vx, 1, 1e-10);
	assertClose(Math.abs(first.x - second.x), 4, 1e-10);
});

test("Object collision detects contact using both radii", function() {
	var first = makeObject({ x: 0, y: 0, radius: 2, vx: 1 });
	var second = makeObject({ x: 6, y: 0, radius: 5 });
	first.objectCollision(second);
	assertClose(first.vx, -3 / 7, 1e-10);
	assertClose(second.vx, 4 / 7, 1e-10);
	assertClose(Math.abs(first.x - second.x), 7, 1e-10);
});

test("Field defaults to un-walled", function() {
	var field = new Field({});
	assertEqual([field.isWalled, field.game], [false, undefined]);
	assertEqual(field.checkCollision({}), { x: 1, y: 1, collided: false });
});

test("Un-walled rectangular field never reports collision", function() {
	var field = new RectangularField({ x: 0, y: 0, width: 10, height: 10, isWalled: false });
	assertEqual(field.checkCollision({ x: -5, y: 30, vx: -1, vy: 1, radius: 1 }),
		{ x: 1, y: 1, collided: false });
});

test("Rectangular field detects left-wall collision only when moving outward", function() {
	var field = new RectangularField({ x: 0, y: 0, width: 10, height: 10, isWalled: true });
	assertEqual(field.checkCollision({ x: 0, y: 5, vx: -1, vy: 0, radius: 1 }),
		{ x: -1, y: 1, collided: true });
	assertEqual(field.checkCollision({ x: 0, y: 5, vx: 1, vy: 0, radius: 1 }),
		{ x: 1, y: 1, collided: false });
});

test("Rectangular field detects simultaneous horizontal and vertical collisions", function() {
	var field = new RectangularField({ x: 2, y: 3, width: 10, height: 10, isWalled: true });
	assertEqual(field.checkCollision({ x: 13, y: 2, vx: 1, vy: -1, radius: 1 }),
		{ x: -1, y: -1, collided: true });
});

test("Un-walled circular, elliptical, and toroidal fields do not constrain movement", function() {
	var circular = new CircularField({ centerX: 0, centerY: 0, radius: 10, isWalled: false });
	var elliptical = new EllipticalField({ centerX: 0, centerY: 0, radiusX: 10, radiusY: 5, isWalled: false });
	var toroidal = new ToroidalField({
		centerX: 0, centerY: 0, outerRadiusX: 10, outerRadiusY: 8,
		innerRadiusX: 3, innerRadiusY: 2, isWalled: false
	});
	var object = { x: 100, y: 100, vx: 1, vy: 1, radius: 1 };
	assertEqual(circular.checkCollision(object), { x: 1, y: 1, collided: false });
	assertEqual(elliptical.checkCollision(object), { x: 1, y: 1, collided: false });
	assertEqual(toroidal.checkCollision(object), { x: 1, y: 1, collided: false });
});

test("Player inherits GameObject and base direction is undefined", function() {
	var player = new Player({ game: {}, radius: 3, x: 4, y: 5 });
	assert(player instanceof GameObject);
	assertEqual([player.x, player.y, player.radius, player.setDirection()], [4, 5, 3, undefined]);
});

test("Team initializes score, strategy, and player collection", function() {
	var game = makeGame();
	var team = new Team({ game: game, color: "red", strategy: game.homeTeam.strategy });
	assertEqual([team.score, team.color, team.isMirrored, team.players.length], [0, "red", false, 0]);
});

test("Team.addPlayer wires player, team, strategy, color, and game collections", function() {
	var game = makeGame();
	var player = game.homeTeam.addPlayer(9, 12, 14);
	assert(player instanceof Player);
	assertEqual([player.id, player.x, player.y, player.color], [9, 12, 14, game.homeTeam.color]);
	assert(player.team === game.homeTeam);
	assert(player.strategy === game.homeTeam.strategy);
	assert(player.otherTeam === game.awayTeam);
	assertEqual([game.homeTeam.players.length, game.players.length, game.objects.length], [1, 1, 1]);
});

test("Team.addPlayer defaults ids to the current team-player count", function() {
	var game = makeGame();
	assertEqual([game.homeTeam.addPlayer().id, game.homeTeam.addPlayer().id], [0, 1]);
});

test("Away-team players inherit mirrored orientation", function() {
	var game = makeGame();
	var player = game.awayTeam.addPlayer();
	assertEqual([game.awayTeam.isMirrored, player.isMirrored], [true, true]);
	assert(player.otherTeam === game.homeTeam);
});

test("Team uses a configured custom player type", function() {
	class CustomPlayer extends Player {}
	var game = makeGame({ playerType: CustomPlayer });
	assert(game.homeTeam.addPlayer() instanceof CustomPlayer);
});

test("Timer clamps negative durations and disables timeout", function() {
	var timer = new Timer({ duration: -5, game: {} });
	assertEqual([timer.duration, timer.canTimeOut, timer.remaining, timer.toString()], [0, false, 99, ""]);
});

test("Timer formats minutes and seconds with leading zeroes", function() {
	var timer = new Timer({ duration: 125, game: {} });
	assertEqual(timer.toString(), "02:05");
	timer.remaining = 0;
	assertEqual(timer.toString(), "00:00");
	timer.remaining = -4;
	assertEqual(timer.toString(), "00:00");
});

test("Timer tick tracks elapsed seconds, timeout, and game ticks", function() {
	var originalNow = Date.now;
	var now = 100000;
	var calls = 0;
	Date.now = function() { return now; };
	try
	{
		var timer = new Timer({ duration: 5, game: { tick: function() { calls++; } } });
		timer.startTimestamp = now;
		now += 1999;
		timer.tick();
		assertEqual([timer.ellapsed, timer.remaining, timer.hasTimedOut, calls], [1, 4, false, 1]);
		now += 4001;
		timer.tick();
		assertEqual([timer.ellapsed, timer.remaining, timer.hasTimedOut, calls], [6, -1, true, 2]);
	}
	finally
	{
		Date.now = originalNow;
	}
});

test("Game creates two teams and initializes shared collections", function() {
	var game = makeGame();
	assert(game.homeTeam instanceof Team);
	assert(game.awayTeam instanceof Team);
	assertEqual([game.homeTeam.isMirrored, game.awayTeam.isMirrored, game.players.length, game.objects.length],
		[false, true, 0, 0]);
});

test("Game.setSize applies margins, scale, canvas dimensions, and unpauses", function() {
	var game = makeGame();
	game.setSize({ width: 400, height: 200, marginX: 10, marginY: 5 });
	assertEqual([game.width, game.height, game.marginX, game.marginY, game.scale, game.canvas.width, game.canvas.height, game.paused],
		[420, 210, 10, 5, 0.5, 210, 105, false]);
});

test("Game.setSize uses full-scale dimensions when fullscreen", function() {
	var game = makeGame();
	CodeCollision.GetIsFullScreen = function() { return true; };
	try
	{
		game.setSize({ width: 120, height: 80 });
		assertEqual([game.scale, game.canvas.width, game.canvas.height], [1, 120, 80]);
	}
	finally
	{
		CodeCollision.GetIsFullScreen = function() { return false; };
	}
});

test("Game.setInfoLabelPositions applies provided positions and defaults", function() {
	var game = makeGame();
	game.setInfoLabelPositions({ homeLabelPosition: { x: 1, y: 2 } });
	assertEqual(game.homeLabelPosition, { x: 1, y: 2 });
	assertEqual([game.awayLabelPosition, game.timeLabelPosition], [{ x: 0, y: 0 }, { x: 0, y: 0 }]);
});

test("Game.reset resets all objects", function() {
	var game = makeGame();
	game.setSize({ width: 100, height: 100 });
	var object = makeObject({ game: game, x: 8, y: 9 });
	game.objects.push(object);
	object.x = 50;
	object.y = 60;
	object.vx = 2;
	game.reset();
	assertEqual([object.x, object.y, object.vx, object.vy], [8, 9, 0, 0]);
});

test("Paused Game.tick does not advance objects", function() {
	var game = makeGame();
	game.setSize({ width: 100, height: 100 });
	game.paused = true;
	var object = makeObject({ game: game, x: 2, vx: 3 });
	game.objects.push(object);
	game.tick();
	assertEqual([object.x, object.vx], [2, 3]);
});

test("Active Game.tick advances objects and applies drag", function() {
	var game = makeGame();
	game.setSize({ width: 100, height: 100 });
	game.paused = false;
	game.drag = 2;
	var object = makeObject({ game: game, x: 2, vx: 2 });
	game.objects.push(object);
	game.tick();
	assertEqual([object.x, object.vx], [4, 1]);
});

test("Game.stop pauses and stops its timer", function() {
	var game = makeGame();
	var stopped = false;
	game.timer = { stop: function() { stopped = true; } };
	game.stop();
	assertEqual([game.isReady, game.paused, stopped], [false, true, true]);
});
