class CrokinoleGame extends Game
{
	static game = CodeCollision.RegisterGameLoaded({ label: 'Crokinole', gameType: this, baseStrategy: CrokinoleStrategy, playerType: CrokinolePlayer }); //REQUIRED
	
	isReady = false;
	timeout = 90;
	// A full-power shot covers half the distance from the opening edge to the hole.
	drag = 1.065;
	boardRadius = 350;
	gutterWidth = 50;
	holeRadius = 28;
	// A piece moving faster than this skips over the hole.
	maxSinkSpeed = 3;
	pegRadius = 8;
	pegRingRadius = 115;
	pieceRadius = 20;
	piecesPerTeam = 5;
	
	constructor(params) 
	{
		super(params);
		this.setSize({ width:700, height:700, marginX:200, marginY: 200});
		this.field = new CircularField({ game:this, centerX: this.width/2, centerY: this.height/2, radius: this.boardRadius, isWalled:false });
		
		this.pegs = [];
		for(let i=0;i<8;i++)
		{
			this.pegs.push(Object.assign(this.pointAt(22.5 + i * 45, this.pegRingRadius), { radius: this.pegRadius }));
		}
		
		// Pieces alternate around the edge, and each away piece sits opposite its home counterpart.
		let spacing = 360 / this.piecesPerTeam;
		let edge = this.boardRadius - this.pieceRadius;
		for(let i=0;i<this.piecesPerTeam;i++)
		{
			let home = this.pointAt(180 + i * spacing, edge);
			let away = this.pointAt(i * spacing, edge);
			this.homeTeam.addPlayer(String(i + 1), home.x, home.y);
			this.awayTeam.addPlayer(String(i + 1), away.x, away.y);
		}
		this.roster = this.players.slice();
		
		this.isReady = true;
		this.redraw();
	}
	
	pointAt(degrees, distance)
	{
		let radians = degrees * Math.PI / 180;
		return {
			x: this.field.centerX + distance * Math.cos(radians),
			y: this.field.centerY + distance * Math.sin(radians)
		};
	}
	
	// Puts every sunk and guttered piece back on the board.
	reset()
	{
		this.players = this.roster.slice();
		this.objects = this.roster.slice();
		[this.homeTeam, this.awayTeam].forEach((team) => {
			team.players = this.roster.filter((piece) => piece.team === team);
			team.score = 0;
		});
		super.reset();
	}
	
	checkCollisions()
	{
		for(let i=0;i<this.objects.length;i++)
		{
			for(let j=i+1;j<this.objects.length;j++)
			{
				this.objects[i].objectCollision(this.objects[j]);
			}
		}
		this.objects.forEach((piece) => this.pegCollision(piece));
	}
	
	// Pegs never move, so a piece simply rebounds off them.
	pegCollision(piece)
	{
		this.pegs.forEach((peg) => {
			let distance = Math.hypot(piece.x - peg.x, piece.y - peg.y);
			let reach = piece.radius + peg.radius;
			if (distance >= reach || distance === 0) { return; }
			
			let nx = (piece.x - peg.x) / distance;
			let ny = (piece.y - peg.y) / distance;
			piece.x = peg.x + nx * reach;
			piece.y = peg.y + ny * reach;
			
			let approach = piece.vx * nx + piece.vy * ny;
			if (approach < 0)
			{
				piece.vx -= 2 * approach * nx;
				piece.vy -= 2 * approach * ny;
			}
		});
	}
	
	remove(piece)
	{
		piece.team.players = piece.team.players.filter((other) => other !== piece);
		this.players = this.players.filter((other) => other !== piece);
		this.objects = this.objects.filter((other) => other !== piece);
	}
	
	checkGameConditions()
	{
		if(!this.isReady) { return; }
		
		this.players.forEach((piece) => {
			let distance = Math.hypot(piece.x - this.field.centerX, piece.y - this.field.centerY);
			if (distance > this.field.radius)
			{
				this.remove(piece);
			}
			else if (distance < this.holeRadius && Math.hypot(piece.vx, piece.vy) <= this.maxSinkSpeed)
			{
				piece.team.score++;
				this.remove(piece);
			}
		});
		
		let home = this.homeTeam.score;
		let away = this.awayTeam.score;
		let homeLeft = this.homeTeam.players.length;
		let awayLeft = this.awayTeam.players.length;
		let decided = (homeLeft === 0 && awayLeft === 0) || home > away + awayLeft || away > home + homeLeft;
		if (decided || this.timer.hasTimedOut)
		{
			this.stop();
			this.winner = home === away? false : (home > away? this.homeTeam.strategy : this.awayTeam.strategy);
			this.redraw();
			CodeCollision.FinishMatch();
		}
	}
	
	drawCircle(point, radius, color)
	{
		this.context.beginPath();
		this.context.arc(point.x * this.scale, point.y * this.scale, radius * this.scale, 0, 2 * Math.PI);
		this.context.fillStyle = color;
		this.context.fill();
	}
	
	drawRing(radius, width, color)
	{
		this.context.beginPath();
		this.context.arc(this.field.centerX * this.scale, this.field.centerY * this.scale, radius * this.scale, 0, 2 * Math.PI);
		this.context.lineWidth = width * this.scale;
		this.context.strokeStyle = color;
		this.context.stroke();
	}
	
	drawField()
	{
		if(!this.isReady) { return; }
		this.canvas.style.borderWidth = '0px';
		
		let center = { x: this.field.centerX, y: this.field.centerY };
		let outer = this.field.radius + this.gutterWidth;
		this.drawRing(this.field.radius + this.gutterWidth / 2, this.gutterWidth, "#D4D4D4");
		this.drawRing(this.pegRingRadius, 2, "#E4E4E4");
		this.drawCircle(center, this.holeRadius, this.fieldLines);
		this.pegs.forEach((peg) => this.drawCircle(peg, peg.radius, this.fieldLines));
		
		let left = (center.x - outer) * this.scale;
		let right = (center.x + outer) * this.scale;
		let top = (center.y - outer) * this.scale;
		let bottom = (center.y + outer) * this.scale;
		this.setInfoLabelPositions(
		{
			homeLabelPosition:{x:left,y:top + 30*this.scale},
			awayLabelPosition:{x:right,y:top + 30*this.scale},
			timeLabelPosition:{x:center.x*this.scale,y:top - 20*this.scale}
		});
		
		this.context.font = Math.round(30*this.scale) + "px Didact Gothic";
		[[this.homeTeam, left, 'left'], [this.awayTeam, right, 'right']].forEach(([team, x, align]) => {
			this.context.textAlign = align;
			this.context.fillStyle = team.color;
			this.context.fillText("sunk: " + team.score, x, bottom);
		});
	};
}
