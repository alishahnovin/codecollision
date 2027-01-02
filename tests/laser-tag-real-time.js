(function() {
	function setup(strategy)
	{
		var game = createGame(LaserTagRealTimeGame, strategy || createStrategy(0, 0));
		game.timer = { remaining: 120, canTimeOut: true, stop: function() {} };
		game.walls = [];
		return game;
	}

	test("Real-time Laser Tag fires after the shooter stops without waiting for others", function() {
		var calls = 0, teammateCalls = 0;
		var Shooter = class extends LaserTagStrategy {
			execute() {
				calls++;
				return { angle: 0, power: calls === 1 ? 100 : 0, blastLaser: true, blastAngle: 0 };
			}
		};
		Shooter.label = "Shooter";
		var game = setup(), shooter = game.homeTeam.players[0], target = game.awayTeam.players[0];
		shooter.x = 200; shooter.y = 200; shooter.strategy = Shooter;
		target.x = 500; target.y = 200;
		game.homeTeam.players[1].strategy = createStrategy(0, 0, function() { teammateCalls++; });
		game.tick(0);
		assert(shooter.x > 200 && !game.paused);
		assertEqual([calls, teammateCalls, game.beams.length], [1, 1, 0]);
		game.tick(10);
		assertEqual([calls, teammateCalls, game.beams.length], [1, 2, 0]);
		shooter.vx = 0; shooter.vy = 0;
		game.tick(20);
		assert(!game.players.includes(target), "The shot removes its victim immediately");
		assertEqual([game.beams.length, game.beams[0].expires, calls], [1, 820, 1]);
		game.tick(819);
		assertEqual([game.beams.length, calls], [1, 1]);
		assert(teammateCalls > 2, "Other players keep making decisions during the beam");
		game.tick(820);
		assertEqual(calls, 2);
	});

	test("Real-time Laser Tag resolves simultaneous elimination before replaying the round", function() {
		var Fire = class extends LaserTagStrategy {
			execute() { return { angle: 0, power: 0, blastLaser: true, blastAngle: 0 }; }
		};
		Fire.label = "Fire";
		var game = setup(Fire), home = game.homeTeam.players[0], away = game.awayTeam.players[0];
		game.players = [home, away]; game.objects = [home, away];
		game.homeTeam.players = [home]; game.awayTeam.players = [away];
		home.x = 200; home.y = 200; away.x = 500; away.y = 200;
		game.tick(0);
		assertEqual([game.players.length, game.beams.length, game.phase], [0, 2, "roundEnd"]);
		assertEqual([game.homeTeam.score, game.awayTeam.score], [0, 0]);
		game.tick(799);
		assertEqual([game.players.length, game.beams.length], [0, 2]);
		game.tick(800);
		assertEqual([game.players.length, game.beams.length, game.phase], [6, 0, "realtime"]);
		assertEqual([game.homeTeam.score, game.awayTeam.score], [0, 0]);
	});

	test("Real-time Laser Tag removes a moving target before its queued shot can fire", function() {
		var Fire = class extends LaserTagStrategy {
			execute() { return { angle: 0, power: 0, blastLaser: true, blastAngle: 0 }; }
		};
		var MoveAndFire = class extends LaserTagStrategy {
			execute() { return { angle: 0, power: 100, blastLaser: true, blastAngle: 0 }; }
		};
		Fire.label = "Fire"; MoveAndFire.label = "Move and fire";
		var game = setup(), shooter = game.homeTeam.players[0], target = game.awayTeam.players[0];
		shooter.x = 200; shooter.y = 200; shooter.strategy = Fire;
		target.x = 500; target.y = 200; target.strategy = MoveAndFire;
		game.tick(0);
		assert(!game.players.includes(target));
		assert(!game.movingPlayers.has(target));
		assertEqual(game.beams.length, 1);
		game.tick(10);
		assertEqual(game.beams.length, 1);
	});

	test("Real-time Laser Tag ends the match after the deciding beam clears", function() {
		var Fire = class extends LaserTagStrategy {
			execute() { return { angle: 0, power: 0, blastLaser: true, blastAngle: 0 }; }
		};
		Fire.label = "Fire";
		var game = setup(Fire), home = game.homeTeam.players[0], away = game.awayTeam.players[0];
		var finished = CodeCollision.finishCount, stopped = false;
		game.timer.stop = function() { stopped = true; };
		game.players = [home, away]; game.objects = [home, away];
		game.homeTeam.players = [home]; game.awayTeam.players = [away];
		home.x = 200; home.y = 200; away.x = 500; away.y = 200;
		away.strategy = createStrategy(0, 0);
		game.homeTeam.score = 1;
		game.tick(0);
		assertEqual([game.phase, CodeCollision.finishCount], ["roundEnd", finished]);
		game.tick(799);
		assertEqual(CodeCollision.finishCount, finished);
		game.tick(800);
		assertEqual([game.homeTeam.score, CodeCollision.finishCount], [2, finished + 1]);
		assert(stopped && game.winner === game.homeTeam.strategy && !game.isReady);
	});

	test("Real-time Laser Tag retains overlapping beams and finishes a timeout after they clear", function() {
		var game = setup();
		game.beams = [
			{ x1: 200, y1: 200, x2: 300, y2: 200, expires: 100 },
			{ x1: 200, y1: 300, x2: 300, y2: 300, expires: 200 }
		];
		game.timer.remaining = 0;
		game.tick(0);
		assertEqual([game.phase, game.phaseDeadline, game.beams.length], ["roundEnd", 200, 2]);
		game.tick(100);
		assertEqual([game.beams.length, game.phase], [1, "roundEnd"]);
		game.tick(200);
		assertEqual([game.beams.length, game.phase, game.timer.remaining], [0, "realtime", 120]);
	});

	test("Real-time Laser Tag keeps earlier beams visible when another player fires", function() {
		var Fire = class extends LaserTagStrategy {
			execute() { return { angle: 90, power: 0, blastLaser: true, blastAngle: 90 }; }
		};
		Fire.label = "Fire";
		var game = setup(), first = game.homeTeam.players[0], second = game.homeTeam.players[1];
		first.x = 300; first.y = 300; first.strategy = Fire;
		second.x = 600; second.y = 400; second.strategy = Fire;
		game.shotReadyAt.set(second, 100);
		game.tick(0);
		assertEqual([game.beams.length, game.beams[0].expires], [1, 800]);
		game.tick(100);
		assertEqual(game.beams.map(function(beam) { return beam.expires; }), [800, 900]);
		first.strategy = createStrategy(0, 0);
		second.strategy = createStrategy(0, 0);
		game.tick(800);
		assertEqual(game.beams.map(function(beam) { return beam.expires; }), [900]);
		game.tick(900);
		assertEqual(game.beams.length, 0);
	});
})();
