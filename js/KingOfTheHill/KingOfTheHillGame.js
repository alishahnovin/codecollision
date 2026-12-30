class KingOfTheHillGame extends Game
{
	static game = CodeCollision.RegisterGameLoaded({ label: 'King of the Hill', gameType: this, baseStrategy: KingOfTheHillStrategy, playerType: KingOfTheHillPlayer }); //REQUIRED
	
	isReady = false;
	timeout = 90;
	// The match timer ticks every 10ms, including during the pause between rounds.
	ticksPerSecond = 100;
	contacts = new Set();
	
	initialPositions =
	{
		'-1':{ home:{x: 1/4, y:1/3}, away:{x: 3/4, y:1/3} },
		'0':{ home:{x: 1/3, y:1/2}, away:{x: 2/3, y:1/2} },
		'1':{ home:{x: 1/4, y:2/3}, away:{x: 3/4, y:2/3} }
	};
	
	constructor(params) 
	{
		super(params);
		this.setSize({ width:1200, height:700, marginX:200, marginY: 200});
		this.field = new RectangularField({ game:this, x:this.marginX, y:this.marginY, width:this.width - (this.marginX*2), height:this.height - (this.marginY*2), isWalled:true });
		
		for(let key in this.initialPositions)
		{
			this.homeTeam.addPlayer(key, this.width * this.initialPositions[key].home.x, this.height * this.initialPositions[key].home.y);
			this.awayTeam.addPlayer(key, this.width * this.initialPositions[key].away.x, this.height * this.initialPositions[key].away.y);
		}
		
		this.crown = new KingOfTheHillCrown({ game: this, x: this.width/2, y: this.height/2, color: "#E4B900" });
		this.resetClocks();
		
		this.isReady = true;
		this.redraw();
	}
	
	resetClocks()
	{
		[this.homeTeam, this.awayTeam].forEach(function(team) {
			team.heldTicks = 0;
			team.score = 0; // seconds wearing the crown
		});
	}
	
	reset()
	{
		this.contacts.clear();
		this.crown.reset();
		this.resetClocks();
		super.reset();
	}
	
	crownPlayer(player)
	{
		this.crown.holder = player;
		this.syncCrown();
	}
	
	syncCrown()
	{
		let crown = this.crown;
		crown.x = crown.holder? crown.holder.x : crown.initialX;
		crown.y = crown.holder? crown.holder.y : crown.initialY;
	}
	
	// Picks fairly between players who qualify at exactly the same moment.
	pickOne(players)
	{
		return players.length > 1? players[Math.floor(Math.random() * players.length)] : players[0];
	}
	
	checkCollisions()
	{
		let touching = new Set();
		let challengers = [];
		let king = this.crown.holder;
		for(let i=0;i<this.objects.length;i++)
		{
			let first = this.objects[i];
			for(let j=i+1;j<this.objects.length;j++)
			{
				let second = this.objects[j];
				if (Math.hypot(first.x - second.x, first.y - second.y) < first.radius + second.radius)
				{
					let key = i + ':' + j;
					touching.add(key);
					if (!this.contacts.has(key) && (first === king || second === king))
					{
						challengers.push(first === king? second : first);
					}
				}
				first.objectCollision(second);
			}
			first.boundaryCollision();
		}
		this.contacts = touching;
		if (challengers.length)
		{
			this.crownPlayer(this.pickOne(challengers));
		}
		this.syncCrown();
	}
	
	// Claims the unclaimed crown for whoever is touching it.
	claimCrown()
	{
		let crown = this.crown;
		if (crown.holder) { return; }
		let reach = (player) => Math.hypot(player.x - crown.x, player.y - crown.y);
		let touching = this.players.filter((player) => reach(player) < player.radius + crown.radius);
		if (!touching.length) { return; }
		let closest = Math.min(...touching.map(reach));
		this.crownPlayer(this.pickOne(touching.filter((player) => reach(player) - closest < 1e-6)));
	}
	
	checkGameConditions()
	{
		if(!this.isReady) { return; }
		
		if (this.timer.hasTimedOut)
		{
			let home = this.homeTeam.heldTicks;
			let away = this.awayTeam.heldTicks;
			this.winner = home === away? false : (home > away? this.homeTeam.strategy : this.awayTeam.strategy);
			CodeCollision.FinishMatch();
			return;
		}
		
		this.claimCrown();
	}
	
	tick()
	{
		let betweenRounds = this.paused;
		super.tick();
		if (!this.isReady || this.timer.hasTimedOut || !this.crown.holder) { return; }
		
		let team = this.crown.holder.team;
		team.heldTicks++;
		team.score = team.heldTicks / this.ticksPerSecond;
		// Repaint only the clocks, so the direction arrows stay on screen.
		if (betweenRounds) { this.drawClocks(); }
	}
	
	drawClocks()
	{
		let width = 170*this.scale;
		let height = 50*this.scale;
		this.context.font = Math.round(40*this.scale) + "px Didact Gothic";
		this.clockPositions.forEach(({ team, x, y, align }) => {
			this.context.clearRect(align === 'left'? x : x - width, y - 40*this.scale, width, height);
			this.context.textAlign = align;
			this.context.fillStyle = team.color;
			this.context.fillText(this.formatTime(team.score), x, y);
		});
	}
	
	formatTime(seconds)
	{
		let tenths = Math.floor(seconds * 10);
		let pad = (value) => String(value).padStart(2, '0');
		return pad(Math.floor(tenths / 600)) + ":" + pad(Math.floor(tenths / 10) % 60) + "." + (tenths % 10);
	}
	
	redraw(clear=true)
	{
		// The base constructor draws before the crown exists.
		if (!this.crown) { super.redraw(clear); return; }
		if (clear)
		{
			this.context.clearRect(0, 0, this.canvas.width, this.canvas.height);
			this.canvas.width = this.width * this.scale;
			this.canvas.height = this.height * this.scale;
			this.context.clearRect(0, 0, this.canvas.width, this.canvas.height);
		}
		
		this.drawField();
		if (!this.crown.holder)
		{
			this.crown.draw(this.context, this.crown.x * this.scale, this.crown.y * this.scale, this.crown.radius * 2 * this.scale);
		}
		this.players.forEach((player) => this.drawPlayer(player));
		this.drawInfoLabels();
	}
	
	// The king is an outline with the crown inside; everyone else is solid.
	drawPlayer(player)
	{
		let x = player.x * this.scale;
		let y = player.y * this.scale;
		let radius = player.radius * this.scale;
		
		this.context.beginPath();
		if (this.crown.holder === player)
		{
			this.context.lineWidth = 4 * this.scale;
			this.context.strokeStyle = player.color;
			this.context.arc(x, y, radius - this.context.lineWidth / 2, 0, 2 * Math.PI);
			this.context.stroke();
			this.crown.draw(this.context, x, y, radius * 1.2);
			return;
		}
		
		this.context.fillStyle = player.color;
		this.context.arc(x, y, radius, 0, 2 * Math.PI);
		this.context.fill();
	}
	
	drawField()
	{
		if(!this.isReady) { return; }
		const isFullScreen = CodeCollision.GetIsFullScreen();
		this.canvas.style.borderWidth = isFullScreen? '0px' : '25px';
		this.canvas.style.borderRadius = isFullScreen? '0px' : '100px';
		
		this.context.strokeStyle = this.fieldLines;
		this.context.lineCap = 'round';
		this.context.lineWidth = Math.min(this.strokeWidth*this.scale);
		
		var x1 = this.field.x*this.scale+this.context.lineWidth/2;
		var y1 = this.field.y*this.scale+this.context.lineWidth/2;
		var x2 = this.field.width*this.scale-this.context.lineWidth + x1;
		var y2 = this.field.height*this.scale-this.context.lineWidth + y1;
		
		this.context.beginPath();
		this.context.rect(x1,y1,x2-x1, y2-y1);
		this.context.stroke();
		
		let labelMargin = 25*this.scale;
		this.setInfoLabelPositions(
		{
			homeLabelPosition:{x:x1,y:y1 - labelMargin},
			awayLabelPosition:{x:x2,y:y1 - labelMargin},
			timeLabelPosition:{x:this.canvas.width/2,y:y1 - labelMargin}
		});
		
		this.clockPositions =
		[
			{ team:this.homeTeam, x:x1, y:y2 + 55*this.scale, align:'left' },
			{ team:this.awayTeam, x:x2, y:y2 + 55*this.scale, align:'right' }
		];
		this.drawClocks();
	};
}
