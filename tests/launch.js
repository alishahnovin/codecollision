// Game descriptions and the classic launch steps: splash, games, rules, strategies.
test("Registering a dependency does not open its selected game's options prematurely", function() {
	var saved = {
		IsDemo: CodeCollision.IsDemo, GameType: CodeCollision.GameType,
		PresentGameOptions: CodeCollision.PresentGameOptions
	};
	var calls = 0;
	try
	{
		CodeCollision.IsDemo = false;
		CodeCollision.GameType = CodeCollision.GameTypes["Soccer"];
		CodeCollision.PresentGameOptions = function() { calls++; };
		CodeCollision.RegisterGameLoaded({ label: "Soccer PbP", gameType: SoccerGame,
			baseStrategy: SoccerStrategy, playerType: SoccerPlayer, teamType: SoccerTeam });
		assertEqual(calls, 0);
		CodeCollision.RegisterGameLoaded({ label: "Soccer", gameType: SoccerRealTimeGame,
			baseStrategy: SoccerStrategy, playerType: SoccerPlayer, teamType: SoccerTeam });
		assertEqual(calls, 1);
	}
	finally { Object.assign(CodeCollision, saved); }
});

test("Every game explains itself and lists its real player IDs", function() {
	var labels = Object.keys(CodeCollision.GameTypes);
	assertEqual(Object.keys(GameInfo).length, labels.length);
	labels.forEach(function(label) {
		var type = CodeCollision.GameTypes[label];
		var info = GameInfo[type.path];
		assert(info, "No GameInfo for " + label);
		assertEqual(info.name, label);
		[info.summary, info.description, info.objective].concat(info.rules).forEach(function(text) {
			assert(typeof text === "string" && text.trim(), "Empty text for " + label);
		});
		assert(info.rules.length > 0, label);
		var ids = createGame(type.gameType).homeTeam.players.map(function(player) { return String(player.id); });
		assertEqual(info.players.split(", ").sort(), ids.sort(), label);
	});
});

test("The classic launcher walks from splash to games, rules and strategies", async function() {
	await Promise.all(pendingTests.slice());
	var saved = {
		Container: CodeCollision.Container, LeaderBoard: CodeCollision.LeaderBoard,
		InGameOptions: CodeCollision.InGameOptions, Strategies: CodeCollision.Strategies,
		GameType: CodeCollision.GameType, Game: CodeCollision.Game,
		Launch: CodeCollision.Launch, title: document.title
	};
	try
	{
		CodeCollision.Container = document.createElement("div");
		CodeCollision.LeaderBoard = document.createElement("div");
		CodeCollision.InGameOptions = document.createElement("div");
		CodeCollision.Strategies = [];
		CodeCollision.GameType = false;
		var container = CodeCollision.Container;
		var press = function(selector) { container.querySelector(selector).click(); };
		var heading = function() { return container.querySelector("h2").textContent; };

		CodeCollision.PresentSplash();
		assert(container.textContent.indexOf("programming game") !== -1);
		press(".nextBtn");
		assertEqual(container.querySelectorAll(".gameCard").length, Object.keys(CodeCollision.GameTypes).length);
		var template = document.createElement("template");
		template.id = "build-your-own";
		template.innerHTML = '<a class="buildCard">Or build your own...</a>';
		document.body.appendChild(template);
		CodeCollision.PresentGameList();
		template.remove();
		assert(container.querySelector(".gameGrid").lastElementChild.matches("a.buildCard"), "The build tile follows the games");
		var card = function(name) { return container.querySelector('.gameCard[data-game="' + name + '"]'); };
		var text = function(selector) { return container.querySelector(selector).textContent; };
		card("Sumo").click();
		assertEqual(heading(), "Sumo");
		assertEqual(container.querySelectorAll(".gameRules li").length, GameInfo.SumoRealTime.rules.length);
		assert(container.textContent.indexOf(GameInfo.SumoRealTime.objective) !== -1);
		assertEqual(text(".backBtn"), "Back to all games");
		assertEqual(text(".nextBtn"), "Next: choose your Sumo strategy");
		assertEqual(CodeCollision.GameType, false, "Reading the rules does not select the game");

		press(".nextBtn");
		assert(CodeCollision.GameType === CodeCollision.GameTypes["Sumo"]);
		assert(container.querySelector(".startBtn").disabled, "Nothing to start yet");
		assert(container.querySelector(".editBtn") && container.querySelector(".loadBtn"));
		assertEqual(text(".backBtn"), "Back to Sumo rules");
		press(".backBtn");
		assert(container.querySelector(".gameRules"));
		press(".backBtn");
		assertEqual(card("Sumo").getAttribute("aria-current"), "true", "The choice is remembered");
		press(".backBtn");
		assert(container.textContent.indexOf("programming game") !== -1);

		// A game whose scripts are not loaded yet is launched once.
		var launched = [];
		CodeCollision.Launch = function(path) { launched.push(path); };
		CodeCollision.GameTypes["Unloaded"] = { path: "Sumo", hasLaunched: false };
		CodeCollision.PresentGameInfo("Unloaded");
		press(".nextBtn");
		press(".nextBtn");
		assertEqual(launched, ["Sumo"]);
	}
	finally
	{
		delete CodeCollision.GameTypes["Unloaded"];
		Object.assign(CodeCollision, {
			Container: saved.Container, LeaderBoard: saved.LeaderBoard, InGameOptions: saved.InGameOptions,
			Strategies: saved.Strategies, GameType: saved.GameType, Game: saved.Game, Launch: saved.Launch
		});
		document.title = saved.title;
	}
});
