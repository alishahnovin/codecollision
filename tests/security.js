// Security and fairness guardrails: strategy rules, XSS safety and result sanitizing.
// Loaded last: each test waits for every earlier async test so none share mutated globals.
(function() {
	function isolated(name, run)
	{
		test(name, async function() {
			await Promise.all(pendingTests.slice());
			await run();
		});
	}

	function wrap(body, base)
	{
		return "class Sample extends " + (base || "SoccerStrategy") + " {\n" +
			"\tstatic strategy = CodeCollision.Register(this);\n" + body + "\n}";
	}

	function returning(statement)
	{
		return wrap("execute(state) { " + statement + " return { angle: 0, power: 0 }; }");
	}

	isolated("Strategy rules accept ordinary strategy code", function() {
		[
			returning("var a = (state.x) / 2 / Math.PI; if (a) { a = a / 2; }"),
			returning("const best = state.otherTeam.map(Number).filter(Boolean).sort((a, b) => a - b)[0];"),
			returning("const text = 'window fetch constructor \\' /'; // document.location\n"),
			returning("const open = state.teamMates.length; let far = open / 2; far++;"),
			returning("this.turns = (this.turns || 0) + 1; const id = state.id; const spot = [state.position][0];"),
			wrap("helper(a) { return a * 2; }\n execute() { return { angle: this.helper(1), power: 5 }; }"),
			"/* header */\r\n" + returning("").replace(/\n/g, "\r\n") + "\r\n// trailing comment"
		].forEach(function(source) {
			assertEqual(StrategyRules.check(source).error, "", source);
		});
	});

	isolated("Strategy rules reject code that reaches outside the strategy", function() {
		[
			returning("window.x = 1;"),
			returning("document.title = 'x';"),
			returning("fetch('https://example.com');"),
			returning("new Image().src = 'https://example.com';"),
			returning("localStorage.clear();"),
			returning("setTimeout(() => 0, 1);"),
			returning("import('x');"),
			returning("eval('1');"),
			returning("Function('return 1')();"),
			returning("(() => 0).constructor('return 1')();"),
			returning("this.__proto__.execute = null;"),
			returning("this['constructor']('x');"),
			returning("SoccerStrategy.prototype.execute = null;"),
			returning("CodeCollision.Game.homeTeam.score = 3;"),
			returning("const engine = CodeCollision;"),
			returning("Game.score = 3;"),
			returning("GameFilters.create();"),
			returning("Math.random = () => 0;"),
			returning("Math.PI++;"),
			returning("delete Math.abs;"),
			returning("const m = Math; m.random = () => 0;"),
			returning("Object.assign(Math, {});"),
			returning("Object.defineProperty(Math, 'x', {});"),
			returning("alert(1);"),
			returning("open('https://example.com');"),
			returning("const a = `text`;"),
			returning("const a = /'/; fetch(1); const b = '';"),
			returning("if (state) /\"/.test(state); fetch(1) //\""),
			returning("<!-- /*\n fetch(1) //*/"),
			returning("\\u0077indow.x = 1;"),
			wrap("static { fetch(1); }"),
			wrap("static label = '<img src=x>';"),
			wrap("static execute() {}"),
			"class Sample extends SoccerStrategy { execute() {} }",
			returning("") + "\nfetch('x');",
			"fetch('x');\n" + returning(""),
			returning("") + "\nclass Other extends SoccerStrategy {}",
			"} catch (e) {} fetch(1); try {",
			wrap("", "Game"),
			wrap("", "Object"),
			returning("").replace("class Sample", "class Math"),
			"class X extends SoccerStrategy {} alert(1); class Y extends SoccerStrategy {}"
		].forEach(function(source) {
			assert(!StrategyRules.check(source).ok, "Should be rejected: " + source);
		});
	});

	isolated("Loaded strategies and every editor starter pass the strategy rules", function() {
		var known = CodeCollision.Strategies.concat([justKeepSkating]);
		known.forEach(function(type) {
			assertEqual(StrategyRules.check(type.toString(), known.map(function(base) { return base.name; })).error, "", type.name);
		});
		Object.keys(CodeCollision.GameTypes).forEach(function(label) {
			var base = CodeCollision.GameTypes[label].baseStrategy;
			var starter = "class Starter extends " + base.name + " {\nstatic strategy = CodeCollision.Register(this);\n\n" +
				(new base()).execute.toString() + "\n}";
			assertEqual(StrategyRules.check(starter).error, "", label);
		});
	});

	isolated("Non-finite or non-numeric strategy results cannot enter the physics", function() {
		[
			{ angle: NaN, power: 100 }, { angle: 0, power: Infinity }, { angle: "90", power: 100 },
			{ angle: 0, power: "100" }, { angle: Infinity, power: NaN }, {}
		].forEach(function(result) {
			var safe = Strategy.Sanitize(result);
			assert(Number.isFinite(safe.angle) && Number.isFinite(safe.power), JSON.stringify(safe));
		});
		assertEqual(Strategy.Sanitize({ angle: -450, power: 1000 }), { angle: -450, power: 1000 });

		var previousType = CodeCollision.GameType;
		var previousGame = CodeCollision.Game;
		try
		{
			Object.keys(CodeCollision.GameTypes).forEach(function(label) {
				var info = CodeCollision.GameTypes[label];
				CodeCollision.GameType = info;
				var Broken = class extends info.baseStrategy { execute() { return { angle: NaN, power: Infinity }; } };
				Broken.label = "Broken";
				var game = new info.gameType({ homeStrategy: Broken, awayStrategy: Broken,
					playerType: info.playerType, teamType: info.teamType, isEditMode: true });
				CodeCollision.Game = game;
				game.timer = new Timer({ duration: -1, game: game });
				game.players.forEach(function(player) {
					player.setDirection();
					assert(Number.isFinite(player.vx) && Number.isFinite(player.vy), label);
				});
			});
		}
		finally
		{
			CodeCollision.GameType = previousType;
			CodeCollision.Game = previousGame;
		}
	});

	isolated("Soccer SML accepts only the three published player sizes", function() {
		var previousType = CodeCollision.GameType;
		try
		{
			var info = CodeCollision.GameTypes["Soccer SML"];
			CodeCollision.GameType = info;
			[[SMALL, SMALL], [LARGE, LARGE], [1, MEDIUM], [500, MEDIUM], ["40", MEDIUM]].forEach(function(sizes) {
				var Sized = class extends info.baseStrategy { execute() { this.size = sizes[0]; return { angle: 0, power: 0 }; } };
				Sized.label = "Sized";
				var game = new info.gameType({ homeStrategy: Sized, awayStrategy: Sized,
					playerType: info.playerType, teamType: info.teamType, isEditMode: true });
				assert(game.players.every(function(player) { return player.radius === sizes[1]; }), "size " + sizes[0]);
			});
		}
		finally { CodeCollision.GameType = previousType; }
	});

	isolated("Strategy names and console messages are rendered as text, never as HTML", function() {
		var markup = "<img src=x onerror=\"window.xssRan=true\">";
		var saved = {
			Container: CodeCollision.Container, LeaderBoard: CodeCollision.LeaderBoard,
			InGameOptions: CodeCollision.InGameOptions, Strategies: CodeCollision.Strategies,
			Competing: CodeCollision.CompetingStrategies, Rounds: CodeCollision.Rounds,
			Round: CodeCollision.CurrentRound, GameType: CodeCollision.GameType,
			Game: CodeCollision.Game, title: document.title
		};
		var originalSetTimeout = window.setTimeout;
		try
		{
			window.setTimeout = function() {};
			var Named = class extends SoccerStrategy {};
			Named.label = markup;
			CodeCollision.GameType = CodeCollision.GameTypes["Soccer"];
			CodeCollision.Container = document.createElement("div");
			CodeCollision.LeaderBoard = document.createElement("div");
			CodeCollision.InGameOptions = document.createElement("div");
			CodeCollision.Strategies = [Named];

			CodeCollision.PresentGameOptions();
			assertEqual(CodeCollision.Container.querySelectorAll("img").length, 1, "Only the logo");
			assert(CodeCollision.Container.textContent.indexOf(markup) !== -1);

			CodeCollision.CompetingStrategies = {};
			CodeCollision.CompetingStrategies[markup] = { label: markup, hasCompeted: true, wins: 2 };
			CodeCollision.Rounds = [{ a: Named, b: Named }, { a: Named, b: Named }];
			CodeCollision.CurrentRound = -1;
			CodeCollision.PresentMatch();
			assertEqual(CodeCollision.Container.querySelector("h1 .home").textContent, markup);
			assertEqual(CodeCollision.Container.querySelectorAll("img").length, 0);
			assertEqual(CodeCollision.LeaderBoard.querySelectorAll("img").length, 0);
			assertEqual(CodeCollision.LeaderBoard.querySelectorAll("tr")[1].textContent, "1" + markup + "2");

			var editor = Object.create(Editor.prototype);
			editor.console = document.createElement("div");
			editor.lastMessage = "";
			editor.output(markup);
			editor.output(markup);
			assertEqual(editor.console.querySelectorAll("img").length, 0);
			assert(editor.console.textContent.indexOf(markup) !== -1);
		}
		finally
		{
			window.setTimeout = originalSetTimeout;
			CodeCollision.Container = saved.Container;
			CodeCollision.LeaderBoard = saved.LeaderBoard;
			CodeCollision.InGameOptions = saved.InGameOptions;
			CodeCollision.Strategies = saved.Strategies;
			CodeCollision.CompetingStrategies = saved.Competing;
			CodeCollision.Rounds = saved.Rounds;
			CodeCollision.CurrentRound = saved.Round;
			CodeCollision.GameType = saved.GameType;
			CodeCollision.Game = saved.Game;
			document.title = saved.title;
		}
	});

	isolated("The file loader refuses a strategy that breaks the rules and never runs it", async function() {
		var originalReport = CodeCollision.ReportRejectedStrategies;
		window.strategyRan = false;
		try
		{
			var reported = await new Promise(function(resolve, reject) {
				CodeCollision.ReportRejectedStrategies = resolve;
				setTimeout(function() { reject(new Error("Loader did not report")); }, 3000);
				var file = new File([returning("") + "\nwindow.strategyRan = true;"], "Cheat.js");
				CodeCollision.LoadStrategies({ target: { files: [file] } });
			});
			assertEqual(reported.length, 1);
			assert(reported[0].indexOf("Cheat.js:") === 0, reported[0]);
			assertEqual(window.strategyRan, false);
		}
		finally
		{
			CodeCollision.ReportRejectedStrategies = originalReport;
			delete window.strategyRan;
		}
	});

	isolated("The built-in editor reports rule and syntax errors without running a match", function() {
		var originalStart = CodeCollision.StartMatch;
		var previousType = CodeCollision.GameType;
		var matches = 0;
		try
		{
			CodeCollision.GameType = CodeCollision.GameTypes["Soccer"];
			CodeCollision.StartMatch = function() { matches++; };
			var messages = [];
			var editor = Object.create(Editor.prototype);
			editor.editor = new CodeArea("test-editor");
			editor.strategyNameInput = { value: "Draft" };
			editor.strategies = [];
			editor.editsCount = 0;
			editor.output = function(message) { messages.push(message); };

			editor.editor.setValue("execute() { window.x = 1; }");
			editor.runStrategyTest();
			assert(messages[messages.length - 1].message.indexOf("window") !== -1);

			window.expectingScriptError = true;
			editor.editor.setValue("execute() {\n return 1 + ;\n}");
			editor.runStrategyTest();
			assert(/\(line 2\)$/.test(messages[messages.length - 1].message), messages[messages.length - 1].message);
			assertEqual(matches, 0);
		}
		finally
		{
			window.expectingScriptError = false;
			CodeCollision.StartMatch = originalStart;
			CodeCollision.GameType = previousType;
			document.querySelectorAll("body > script:not([src])").forEach(function(script) {
				if (script.textContent.indexOf("class Draft") === 0) { script.remove(); }
			});
		}
	});
})();
