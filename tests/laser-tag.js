(function() {
	test("Classic launcher loads Laser Tag PbP and runs its bundled strategies", function() {
		return new Promise(function(resolve, reject) {
			var frame = document.createElement("iframe"), game, loading = false;
			frame.hidden = true;
			var interval = setInterval(function() {
				try
				{
					var doc = frame.contentDocument;
					if (!doc || loading) { return; }
					// Walk the launch wizard: splash, game tile, rules, strategies.
					if (!doc.querySelector(".startBtn"))
					{
						var button = doc.querySelector('.gameCard[data-game="Laser Tag PbP"]') || doc.querySelector(".nextBtn");
						if (button) { button.click(); }
						return;
					}
					loading = true;
					function load(path)
					{
						return new Promise(function(done, fail) {
							var script = doc.createElement("script");
							script.src = path;
							script.onload = done;
							script.onerror = function() { fail(new Error("Could not load " + path)); };
							doc.head.appendChild(script);
						});
					}
					load("strategies/LaserTag/AimAtOpponents.js").then(function() {
						return load("strategies/LaserTag/RandomLaserTag.js");
					}).then(function() {
						// Class names are not window properties, so hand the entry out through one.
						var expose = doc.createElement("script");
						expose.textContent = "var launchedGame = CodeCollision.GameType;";
						doc.head.appendChild(expose);
						var metadata = frame.contentWindow.launchedGame;
						// Leaving and returning to the strategy step lists the new strategies.
						doc.querySelector(".backBtn").click();
						doc.querySelector(".nextBtn").click();
						var types = Array.from(doc.querySelectorAll("input")).map(function(input) { return input.strategy; }).filter(Boolean);
						var home = types.find(function(type) { return type.name === "AimAtOpponents"; });
						var away = types.find(function(type) { return type.name === "RandomLaserTag"; });
						assert(home && away, "Both strategies appear in the classic launcher");
						game = new metadata.gameType({ homeStrategy: home, awayStrategy: away, playerType: metadata.playerType });
						doc.body.appendChild(game.canvas);
						game.start();
						game.tick();
						assertEqual([game.phase, game.players.length, game.walls.length], ["preview", 6, 16]);
						assert(game.awayTeam.players.every(function(player) { return Number.isFinite(player.shot); }), "Random team made real laser decisions");
						cleanup();
						resolve();
					}).catch(function(error) { cleanup(); reject(error); });
				}
				catch (error) { cleanup(); reject(error); }
			}, 25);
			var timeout = setTimeout(function() { cleanup(); reject(new Error("Classic Laser Tag launch timed out")); }, 15000);
			function cleanup()
			{
				clearInterval(interval);
				clearTimeout(timeout);
				if (game) { game.stop(); }
				frame.remove();
			}
			frame.src = "../codecollision.html";
			document.body.appendChild(frame);
		});
	});

	function setup(strategy)
	{
		var game = createGame(LaserTagGame, strategy);
		game.timer = { remaining: 120, canTimeOut: true, stop: function() {} };
		return game;
	}

	test("Laser Tag mazes connect every cell and contain multiple loops", function() {
		for (var run = 0; run < 20; run++)
		{
			var game = setup(), adjacency = Array.from({ length: 32 }, function() { return []; }), openings = 0;
			assertEqual(game.walls.length, 16, "Denser maze has sixteen interior walls");
			for (var y = 0; y < 4; y++) for (var x = 0; x < 8; x++)
			{
				var id = y * 8 + x;
				[[1, 0], [0, 1]].forEach(function(delta) {
					var nx = x + delta[0], ny = y + delta[1];
					if (nx >= 8 || ny >= 4) { return; }
					var mx = game.field.x + (x + 0.5 + delta[0] * 0.5) * 112.5;
					var my = game.field.y + (y + 0.5 + delta[1] * 0.5) * 150;
					if (game.canOccupy(mx, my, 12))
					{
						var other = ny * 8 + nx;
						adjacency[id].push(other); adjacency[other].push(id); openings++;
					}
				});
			}
			var seen = new Set([0]), queue = [0];
			while (queue.length) adjacency[queue.shift()].forEach(function(id) { if (!seen.has(id)) { seen.add(id); queue.push(id); } });
			assertEqual(seen.size, 32);
			assert(openings >= 36, "At least five independent loops");
			game.players.forEach(function(player) { assert(game.canOccupy(player.x, player.y, player.radius), "Spawn is unobstructed"); });
		}
	});

	test("Laser Tag gives every player the complete maze in navigable field coordinates", function() {
		var states = [];
		var Observer = class extends LaserTagStrategy {
			execute(state) { states.push(state); return { angle: 0, power: 0 }; }
		};
		Observer.label = "Wall observer";
		var game = setup(Observer);
		game.players.forEach(function(player) { player.setDirection(); });
		states.forEach(function(state, index) {
			var player = game.players[index];
			assertEqual(state.walls.length, game.walls.length);
			state.walls.forEach(function(wall, i) {
				var actual = game.walls[i];
				var worldX = player.isMirrored ? game.field.x + state.field.width - wall.x - wall.width : game.field.x + wall.x;
				assertEqual([worldX, game.field.y + wall.y, wall.width, wall.height],
					[actual.x, actual.y, actual.width, actual.height], "Wall maps to the same physical obstacle from either side");
				assert(wall.x >= 0 && wall.y >= 0 && wall.x + wall.width <= state.field.width &&
					wall.y + wall.height <= state.field.height, "Wall lies in the declared field");
			});
			state.walls[0].width = 0;
		});
		assert(game.walls[0].width > 0, "Observation mutations do not change physical walls");
	});

	test("Laser Tag movement cannot cross a wall and mirrors both teams", function() {
		var game = setup(createStrategy(0, 100));
		game.walls = [{ x: game.field.x + 150, y: game.field.y, width: 6, height: 600 }];
		var home = game.homeTeam.players[0], away = game.awayTeam.players[0];
		home.setDirection(); away.setDirection();
		assert(home.vx > 0 && away.vx < 0);
		for (var i = 0; i < 80; i++) { home.advance(); away.advance(); }
		assert(home.x + home.radius <= game.walls[0].x + 1e-8, "Wall blocks the home player");
		assert(game.canOccupy(away.x, away.y, away.radius), "Away player remains in the room");
	});

	test("Laser Tag reduced drag glides farther and still stops before blasting on both sides", function() {
		function glide(mirrored, oldDrag)
		{
			var game = setup(createStrategy(0, 100));
			game.walls = [];
			if (oldDrag) { game.drag = oldDrag; }
			var player = (mirrored ? game.awayTeam : game.homeTeam).players[0];
			var start = player.x, now = 0;
			player.setDirection();
			game.phase = "moving";
			while (game.phase === "moving" && now < 2000)
			{
				now += 10;
				game.tick(now);
			}
			assertEqual([game.phase, player.vx, player.vy, game.beams.length], ["beforeBlast", 0, 0, 0]);
			assert((player.x - start) * (mirrored ? -1 : 1) > 0);
			assert(game.canOccupy(player.x, player.y, player.radius));
			return Math.abs(player.x - start);
		}
		[false, true].forEach(function(mirrored) {
			var previous = glide(mirrored, 1.075), current = glide(mirrored);
			assert(current > previous * 1.2 && current < previous * 1.3, "Glides 20-30% farther at full power");
		});
	});

	test("Laser Tag rebounds from both faces of maze walls without tunneling", function() {
		var game = setup(), player = game.homeTeam.players[0];
		var wall = { x: 500, y: 250, width: 6, height: 150 };
		[false, true].forEach(function(horizontal) {
			game.walls = [horizontal ? { x: 350, y: 400, width: 150, height: 6 } : wall];
			[-1, 1].forEach(function(side) {
				var obstacle = game.walls[0];
				player.x = horizontal ? 400 : side < 0 ? obstacle.x - player.radius : obstacle.x + obstacle.width + player.radius;
				player.y = horizontal ? side < 0 ? obstacle.y - player.radius : obstacle.y + obstacle.height + player.radius : 300;
				player.vx = horizontal ? 2 : -side * 40;
				player.vy = horizontal ? -side * 40 : 2;
				var x = player.x, y = player.y;
				player.advance();
				assert(game.canOccupy(player.x, player.y, player.radius), "Player stays outside the thin wall");
				assert(Math.abs((horizontal ? player.vy : player.vx) - side * 40 / game.drag) < 1e-8, "Normal velocity reflects and decays");
				assert(Math.abs((horizontal ? player.vx : player.vy) - 2 / game.drag) < 1e-8, "Tangential velocity is preserved except drag");
				assert((horizontal ? player.y - y : player.x - x) * side > 0, "Player travels away from the wall");
			});
		});
	});

	test("Laser Tag rebounds from every room edge and corners", function() {
		var game = setup(), player = game.homeTeam.players[0], field = game.field;
		game.walls = [];
		[-1, 1].forEach(function(side) {
			[false, true].forEach(function(horizontal) {
				player.x = horizontal ? 400 : side < 0 ? field.x + player.radius : field.x + field.width - player.radius;
				player.y = horizontal ? side < 0 ? field.y + player.radius : field.y + field.height - player.radius : 300;
				player.vx = horizontal ? 0 : side * 10;
				player.vy = horizontal ? side * 10 : 0;
				player.advance();
				assert(game.canOccupy(player.x, player.y, player.radius));
				assert(Math.abs((horizontal ? player.vy : player.vx) + side * 10 / game.drag) < 1e-8);
			});
		});
		player.x = field.x + player.radius;
		player.y = field.y + player.radius;
		player.vx = -10; player.vy = -10;
		player.advance();
		assert(game.canOccupy(player.x, player.y, player.radius));
		assert(player.vx > 0 && player.vy > 0, "Both components reflect at a corner");
	});

	test("Laser Tag player collisions cannot push players into walls", function() {
		var game = setup(), wallX = game.field.x + 150;
		game.walls = [{ x: wallX, y: game.field.y, width: 6, height: 600 }];
		var player = game.homeTeam.players[0], other = game.homeTeam.players[1];
		player.x = wallX - player.radius; player.y = 175;
		other.x = player.x - 20; other.y = player.y;
		other.vx = 10;
		other.objectCollision(player);
		assert(game.canOccupy(player.x, player.y, player.radius));
		assert(game.canOccupy(other.x, other.y, other.radius));
	});

	test("Laser Tag fires after movement and the first player or wall blocks the shot", function() {
		var game = setup(), shooter = game.homeTeam.players[0], friend = game.homeTeam.players[1], enemy = game.awayTeam.players[0];
		game.walls = [];
		shooter.x = 200; shooter.y = 200; friend.x = 300; friend.y = 200; enemy.x = 400; enemy.y = 200;
		shooter.shot = 0;
		assert(game.players.includes(friend), "Shot has not resolved yet");
		game.pendingHits = game.traceShots();
		game.removeHits();
		assert(!game.players.includes(friend) && game.players.includes(enemy), "Friendly fire stops at the first player");
		shooter.shot = 0;
		game.walls = [{ x: 250, y: 180, width: 6, height: 40 }];
		game.pendingHits = game.traceShots();
		game.removeHits();
		assert(game.players.includes(enemy), "Wall blocks shot");
		assertEqual(game.beams[0].x2, 250);
	});

	test("Laser Tag resolves simultaneous shots and replays mutual elimination", function() {
		var game = setup(), home = game.homeTeam.players[0], away = game.awayTeam.players[0];
		game.walls = [];
		game.players = [home, away]; game.objects = [home, away];
		game.homeTeam.players = [home]; game.awayTeam.players = [away];
		home.x = 200; home.y = 200; away.x = 400; away.y = 200;
		home.shot = 0; away.shot = Math.PI;
		game.pendingHits = game.traceShots();
		game.removeHits();
		game.checkGameConditions();
		assertEqual([game.homeTeam.score, game.awayTeam.score, game.players.length], [0, 0, 6]);
	});

	test("Laser Tag paces movement, beams and hit outlines before the next decision", function() {
		var decisions = 0;
		var Shooter = class extends LaserTagStrategy {
			execute() { decisions++; return { angle: 0, power: 0, blastLaser: true, blastAngle: 0 }; }
		};
		Shooter.label = "Shooter";
		var game = setup(createStrategy(0, 0));
		var shooter = game.homeTeam.players[0], target = game.awayTeam.players[0];
		game.walls = [];
		shooter.x = 200; shooter.y = 200; shooter.strategy = Shooter;
		target.x = 400; target.y = 200;
		game.tick(0);
		assertEqual([decisions, game.beams.length], [1, 0]);
		game.tick(800);
		game.tick(801);
		assertEqual(game.phase, "beforeBlast");
		game.tick(1600);
		assertEqual([game.beams.length, game.players.includes(target)], [0, true]);
		game.tick(1601);
		assertEqual([game.beams.length, game.players.includes(target), game.hitOutlines.length], [1, true, 0]);
		game.tick(2400);
		assertEqual([game.beams.length, game.players.includes(target)], [1, true]);

		var strokes = [], stroke = game.context.stroke;
		game.context.stroke = function() {
			strokes.push({ alpha: this.globalAlpha, color: this.strokeStyle });
			return stroke.apply(this, arguments);
		};
		try { game.tick(2401); }
		finally { game.context.stroke = stroke; }
		assertEqual([game.beams.length, game.players.includes(target), game.hitOutlines.length], [0, false, 1]);
		assert(strokes.some(function(item) { return item.alpha === 0.35 && item.color === target.color.toLowerCase(); }), "Draws a translucent team-colored border");
		assertEqual(game.hitOutlines[0], { x: 400, y: 200, radius: target.radius, color: target.color });
		game.tick(3200);
		assertEqual(decisions, 1);
		game.tick(3201);
		assertEqual([decisions, game.hitOutlines.length], [2, 1]);
	});

	test("Laser Tag starts the first pause only after moving players stop", function() {
		var Mover = class extends LaserTagStrategy {
			execute() { return { angle: 0, power: 100, blastLaser: true, blastAngle: 0 }; }
		};
		Mover.label = "Mover";
		var game = setup(createStrategy(0, 0)), shooter = game.homeTeam.players[0];
		game.walls = [];
		shooter.x = 200; shooter.y = 200; shooter.strategy = Mover;
		game.tick(0);
		game.tick(800);
		var now = 800;
		while (game.phase === "moving" && now < 2000)
		{
			now += 10;
			game.tick(now);
			assertEqual(game.beams.length, 0);
		}
		assert(shooter.x > 200 && game.phase === "beforeBlast", "Movement finishes before the pause");
		assertEqual([shooter.vx, shooter.vy, game.phaseDeadline], [0, 0, now + 800]);
		game.tick(now + 799);
		assertEqual(game.beams.length, 0);
		game.tick(now + 800);
		assertEqual(game.beams.length, 1);
	});

	test("Laser Tag keeps movement arrows visible for 800 ms before each move", function() {
		var decisions = 0;
		var Mover = class extends LaserTagStrategy {
			execute() { decisions++; return { angle: 0, power: 50 }; }
		};
		Mover.label = "Preview mover";
		var game = setup(Mover), player = game.homeTeam.players[0];
		var x = player.x, y = player.y;
		game.tick(0);
		assertEqual([game.phase, decisions], ["preview", 6]);
		var pixels = Array.from(game.context.getImageData(0, 0, game.canvas.width, game.canvas.height).data);
		game.tick(799);
		assertEqual([player.x, player.y, decisions], [x, y, 6]);
		assertEqual(Array.from(game.context.getImageData(0, 0, game.canvas.width, game.canvas.height).data), pixels, "Preview remains on screen");
		game.tick(800);
		assertEqual([game.phase, player.x, player.y], ["moving", x, y]);
		game.tick(810);
		assert(player.x > x, "Movement starts after preview");
		game.players.forEach(function(item) { item.vx = 0; item.vy = 0; });
		game.tick(820);
		game.tick(1620);
		game.tick(2420);
		game.tick(3220);
		x = player.x;
		assertEqual([game.phase, decisions], ["preview", 12]);
		game.tick(4019);
		assertEqual(player.x, x, "Later turns also pause");
		game.tick(4020);
		game.tick(4030);
		assert(player.x > x);
	});

	test("Laser Tag draws every team's laser beam thick and yellow", function() {
		var game = setup(), home = game.homeTeam.players[0], away = game.awayTeam.players[0];
		game.walls = [];
		home.shot = 0; away.shot = Math.PI;
		game.pendingHits = game.traceShots();
		assertEqual(game.beams.length, 2);
		var colors = [], stroke = game.context.stroke;
		game.context.stroke = function() {
			colors.push([this.strokeStyle, this.lineWidth]);
			return stroke.apply(this, arguments);
		};
		try { game.redraw(); }
		finally { game.context.stroke = stroke; }
		assertEqual(colors, [["#ffff00", 6 * game.scale], ["#ffff00", 6 * game.scale]]);
	});

	test("Laser Tag aiming example selects the nearest clear opponent without moving", function() {
		var state = {
			position: { x: 50, y: 100 }, field: { playerRadius: 12 }, walls: [], teamMates: [],
			otherTeam: [
				{ x: 300, y: 100, distance: 250, angle: 0 },
				{ x: 50, y: 200, distance: 100, angle: -90 }
			]
		};
		var plan = new AimAtOpponents();
		assertEqual(plan.execute(state), { angle: -90, power: 0, blastLaser: true, blastAngle: -90 });
		state.walls = [{ x: 40, y: 150, width: 20, height: 6 }];
		assertEqual(plan.execute(state), { angle: 0, power: 0, blastLaser: true, blastAngle: 0 });
		state.walls = [];
		state.teamMates = [{ x: 50, y: 150 }];
		assertEqual(plan.execute(state), { angle: 0, power: 0, blastLaser: true, blastAngle: 0 });
		state.walls = [{ x: 150, y: 90, width: 6, height: 20 }];
		var result = plan.execute(state);
		assertEqual(result.blastLaser, false);
		assertStrategyResult(result);
		state.otherTeam = [];
		assertEqual(plan.execute(state).blastLaser, false);
	});

	test("Laser Tag aiming example physically hits a stationary opponent on either side", function() {
		AimAtOpponents.label = "AimAtOpponents";
		[false, true].forEach(function(mirrored) {
			var game = setup(createStrategy(0, 0)), team = mirrored ? game.awayTeam : game.homeTeam;
			var shooter = team.players[0], target = shooter.otherTeam.players[0];
			game.walls = [];
			shooter.strategy = AimAtOpponents;
			shooter.x = mirrored ? 700 : 200; shooter.y = 200;
			target.x = mirrored ? 550 : 350; target.y = 250;
			game.tick(0);
			assertEqual([shooter.vx, shooter.vy], [0, 0]);
			game.tick(800); game.tick(810); game.tick(1610);
			assert(game.pendingHits.includes(target), "Mirrored aiming hits the intended opponent");
			game.tick(2410);
			assert(!game.players.includes(target));
		});
	});

	test("Laser Tag finishes an expired round only after its shot animation and clears outlines", function() {
		var game = setup(createStrategy(0, 0)), shooter = game.homeTeam.players[0], target = game.awayTeam.players[0];
		game.walls = [];
		shooter.x = 200; shooter.y = 200; target.x = 400; target.y = 200;
		game.phase = "beforeBlast"; game.phaseDeadline = 0; shooter.shot = 0;
		game.tick(0);
		game.timer.remaining = 0;
		game.tick(800);
		assertEqual([game.homeTeam.score, game.players.includes(target), game.hitOutlines.length], [0, false, 1]);
		game.tick(1599);
		assertEqual([game.homeTeam.score, game.hitOutlines.length], [0, 1]);
		game.tick(1600);
		assertEqual([game.homeTeam.score, game.awayTeam.score, game.players.length, game.hitOutlines.length], [1, 0, 6, 0]);
	});

	test("Laser Tag scores elimination and timeouts, resets players, and ends at two wins", function() {
		var game = setup(), finishes = CodeCollision.finishCount;
		game.awayTeam.players = [];
		game.finishRound();
		assertEqual([game.homeTeam.score, game.awayTeam.score, game.players.length], [1, 0, 6]);
		game.homeTeam.players = game.homeTeam.players.slice(0, 2);
		game.timer.remaining = 0;
		game.checkGameConditions();
		assertEqual([game.homeTeam.score, game.awayTeam.score, game.players.length], [1, 1, 6]);
		game.awayTeam.players = [];
		game.finishRound();
		assertEqual([game.homeTeam.score, game.awayTeam.score, CodeCollision.finishCount], [2, 1, finishes + 1]);
		assert(game.winner === game.homeTeam.strategy);
	});

	test("Laser Tag regenerates maps for new rounds and tied replays but not ordinary turns or match end", function() {
		var random = Math.random, states = [];
		var Observer = class extends LaserTagStrategy {
			execute(state) { states.push(state); return { angle: 0, power: 0 }; }
		};
		Observer.label = "Round map observer";
		try
		{
			Math.random = function() { return 0; };
			var game = setup(Observer), opening = JSON.stringify(game.walls), originalWalls = game.walls;
			game.tick(0); game.tick(800); game.tick(810); game.tick(1610); game.tick(2410); game.tick(3210);
			assert(game.walls === originalWalls, "Ordinary turns preserve the map");
			Math.random = function() { return 0.75; };
			game.awayTeam.players = [];
			game.checkGameConditions();
			var nextRound = JSON.stringify(game.walls);
			assert(nextRound !== opening, "Next scoring round gets a new layout");
			assertEqual([game.homeTeam.score, game.awayTeam.score, game.players.length], [1, 0, 6]);
			game.players.forEach(function(player) {
				assertEqual([player.x, player.y, player.vx, player.vy], [player.initialX, player.initialY, 0, 0]);
				assert(game.canOccupy(player.x, player.y, player.radius), "New map has clear spawns");
			});
			states = [];
			game.homeTeam.players[0].setDirection();
			assertEqual(states[0].walls, game.walls.map(function(wall) {
				return { x: wall.x - game.field.x, y: wall.y - game.field.y, width: wall.width, height: wall.height };
			}), "Strategy sees the new layout");
			Math.random = function() { return 0.25; };
			game.homeTeam.players = []; game.awayTeam.players = [];
			game.checkGameConditions();
			assert(JSON.stringify(game.walls) !== nextRound, "Mutual elimination regenerates for the replay");
			assertEqual([game.homeTeam.score, game.awayTeam.score, game.players.length], [1, 0, 6]);
			originalWalls = game.walls;
			game.awayTeam.players = [];
			game.checkGameConditions();
			assert(game.walls === originalWalls, "No unused map is generated after match end");
			assertEqual(game.homeTeam.score, 2);
		}
		finally { Math.random = random; }
	});

	test("Laser Tag mirrors observations and laser angles without sharing mutable walls", function() {
		var states = [];
		var Type = class extends LaserTagStrategy {
			execute(state) { states.push(state); return { angle: 0, power: 0, blastLaser: true, blastAngle: 90 }; }
		};
		Type.label = "Test laser";
		var game = setup(Type), home = game.homeTeam.players[0], away = game.awayTeam.players[0];
		game.walls = [{ x: 250, y: 100, width: 6, height: 150 }];
		home.setDirection(); away.setDirection();
		assertEqual([states[0].position.x, states[1].position.x], [75, 75]);
		assertEqual([states[0].walls[0].x, states[1].walls[0].x], [150, 744]);
		assert(Math.sin(home.shot) < -0.99 && Math.sin(away.shot) < -0.99, "90 degrees points up on both sides");
		states[0].walls[0].x = -1;
		assertEqual(game.walls[0].x, 250);
	});
})();
