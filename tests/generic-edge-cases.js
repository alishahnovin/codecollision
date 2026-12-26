test("Static collision leaves separated objects unchanged", function() {
	var first = makeObject({ x: 0, y: 0, radius: 2 });
	var second = makeObject({ x: 10, y: 0, radius: 5 });
	first.staticCollision(second);
	assertEqual([first.x, first.y, second.x, second.y], [0, 0, 10, 0]);
});

test("Rectangular field checks object radius at exact and just-past boundary", function() {
	var field = new RectangularField({ x: 0, y: 0, width: 10, height: 10, isWalled: true });
	assertEqual(field.checkCollision({ x: 9, y: 5, vx: 1, vy: 0, radius: 1 }),
		{ x: 1, y: 1, collided: false });
	assertEqual(field.checkCollision({ x: 9.01, y: 5, vx: 1, vy: 0, radius: 1 }),
		{ x: -1, y: 1, collided: true });
});

test("Circular GameObject vectors use the field's bounding-box origin", function() {
	var object = makeObject({ x: 50, y: 50, isMirrored: false });
	object.game.field = new CircularField({ centerX: 50, centerY: 50, radius: 20, isWalled: false });
	assertEqual(object.getVectorToPoint({ x: 55, y: 60 }),
		{ angle: -63.43494882292201, distance: Math.sqrt(125), x: 25, y: 30 });
});

test("Mirrored circular vector uses the circular field diameter", function() {
	var object = makeObject({ x: 50, y: 50, isMirrored: true });
	object.game.field = new CircularField({ centerX: 50, centerY: 50, radius: 20, isWalled: false });
	var vector = object.getVectorToPoint({ x: 55, y: 60 });
	assertClose(vector.x, 15, 1e-10);
	assertEqual([vector.y, vector.distance], [30, Math.sqrt(125)]);
});

test("Game.checkCollisions processes each object pair and field boundary", function() {
	var game = makeGame();
	var first = makeObject({ game: game, x: 10, y: 10, radius: 2, vx: 1 });
	var second = makeObject({ game: game, x: 13, y: 10, radius: 2 });
	game.field = new RectangularField({ game: game, x: 0, y: 0, width: 12, height: 20, isWalled: true });
	game.objects = [first, second];
	game.checkCollisions();
	assertClose(first.vx, 0, 1e-10);
	assertClose(second.vx, -1, 1e-10);
	assertClose(Math.abs(first.x - second.x), 4, 1e-10);
});

test("Game.nextMove decorates strategy vectors before drawing", function() {
	var game = makeGame();
	var received;
	game.players = [{
		radius: 6,
		color: "purple",
		setDirection: function() { return { x: 10, y: 20, vx: 2, vy: -3 }; }
	}];
	game.drawVector = function(vector) { received = vector; };
	game.nextMove();
	assertEqual([received.x, received.y, received.vx, received.vy, received.radius, received.color, received.amplify],
		[10, 20, 2, -3, 6, "purple", 20]);
});

test("Game.tick pauses and schedules the next move once objects settle", function() {
	var game = makeGame();
	game.setSize({ width: 100, height: 100 });
	game.paused = false;
	game.objects = [makeObject({ game: game, x: 10, y: 10, vx: 0.1 })];
	var nextMoves = 0;
	var scheduled = false;
	var originalSetTimeout = window.setTimeout;
	game.nextMove = function() { nextMoves++; };
	window.setTimeout = function(callback, delay, argument) {
		scheduled = delay === 1000 && argument === game;
		return 1;
	};
	try
	{
		game.tick();
		assertEqual([game.paused, nextMoves, scheduled], [true, 1, true]);
	}
	finally
	{
		window.setTimeout = originalSetTimeout;
	}
});

test("Timer start and stop clear their scheduled interval", function() {
	var timer = new Timer({ duration: 1, game: { tick: function() {} } });
	var originalSetInterval = window.setInterval;
	var originalClearInterval = window.clearInterval;
	var cleared;
	window.setInterval = function() { return 27; };
	window.clearInterval = function(id) { cleared = id; };
	try
	{
		timer.start();
		timer.stop();
		assertEqual(cleared, 27);
	}
	finally
	{
		window.setInterval = originalSetInterval;
		window.clearInterval = originalClearInterval;
	}
});
