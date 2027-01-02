class CodeCollision
{
	static LeaderBoard = false;
	static Container = false;
	static InGameOptions = false;
	
	static Rounds = [];
	static CurrentRound = 0;
	
	static StrategySelectors = []; //the inputs, used to verify that the strategy has been selected or not...also used for 'select all/none';
	static CompetingStrategies = []; //these are the strategies that are selected to go head to head for a competition
	static Strategies = []; //these are all the registered stratetgie, not part of the game...
	static StrategyLoader = false;
	static Editor = false;
	
	static IsDemo = false;
	
	//todo: this whole class has gotten really large, too many responsibilities - need to break it up
	
	//bug: when close editor and then stop game... error on hometeam.strategy.name 
	
	static GameTypes =
	{
		'Capture the Flag':'CaptureTheFlag',
		'Crokinole':'Crokinole',
		'Floor is Lava':'FloorIsLava',
		'King of the Hill':'KingOfTheHill',
		'Laser Tag':'LaserTagRealTime',
		'Laser Tag PbP':'LaserTag',
		'Roller Derby':'RollerDerbyRealTime',
		'Roller Derby PbP':'RollerDerby',
		'Soccer':'SoccerRealTime',
		'Soccer PbP':'Soccer',
		'Soccer Chess':'SoccerChess',
		'Soccer SML':'SoccerSML',
		'Sumo':'SumoRealTime',
		'Sumo PbP':'Sumo',
		'Volleyball':'Volleyball',
	};
	static GameType = false;
	static SelectedGameCategories = new Set();
	
	static Initialize({ isDemo, containerId })
	{
		var hostContainer = containerId && document.getElementById(containerId)? document.getElementById(containerId) : document.body;
		
		var gameTypes = CodeCollision.GameTypes;
		CodeCollision.GameTypes = [];
		for(var gameType in gameTypes)
		{
			CodeCollision.RegisterGameType(gameType, gameTypes[gameType]);
		}		
		
		CodeCollision.Container = document.createElement("div");
		CodeCollision.Container.className = 'gameContainer';
		hostContainer.appendChild(CodeCollision.Container);
				
		CodeCollision.LeaderBoard = document.createElement("div");
		CodeCollision.LeaderBoard.className = 'leaderBoard';
		CodeCollision.LeaderBoard.style.display = 'none';
		hostContainer.appendChild(CodeCollision.LeaderBoard);
		
		CodeCollision.InGameOptions = document.createElement("div");
		CodeCollision.InGameOptions.className = 'ingameOptions';
		CodeCollision.InGameOptions.style.display = 'none';
		
		if (isDemo)
		{
			CodeCollision.IsDemo = true;
			CodeCollision.Launch('demo');
			CodeCollision.Editor = { enabled: false };
		} else {
			hostContainer.appendChild(CodeCollision.InGameOptions);
			
			let fullScreenBtn = document.createElement("button");
			fullScreenBtn.textContent = '\u21F1';
			fullScreenBtn.title = 'Toggle full-screen mode';
			fullScreenBtn.onclick = function() { CodeCollision.ToggleFullScreen(true); };
			CodeCollision.InGameOptions.appendChild(fullScreenBtn);
			if (document.addEventListener)
			{
				document.addEventListener('fullscreenchange', function() { CodeCollision.ToggleFullScreen(CodeCollision.GetIsFullScreen());}, false);
				document.addEventListener('mozfullscreenchange', function() { CodeCollision.ToggleFullScreen(CodeCollision.GetIsFullScreen()); }, false);
				document.addEventListener('MSFullscreenChange', function() { CodeCollision.ToggleFullScreen(CodeCollision.GetIsFullScreen()); }, false);
				document.addEventListener('webkitfullscreenchange', function() { CodeCollision.ToggleFullScreen(CodeCollision.GetIsFullScreen()); }, false);
			}
			
			let skipBtn = document.createElement("button");
			skipBtn.textContent = '\u00BB';
			skipBtn.title = 'Skip Match';
			skipBtn.onclick = function() {
				if (confirm("Skip this match?"))
				{
					CodeCollision.SkipMatch(CodeCollision.Game.homeTeam.score!=CodeCollision.Game.awayTeam.score && confirm("Award game to " + (CodeCollision.Game.homeTeam.score>CodeCollision.Game.awayTeam.score ? CodeCollision.Game.homeTeam.strategy.label :  CodeCollision.Game.awayTeam.strategy.label) + "?"));
				}
			};
			CodeCollision.InGameOptions.appendChild(skipBtn);
			
			let stopBtn = document.createElement("button");
			stopBtn.textContent = '\u00D7';
			stopBtn.title = 'End Game';
			stopBtn.onclick = function() {
				if (confirm("End all rounds?"))
				{
					CodeCollision.StopGame();
				}
			};
			CodeCollision.InGameOptions.appendChild(stopBtn);
		
			CodeCollision.StrategyLoader = document.createElement("input");
			CodeCollision.StrategyLoader.type = "file";
			CodeCollision.StrategyLoader.multiple = true;
			CodeCollision.StrategyLoader.id = "strategyFiles";
			CodeCollision.StrategyLoader.accept = ".js";
			CodeCollision.StrategyLoader.style.display = "none";
			CodeCollision.StrategyLoader.addEventListener('change', CodeCollision.LoadStrategies, false);
			CodeCollision.Container.appendChild(CodeCollision.StrategyLoader);
			
			CodeCollision.PresentSplash();
			CodeCollision.Editor = new Editor();
		}
	}
	
	static Launch(game)
	{
		require('js/'+game+'/init.js');
	}
	
	static RegisterGameLoaded({ label, gameType, baseStrategy, playerType, teamType })
	{
		CodeCollision.GameTypes[label].label = label;
		CodeCollision.GameTypes[label].baseStrategy = baseStrategy;
		CodeCollision.GameTypes[label].gameType = gameType;
		CodeCollision.GameTypes[label].playerType = playerType;
		CodeCollision.GameTypes[label].teamType = teamType;
		CodeCollision.GameTypes[label].hasLaunched = true;
		
		if (CodeCollision.IsDemo || CodeCollision.GameType !== CodeCollision.GameTypes[label])
		{
			
		} else {
			CodeCollision.PresentGameOptions();
		}
	}
	
	static RegisterGameType(label, path)
	{
		CodeCollision.GameTypes[label] = { path:path, hasLaunched:false };
	}
	
	static Register(type)
	{
		if (!CodeCollision.GameType)
		{
			return;
		}
		
		if (type.prototype instanceof CodeCollision.GameType.baseStrategy)
		{
			for(let i=0;i<CodeCollision.Strategies.length;i++)
			{
				if (CodeCollision.Strategies[i] == type || type.name.toLowerCase() == CodeCollision.Strategies[i].label.toLowerCase())
				{
					return;
				}
			}
			type.label = type.name;
			CodeCollision.Strategies.push(type);
		}
	}
	
	static Unregister(type)
	{
		const index = CodeCollision.Strategies.indexOf(type);
		if (index > -1) {
		  CodeCollision.Strategies.splice(index, 1);
		}
	}
	
	static Log(msg)
	{
		try {
			if (CodeCollision.Editor && CodeCollision.Editor.enabled)
			{
				CodeCollision.Editor.output(msg);
			}
		} catch (e) { console.log(e); }
	}
	
	static LoadStrategies(e)
	{
		let filesToLoad = 0;
		let filesProcessed = 0;
		let filesAccepted = 0;
		const rejected = [];
		for(let i=0;i<e.target.files.length;i++)
		{
			const file = e.target.files[i];
			if (!file)
			{
				continue;
			}
			var reader = new FileReader();
			reader.onload = function(e)
			{
				try {
					const contents = e.target.result;
					const verdict = StrategyRules.check(contents, CodeCollision.Strategies.map(function(type) { return type.name; }));
					if (!verdict.ok)
					{
						rejected.push(file.name + ": " + verdict.error);
					}
					else
					{
						var script = document.createElement("script");
						script.textContent = 'try {\n' + contents + '\n} catch(e) { console.log("Failed to load file: " + e); }';
						document.body.appendChild(script);
						filesAccepted++;
					}
				} catch(e) { console.log("Failed to load file: " + e); }
				filesProcessed++;
			};
			reader.onerror = function() { rejected.push(file.name + ": could not be read"); filesProcessed++; };
			filesToLoad++;
			reader.readAsText(file);
		}
		
		var loadStrategyTimer = setInterval(function()
		{
			if (filesProcessed==filesToLoad)
			{
				clearInterval(loadStrategyTimer);
				
				if (filesAccepted>0 && CodeCollision.Strategies.length>0)
				{
					if (CodeCollision.Editor.enabled)
					{
						CodeCollision.Editor.refreshStrategySelection(true);
					} else {
						CodeCollision.PresentGameOptions();
					}
				}
				if (rejected.length>0)
				{
					CodeCollision.ReportRejectedStrategies(rejected);
				}
			}
		}, 100);
	}
	
	static ReportRejectedStrategies(rejected)
	{
		const message = "Strategy not loaded.\n" + rejected.join("\n");
		console.log(message);
		alert(message);
	}
	
	static CreateElement(tag, text, className)
	{
		const element = document.createElement(tag);
		element.textContent = text;
		if (className) { element.className = className; }
		return element;
	}
	
	static CreateButton(text, className, onclick)
	{
		const button = CodeCollision.CreateElement('button', text, className);
		button.type = 'button';
		button.onclick = onclick;
		return button;
	}
	
	static CreateActions(...buttons)
	{
		const actions = document.createElement('div');
		actions.className = 'wizardActions';
		actions.append(...buttons);
		return actions;
	}
	
	//clears the container and returns the panel each launch step is drawn into
	static PresentHeader()
	{
		CodeCollision.Container.textContent = '';
		CodeCollision.Container.className = 'gameContainer';
		
		const screen = document.createElement('div');
		screen.className = 'wizard';
		CodeCollision.Container.appendChild(screen);
		
		const img = document.createElement('img');
		img.src = "assets/smalllogo.png";
		img.alt = "";
		screen.appendChild(img);
		return screen;
	}
	
	static PresentSplash()
	{
		const screen = CodeCollision.PresentHeader();
		screen.append(
			CodeCollision.CreateElement('p', 'Code / Collision is a programming game. You write the strategy for a team of players, and the game handles movement, collisions and scoring.', 'lead'),
			CodeCollision.CreateElement('p', 'Every turn, each of your players is told what is happening and answers with an angle and a power. Pick a game, write or load strategies, and watch them compete.', 'lead'),
			CodeCollision.CreateActions(CodeCollision.CreateButton('Next: choose a game', 'nextBtn', function() { CodeCollision.PresentGameList(); }))
		);
	}
	
	static PresentGameList(selected)
	{
		const screen = CodeCollision.PresentHeader();
		CodeCollision.HideLeaderBoard();
		CodeCollision.ShowInGameOptions(false);
		screen.appendChild(CodeCollision.CreateElement('h2', 'Choose a game'));
		
		const grid = document.createElement('div');
		grid.className = 'gameGrid';
		const cards = [];
		for(const label in CodeCollision.GameTypes)
		{
			const card = CodeCollision.CreateButton('', 'gameCard', function() { CodeCollision.PresentGameInfo(label); });
			card.dataset.game = label;
			if (label === selected) { card.setAttribute('aria-current', 'true'); }
			card.append(
				CodeCollision.CreateElement('strong', label),
				CodeCollision.CreateElement('span', GameInfo[CodeCollision.GameTypes[label].path].summary)
			);
			grid.appendChild(card);
			cards.push({ element: card, tags: GameInfo[CodeCollision.GameTypes[label].path].tags });
		}
		screen.appendChild(GameFilters.create(document, cards, CodeCollision.SelectedGameCategories));
		
		//the link lives in the page's HTML, since scripts may not hold web addresses
		const buildOwn = document.getElementById('build-your-own');
		if (buildOwn) { grid.appendChild(buildOwn.content.cloneNode(true)); }
		
		screen.append(grid, CodeCollision.CreateActions(
			CodeCollision.CreateButton('Back to welcome', 'backBtn', function() { CodeCollision.PresentSplash(); })
		));
	}
	
	//the game is only selected on Next
	static PresentGameInfo(label)
	{
		const type = CodeCollision.GameTypes[label];
		const info = GameInfo[type.path];
		const screen = CodeCollision.PresentHeader();
		
		const rules = document.createElement('ul');
		rules.className = 'gameRules';
		info.rules.forEach(function(rule) { rules.appendChild(CodeCollision.CreateElement('li', rule)); });
		
		const next = CodeCollision.CreateButton('Next: choose your ' + label + ' strategy', 'nextBtn', function() {
			//the game's scripts load once; don't allow a second click while they do
			this.disabled = true;
			CodeCollision.GameType = type;
			if (type.hasLaunched)
			{
				CodeCollision.PresentGameOptions();
			} else {
				CodeCollision.Launch(type.path);
			}
		});
		
		screen.append(
			CodeCollision.CreateElement('h2', label, 'gameName'),
			CodeCollision.CreateElement('p', info.description),
			CodeCollision.CreateElement('h3', 'Objective'),
			CodeCollision.CreateElement('p', info.objective),
			CodeCollision.CreateElement('h3', 'Rules'),
			rules,
			CodeCollision.CreateActions(
				CodeCollision.CreateButton('Back to all games', 'backBtn', function() { CodeCollision.PresentGameList(label); }),
				next
			)
		);
	}
	
	static PresentGameOptions()
	{
		CodeCollision.Game = null;
		
		document.title = ("code / collision: " + CodeCollision.GameType.label).toLowerCase();
		const screen = CodeCollision.PresentHeader();
		screen.appendChild(CodeCollision.CreateElement('h2', CodeCollision.GameType.label));
		
		CodeCollision.ShowInGameOptions(false);
		CodeCollision.StrategySelectors = [];
		
		var startBtn = document.createElement('button');
		startBtn.innerText = "Start the " + CodeCollision.GameType.label + " match";
		startBtn.className = "startBtn";
		startBtn.onclick = function()
		{
			var strategies = [];
			for(let i=0;i<CodeCollision.StrategySelectors.length;i++)
			{
				if (CodeCollision.StrategySelectors[i].checked)
				{
					strategies.push(CodeCollision.StrategySelectors[i].strategy);
				}
			}
			if (strategies.length>0)
			{
				CodeCollision.StartGame(strategies.sort(()=>{ return Math.random() - 0.5; }));
			}
		};
		
		if (CodeCollision.Strategies.filter(x => x.prototype instanceof CodeCollision.GameType.baseStrategy).length>0)
		{
			var menuSelection = document.createElement('div');
			menuSelection.className = 'menuSelection';
			screen.appendChild(menuSelection);
			
			let selectAllLabel = document.createElement("label");
			selectAllLabel.className = "optionContainer";
			
			let selectAllSpan = document.createElement("div");
			selectAllSpan.className = "label";
			selectAllSpan.appendChild(CodeCollision.CreateElement('strong', 'Select All'));
			
			let selectAll = document.createElement("input");
			selectAll.type="checkbox";
			selectAll.id='selectAll';
			selectAll.checked = true;
			selectAll.startBtn = startBtn;
			
			selectAllLabel.appendChild(selectAll);			
			selectAllLabel.appendChild(selectAllSpan);
			selectAllLabel.htmlFor = selectAll.id;
			
			menuSelection.appendChild(selectAllLabel);
			selectAll.onchange = function(evt)
			{
				for(let i=0;i<CodeCollision.StrategySelectors.length;i++)
				{
					CodeCollision.StrategySelectors[i].checked = this.checked;
				}
				this.startBtn.disabled = !this.checked;
			};
			
			menuSelection.appendChild(document.createElement('br'));
			
			for(let i=0;i<CodeCollision.Strategies.length;i++)
			{
				if (!(CodeCollision.Strategies[i].prototype instanceof CodeCollision.GameType.baseStrategy))
				{
					continue;
				}
				
				let label = document.createElement("label");
				label.className = "optionContainer";
				
				let span = document.createElement("div");
				span.className = "label";
				span.textContent = CodeCollision.Strategies[i].label;
				
				let input = document.createElement("input");
				input.id = CodeCollision.Strategies[i].label;
				input.value = CodeCollision.Strategies[i].label;
				input.startBtn = startBtn;
				input.selectAll = selectAll;
				input.type = "checkbox";
				input.checked = true;
				input.strategy = CodeCollision.Strategies[i];
				CodeCollision.StrategySelectors.push(input);
				input.onchange = function(evt)
				{
					let allChecked = true;
					let isOneChecked = false;
					for(let j=0;j<CodeCollision.StrategySelectors.length;j++)
					{
						if(CodeCollision.StrategySelectors[j].checked)
						{
							isOneChecked = true;
						} else {
							allChecked = false;
						}
					}
					this.startBtn.disabled = !isOneChecked;
					this.selectAll.checked = allChecked;
				};
				
				label.appendChild(input);			
				label.appendChild(span);
				label.htmlFor = input.id;
				
				menuSelection.appendChild(label);
			}
		}
		
		if (CodeCollision.StrategySelectors.length==0)
		{
			screen.appendChild(CodeCollision.CreateElement('p', 'Create a strategy or load one to start.', 'lead'));
			startBtn.disabled = true;
		} else {
			screen.insertBefore(CodeCollision.CreateElement('p', 'Choose which strategies compete.', 'lead'), menuSelection);
		}
		
		screen.append(
			CodeCollision.CreateActions(
				CodeCollision.CreateButton('Create a new strategy', 'editBtn', function() { CodeCollision.ToggleEditMode(true); }),
				CodeCollision.CreateButton('Load an existing strategy', 'loadBtn', function() { CodeCollision.BrowseLocalFiles(); })
			),
			CodeCollision.CreateActions(
				CodeCollision.CreateButton('Back to ' + CodeCollision.GameType.label + ' rules', 'backBtn', function() { CodeCollision.PresentGameInfo(CodeCollision.GameType.label); }),
				startBtn
			)
		);
	}
	
	static BrowseLocalFiles()
	{
		CodeCollision.StrategyLoader.click();
	}
	
	static ToggleEditMode(enable)
	{
		if (enable)
		{
			CodeCollision.Container.classList.add('gameContainerEditMode');
			CodeCollision.Editor.show();
		} else {
			CodeCollision.Container.classList.remove('gameContainerEditMode');
			CodeCollision.Editor.hide();
		}
	}
	
	static StartGame(strategies)
	{
		CodeCollision.CompetingStrategies = {};
		for(let i=0;i<strategies.length;i++)
		{
			CodeCollision.CompetingStrategies[strategies[i].label] = { label:strategies[i].label, hasCompeted: false, wins: 0 };
		}
		CodeCollision.CurrentRound = -1;
		CodeCollision.Rounds = CodeCollision.RoundRobin(strategies);
		CodeCollision.PresentMatch();
	}
	
	static RoundRobin(items)
	{
		if (items.length==0)
		{
			return [];
		}
		
		var rounds = [];
		for(let i=0;i<items.length;i++)
		{
			for(let j=i+1;j<items.length;j++)
			{
				rounds.push({ a:items[i], b:items[j] });
			}
		}
	return rounds.length==0? [ { a:items[0],  b:items[0] } ] : rounds.sort(()=>{return Math.random() - 0.5;});
	}
	
	static PresentMatch()
	{	
		if(CodeCollision.CurrentRound>=CodeCollision.Rounds.length)
		{
			return;
		}
		CodeCollision.Container.classList.remove('fullScreenGameContainer');
		CodeCollision.ShowInGameOptions(false);
		CodeCollision.PresentLeaderBoard();
		CodeCollision.CurrentRound++;
		let team1 = CodeCollision.Rounds[CodeCollision.CurrentRound].a;
		let team2 = CodeCollision.Rounds[CodeCollision.CurrentRound].b;
		
		CodeCollision.CompetingStrategies[team1.label].hasCompeted = true;
		CodeCollision.CompetingStrategies[team2.label].hasCompeted = true;
		
		CodeCollision.Container.textContent = '';
		if(CodeCollision.Rounds.length>1)
		{
			CodeCollision.Container.appendChild(CodeCollision.CreateElement('h2', 'Round '+(CodeCollision.CurrentRound+1)+' of '+CodeCollision.Rounds.length));
		}
		
		var h1 = document.createElement('h1');
		h1.append(CodeCollision.CreateElement('span', team1.label, 'home'), ' vs. ', CodeCollision.CreateElement('span', team2.label, 'away'));
		CodeCollision.Container.appendChild(h1);
		
		document.title = ("code / collision: " + CodeCollision.GameType.label + " - " + team1.label + " vs. " + team2.label).toLowerCase();
		
		setTimeout(function() { CodeCollision.StartMatch(team1, team2); }, 3000);
	}
	
	static HideLeaderBoard()
	{
		CodeCollision.LeaderBoard.textContent = '';
		CodeCollision.LeaderBoard.style.display = 'none';
	}
	
	static SkipMatch(award)
	{
		CodeCollision.Game.stop();
		CodeCollision.Game.winner = award? (CodeCollision.Game.homeTeam.score>CodeCollision.Game.awayTeam.score ? CodeCollision.Game.homeTeam.strategy : CodeCollision.Game.awayTeam.strategy) : false;
		CodeCollision.FinishMatch();
	}
	
	static StopGame()
	{
		if (CodeCollision.Game!=null)
		{
			CodeCollision.Game.stop();
		}
		CodeCollision.PresentGameOptions();
	}
	
	static PresentLeaderBoard()
	{
		CodeCollision.LeaderBoard.textContent = '';
		var leaders = [];
		for(var strategy in CodeCollision.CompetingStrategies)
		{
			if (CodeCollision.CompetingStrategies[strategy].hasCompeted)
			{
				leaders.push({ label: CodeCollision.CompetingStrategies[strategy].label, wins:CodeCollision.CompetingStrategies[strategy].wins });
			}
		}
		
		CodeCollision.LeaderBoard.appendChild(CodeCollision.CreateElement('h2', 'Leader Board'));
		
		var table = document.createElement('table');
		const header = table.insertRow();
		const strategyHeader = header.insertCell();
		strategyHeader.colSpan = 2;
		strategyHeader.appendChild(CodeCollision.CreateElement('strong', 'Strategy'));
		header.insertCell().appendChild(CodeCollision.CreateElement('strong', 'Wins'));
		CodeCollision.LeaderBoard.appendChild(table);
		
		leaders.sort(function(a,b) { return b.wins - a.wins; });
		for(let i=0;i<leaders.length;i++)
		{
			const oi=i;
			const row = table.insertRow();
			row.insertCell().textContent = i+1;
			const names = [leaders[i].label];
			for(let j=i+1;j<leaders.length;j++)
			{
				if (leaders[j].wins!=leaders[i].wins)
				{
					break;
				}
				names.push(leaders[j].label);
				i++;
			}
			row.insertCell().textContent = names.join(", ");
			row.insertCell().textContent = leaders[oi].wins;
		}
		CodeCollision.LeaderBoard.style.display = leaders.length>0? 'block' : 'none';
	}
	
	static FinishMatch()
	{
		if (CodeCollision.Editor.enabled || CodeCollision.IsDemo)
		{
			CodeCollision.StartMatch(CodeCollision.Editor.testStrategy, CodeCollision.Editor.testStrategy);
			return;
		}
		
		document.title = ("code / collision: " + CodeCollision.GameType.label).toLowerCase();
		
		CodeCollision.ShowInGameOptions(false);
		CodeCollision.Container.className = "gameContainer";
		CodeCollision.Container.textContent = '';
		var h1 = document.createElement('h1');
		let h1Class = CodeCollision.Game.winner && CodeCollision.Game.winner == CodeCollision.Game.homeTeam.strategy? 'home' : 'away';
		if (CodeCollision.Game.winner)
		{
			h1.append(CodeCollision.CreateElement('span', CodeCollision.Game.winner.label, h1Class), ' wins!');
		} else {
			h1.textContent = 'Game ended in draw';
		}
		CodeCollision.Game.stop();
		if (CodeCollision.Game.winner)
		{
			CodeCollision.CompetingStrategies[CodeCollision.Game.winner.label].wins++;
		}
		CodeCollision.Container.appendChild(h1);
		
		CodeCollision.PresentLeaderBoard();
		
		CodeCollision.Game = null;
		if(CodeCollision.CurrentRound+1<CodeCollision.Rounds.length)
		{
			setTimeout(function() { CodeCollision.PresentMatch(); }, 3000);
		} else {
			setTimeout(function() { CodeCollision.PresentGameOptions(); }, 3000);
		}
	}
	
	static GetIsFullScreen()
	{
		return document.fullscreenElement || document.webkitFullscreenElement ||  document.msFullscreenElement;
	}
	
	static ToggleFullScreen(toggle)
	{
		if (CodeCollision.Game)
		{
			CodeCollision.Game.scale = toggle? 1 : 0.5;
			CodeCollision.Game.redraw();
		}
		if (toggle && !document.fullscreenElement && !document.mozFullScreenElement && !document.webkitFullscreenElement && !document.msFullscreenElement)
		{
			if (document.documentElement.requestFullscreen)
			{
				document.documentElement.requestFullscreen();
			}
			else if (document.documentElement.msRequestFullscreen)
			{
				document.documentElement.msRequestFullscreen();
			}
			else if (document.documentElement.mozRequestFullScreen)
			{
				document.documentElement.mozRequestFullScreen();
			}
			else if (document.documentElement.webkitRequestFullscreen)
			{
				document.documentElement.webkitRequestFullscreen(Element.ALLOW_KEYBOARD_INPUT);
			}
		}
		if (toggle)
		{
			CodeCollision.Container.classList.add('fullScreenGameContainer');
		} else {
			CodeCollision.Container.classList.remove('fullScreenGameContainer');
		}
		CodeCollision.ShowInGameOptions(!toggle);
	}
	
	static ShowInGameOptions(toggle)
	{
		CodeCollision.InGameOptions.style.display = toggle? 'block' : 'none';
	}
	
	static StartMatch(team1, team2)
	{
		if (CodeCollision.Game)
		{
			CodeCollision.Game.stop();
		}
		
		CodeCollision.Container.replaceChildren();
		CodeCollision.HideLeaderBoard();
		const fullScreen = CodeCollision.GetIsFullScreen();
		CodeCollision.ShowInGameOptions(!fullScreen && !CodeCollision.Editor.enabled && !CodeCollision.IsDemo);
		if (fullScreen)
		{
			CodeCollision.Container.classList.add('fullScreenGameContainer');
		} else {
			CodeCollision.Container.classList.remove('fullScreenGameContainer');
		}
		
		CodeCollision.Game = new CodeCollision.GameType.gameType({ homeStrategy:team1, awayStrategy:team2, playerType:CodeCollision.GameType.playerType, teamType: CodeCollision.GameType.teamType, isEditMode:CodeCollision.Editor.enabled || CodeCollision.IsDemo });
		CodeCollision.Container.appendChild(CodeCollision.Game.canvas);
		
		setTimeout(function() { CodeCollision.Game.start(); }, CodeCollision.Editor.enabled || CodeCollision.IsDemo? 1 : 1000);
	}
}