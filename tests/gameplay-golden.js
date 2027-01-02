// Gameplay fingerprints. Each game is simulated with seeded randomness and fixed
// strategies; any change to physics, rules, spawns or observations changes the hash.
// Only a maintainer making an intentional gameplay change may update GOLDEN.
(function() {
	var GOLDEN = {
		"Capture the Flag": "3f5c10d8 db77d9ef",
		"Crokinole": "152b5690 6f5d1977",
		"Floor is Lava": "39442b2c b19c78e1",
		"King of the Hill": "ede59d77 4e3504",
		"Laser Tag PbP": "ada0d3ac 8a3808e4",
		"Laser Tag": "39e38668 1effa97a",
		"Roller Derby PbP": "82296f6b 6be8dda1",
		"Roller Derby": "9f309265 762778be",
		"Soccer PbP": "7e442e4 5930893e",
		"Soccer": "f5344a74 137570b7",
		"Soccer Chess": "302103f0 8d1581bf",
		"Soccer SML": "ef9e34a4 f8d1d4f0",
		"Sumo PbP": "658c2a63 18f4b24b",
		"Sumo": "a7342db2 8235ab3c",
		"Volleyball": "6350f277 6758b0f5"
	};

	function seededRandom(seed)
	{
		return function() {
			seed = (seed + 0x6D2B79F5) | 0;
			var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
			t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
			return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
		};
	}

	function hash(text)
	{
		var value = 0x811c9dc5;
		for (var i = 0; i < text.length; i++)
		{
			value = Math.imul(value ^ text.charCodeAt(i), 0x01000193);
		}
		return (value >>> 0).toString(16);
	}

	function createStrategy(base, turns, offset)
	{
		var Scripted = class extends base
		{
			execute(state)
			{
				var turn = turns.count++;
				var opponent = state.otherTeam && state.otherTeam[0];
				var target = state.ball || state.flag || opponent;
				var angle = (target && Number.isFinite(target.angle) ? target.angle : 0) +
					((turn * 37 + Number(state.id) * 53 + offset) % 90) - 45;
				return { angle: angle, power: 40 + (turn * 17 + offset) % 61 };
			}
		};
		Scripted.label = "scripted" + offset;
		return Scripted;
	}

	function simulate(label, seed, ticks)
	{
		var info = CodeCollision.GameTypes[label];
		var originalRandom = Math.random;
		var originalGameType = CodeCollision.GameType;
		var originalGame = CodeCollision.Game;
		var finished = CodeCollision.finishCount;
		var turns = { count: 0 };
		var snapshots = [];
		var game;
		Math.random = seededRandom(seed);
		try
		{
			CodeCollision.GameType = info;
			game = new info.gameType({
				homeStrategy: createStrategy(info.baseStrategy, turns, seed),
				awayStrategy: createStrategy(info.baseStrategy, turns, seed + 31),
				playerType: info.playerType, teamType: info.teamType, isEditMode: true
			});
			CodeCollision.Game = game;
			game.timer = new Timer({ duration: -1, game: game });
			game.reset();
			for (var tick = 1; tick <= ticks && CodeCollision.finishCount === finished; tick++)
			{
				game.paused = false;
				game.tick(tick * 10);
				if (tick % 100 === 0 || CodeCollision.finishCount !== finished)
				{
					snapshots.push([tick, game.homeTeam.score, game.awayTeam.score].concat(game.objects.map(function(object) {
						return object.x.toFixed(2) + "," + object.y.toFixed(2);
					})));
				}
			}
			game.paused = true;
		}
		finally
		{
			Math.random = originalRandom;
			CodeCollision.GameType = originalGameType;
			CodeCollision.Game = originalGame;
		}
		return { hash: hash(JSON.stringify(snapshots)), turns: turns.count };
	}

	Object.keys(CodeCollision.GameTypes).forEach(function(label) {
		test("Gameplay fingerprint is unchanged: " + label, function() {
			var first = simulate(label, 7, 2000);
			var second = simulate(label, 1234, 2000);
			assert(first.turns > 6 && second.turns > 6, "Simulation must play several turns");
			assertEqual(simulate(label, 7, 2000).hash, first.hash);
			assertEqual(first.hash + " " + second.hash, GOLDEN[label]);
		});
	});
})();
