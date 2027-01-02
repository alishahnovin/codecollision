class RollerDerbyGame extends Game
{
	static game = CodeCollision.RegisterGameLoaded({ label: 'Roller Derby PbP', gameType: this, baseStrategy: RollerDerbyStrategy, playerType: RollerDerbyPlayer }); //REQUIRED
	
	isReady = false;
	timeout = 180;
	trackColor = "#E4E4E3";
	
	// Grid columns are distances behind the start line; lanes are radii from the core.
	gridColumns = [45, 115, 185];
	gridLanes = { inner: 140, outer: 220 };
	
	// Teams alternate along both columns and lanes.
	initialPositions =
	{
		1:{ home:{column: 0, lane: 'inner'}, away:{column: 0, lane: 'outer'} },
		2:{ home:{column: 1, lane: 'outer'}, away:{column: 1, lane: 'inner'} },
		3:{ home:{column: 2, lane: 'inner'}, away:{column: 2, lane: 'outer'} }
	};
	
	constructor(params)
	{
		super(params);
		this.setSize({ width:1200, height:700, marginX:100, marginY: 100});
		this.field = new RollerDerbyField({ game:this, centerX: this.width/2, centerY: this.height/2,
			coreHalfWidth: 320, coreHalfHeight: 70, innerRadius: 80, outerRadius: 280 });
		
		for(let id in this.initialPositions)
		{
			const home = this.getGridPoint(this.initialPositions[id].home);
			const away = this.getGridPoint(this.initialPositions[id].away);
			this.homeTeam.addPlayer(id, home.x, home.y);
			this.awayTeam.addPlayer(id, away.x, away.y);
		}
		
		this.isReady = true;
		this.redraw();
	}
	
	getGridPoint({ column, lane })
	{
		return this.field.getPoint(-this.gridColumns[column], this.gridLanes[lane]);
	}
	
	// Outlines the wall that sits a given radius away from the field's core.
	traceWall(radius)
	{
		const field = this.field;
		const left = (field.centerX - field.coreHalfWidth)*this.scale;
		const right = (field.centerX + field.coreHalfWidth)*this.scale;
		const top = (field.centerY - field.coreHalfHeight)*this.scale;
		const bottom = (field.centerY + field.coreHalfHeight)*this.scale;
		const r = radius*this.scale;
		
		this.context.moveTo(right, bottom + r);
		this.context.arc(right, bottom, r, Math.PI/2, 0, true);
		this.context.arc(right, top, r, 0, -Math.PI/2, true);
		this.context.arc(left, top, r, -Math.PI/2, -Math.PI, true);
		this.context.arc(left, bottom, r, Math.PI, Math.PI/2, true);
		this.context.closePath();
	}
	
	drawField()
	{
		if(!this.field) { return; }
		const isFullScreen = CodeCollision.GetIsFullScreen();
		this.canvas.style.borderWidth = isFullScreen? '0px' : '25px';
		this.canvas.style.borderRadius = isFullScreen? '0px' : '100px';
		
		const centerX = this.field.centerX * this.scale;
		const walls = [this.field.innerRadius, this.field.outerRadius];
		
		this.context.beginPath();
		walls.forEach(radius => this.traceWall(radius));
		this.context.fillStyle = this.trackColor;
		this.context.fill('evenodd');
		
		this.context.strokeStyle = this.fieldLines;
		this.context.lineWidth = this.strokeWidth*this.scale;
		walls.forEach(radius => {
			this.context.beginPath();
			this.traceWall(radius);
			this.context.stroke();
		});
		
		const lineStart = this.field.getPoint(0, this.field.innerRadius);
		const lineEnd = this.field.getPoint(0, this.field.outerRadius);
		this.context.save();
		this.context.setLineDash([16*this.scale, 10*this.scale]);
		this.context.beginPath();
		this.context.moveTo(lineStart.x*this.scale, lineStart.y*this.scale);
		this.context.lineTo(lineEnd.x*this.scale, lineEnd.y*this.scale);
		this.context.stroke();
		this.context.restore();
		
		const labelY = (this.marginY - 30)*this.scale;
		this.setInfoLabelPositions(
		{
			homeLabelPosition:{x:this.marginX*this.scale, y:labelY, align:'left'},
			awayLabelPosition:{x:(this.width - this.marginX)*this.scale, y:labelY, align:'right'},
			timeLabelPosition:{x:centerX, y:labelY}
		});
	}
	
	checkGameConditions()
	{
		if(!this.isReady) { return; }
		
		this.players.forEach(player => player.trackProgress());
		const finisher = this.players
			.filter(player => player.progress >= 1)
			.sort((a, b) => b.progress - a.progress)[0];
		
		if (!finisher && !this.timer.hasTimedOut) { return; }
		
		if (finisher) { finisher.team.score = 1; }
		this.stop();
		this.winner = finisher? finisher.team.strategy : false;
		CodeCollision.FinishMatch();
	}
}
