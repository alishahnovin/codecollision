class CaptureTheFlagGame extends Game
{
	static game = CodeCollision.RegisterGameLoaded({ label: 'Capture the Flag', gameType: this, baseStrategy: CaptureTheFlagStrategy, playerType: CaptureTheFlagPlayer, teamType: CaptureTheFlagTeam }); //REQUIRED
	
	maxScore = 3;
	scoreMarkerRadius = 15;
	isReady = false;
	timeout = 90;
	captureRounds = 3;
	flagInset = 15;
	endZoneWidth = MEDIUM * 2; // one player wide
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
		
		this.homeTeam.flag = new CaptureTheFlagFlag({ game: this, x: 0, y: this.height/2, color: this.homeTeam.color });
		this.awayTeam.flag = new CaptureTheFlagFlag({ game: this, x: 0, y: this.height/2, color: this.awayTeam.color, isMirrored: true });
		this.homeTeam.flag.x = this.homeTeam.flag.initialX = this.field.x + this.flagInset;
		this.awayTeam.flag.x = this.awayTeam.flag.initialX = this.field.x + this.field.width - this.flagInset;
		
		this.isReady = true;
		this.redraw();
	}
	
	get centerLine()
	{
		return this.field.x + this.field.width / 2;
	}
	
	// True once the player's center is inside the end zone at its own end.
	isInOwnEndZone(player)
	{
		return player.team === this.homeTeam?
			player.x < this.field.x + this.endZoneWidth :
			player.x > this.field.x + this.field.width - this.endZoneWidth;
	}
	
	isOnOpposingHalf(player)
	{
		return player.team === this.homeTeam? player.x > this.centerLine : player.x < this.centerLine;
	}
	
	// The flag a team is trying to take.
	targetFlag(team)
	{
		return team === this.homeTeam? this.awayTeam.flag : this.homeTeam.flag;
	}
	
	syncFlags()
	{
		[this.homeTeam.flag, this.awayTeam.flag].forEach(function(flag) {
			flag.x = flag.holder? flag.holder.x : flag.initialX;
			flag.y = flag.holder? flag.holder.y : flag.initialY;
		});
	}
	
	reset()
	{
		this.objects = this.players.slice();
		this.contacts.clear();
		this.homeTeam.flag.reset();
		this.awayTeam.flag.reset();
		super.reset();
	}
	
	capture(player)
	{
		[this.homeTeam.flag, this.awayTeam.flag].forEach(function(flag) {
			if (flag.holder === player) { flag.holder = null; }
		});
		player.roundsOut = this.captureRounds;
		player.hasSatOut = false;
		player.vx = player.vy = 0;
		
		// Wait outside the field, beyond the opponent's end line.
		player.x = player.team === this.homeTeam?
			this.field.x + this.field.width + this.marginX / 2 :
			this.field.x - this.marginX / 2;
		player.y = this.field.y + this.field.height * (player.team.players.indexOf(player) + 1) / 4;
		
		this.objects = this.players.filter(function(candidate) { return !candidate.roundsOut; });
		this.syncFlags();
	}
	
	restore(player)
	{
		let isHome = player.team === this.homeTeam;
		let centerX = this.field.x + this.field.width * (isHome? 1/4 : 3/4);
		let centerY = this.field.y + this.field.height / 2;
		let gap = player.radius * 2 + 5;
		let ownEnd = isHome? -1 : 1;
		let rows = [0, -1, 1, -2, 2, -3, 3];
		let spot = null;
		
		// Try the half's center first, then shift vertically, then back toward the player's own end.
		for(let column=0; !spot && column<4; column++)
		{
			for(let i=0; !spot && i<rows.length; i++)
			{
				let x = centerX + ownEnd * column * gap;
				let y = centerY + rows[i] * gap;
				let isFree = this.objects.every(function(other) {
					return other === player || Math.hypot(other.x - x, other.y - y) >= other.radius + player.radius;
				});
				if (isFree) { spot = { x: x, y: y }; }
			}
		}
		
		player.roundsOut = 0;
		player.x = spot.x;
		player.y = spot.y;
		player.vx = player.vy = 0;
		this.objects = this.players.filter(function(candidate) { return !candidate.roundsOut; });
	}
	
	// Each nextMove is one round. A captured player sits out captureRounds of them.
	nextMove()
	{
		for(let i=0;i<this.players.length;i++)
		{
			let player = this.players[i];
			if (!player.roundsOut) { continue; }
			if (!player.hasSatOut)
			{
				player.hasSatOut = true;
			}
			else if (player.roundsOut > 1)
			{
				player.roundsOut--;
			}
			else
			{
				this.restore(player);
			}
		}
		this.syncFlags();
		this.redraw();
		super.nextMove();
	}
	
	checkCollisions()
	{
		let touching = new Set();
		let bumps = [];
		for(let i=0;i<this.objects.length;i++)
		{
			let first = this.objects[i];
			for(let j=i+1;j<this.objects.length;j++)
			{
				let second = this.objects[j];
				if (Math.hypot(first.x - second.x, first.y - second.y) < first.radius + second.radius)
				{
					let key = this.players.indexOf(first) + ':' + this.players.indexOf(second);
					touching.add(key);
					bumps.push({ first: first, second: second, isNew: !this.contacts.has(key) });
				}
				first.objectCollision(second);
			}
			first.boundaryCollision();
		}
		this.contacts = touching;
		this.resolveBumps(bumps);
	}
	
	resolveBumps(bumps)
	{
		let tagged = new Set();
		bumps.forEach(({ first, second }) => {
			if (first.team === second.team) { return; }
			if (this.isOnOpposingHalf(first)) { tagged.add(first); }
			if (this.isOnOpposingHalf(second)) { tagged.add(second); }
		});
		tagged.forEach((player) => this.capture(player));
		
		let passed = new Set();
		bumps.forEach(({ first, second, isNew }) => {
			if (!isNew || first.team !== second.team || first.roundsOut || second.roundsOut) { return; }
			let flag = this.targetFlag(first.team);
			if (passed.has(flag) || (flag.holder !== first && flag.holder !== second)) { return; }
			flag.holder = flag.holder === first? second : first;
			passed.add(flag);
		});
		this.syncFlags();
	}
	
	redraw(clear=true)
	{
		// The base constructor draws before the flags exist.
		if (!this.awayTeam.flag) { super.redraw(clear); return; }
		if (clear)
		{
			this.context.clearRect(0, 0, this.canvas.width, this.canvas.height);
			this.canvas.width = this.width * this.scale;
			this.canvas.height = this.height * this.scale;
			this.context.clearRect(0, 0, this.canvas.width, this.canvas.height);
		}
		
		this.drawField();
		[this.homeTeam.flag, this.awayTeam.flag].forEach((flag) => {
			if (!flag.holder)
			{
				flag.draw(this.context, flag.x * this.scale, flag.y * this.scale, 40 * this.scale, this.scale);
			}
		});
		this.players.forEach((player) => this.drawPlayer(player));
		this.drawInfoLabels();
	}
	
	drawPlayer(player)
	{
		let x = player.x * this.scale;
		let y = player.y * this.scale;
		let radius = player.radius * this.scale;
		let flag = this.targetFlag(player.team);
		
		this.context.beginPath();
		if (flag.holder === player)
		{
			this.context.lineWidth = 4 * this.scale;
			this.context.strokeStyle = player.color;
			this.context.arc(x, y, radius - this.context.lineWidth / 2, 0, 2 * Math.PI);
			this.context.stroke();
			flag.draw(this.context, x, y, radius * 1.2, this.scale);
			return;
		}
		
		this.context.fillStyle = player.color;
		this.context.arc(x, y, radius, 0, 2 * Math.PI);
		this.context.fill();
		
		if (player.roundsOut)
		{
			this.context.font = Math.round(30 * this.scale) + "px Didact Gothic";
			this.context.textAlign = 'center';
			this.context.textBaseline = 'middle';
			this.context.fillStyle = "#FFFFFF";
			this.context.fillText(String(player.roundsOut), x, y);
			this.context.textBaseline = 'alphabetic';
		}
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
		
		let endZoneWidth = this.endZoneWidth*this.scale;
		[[this.homeTeam, x1, '#FBD7D6'], [this.awayTeam, x2 - endZoneWidth, '#C8DEE7']].forEach(([team, x, fill]) => {
			this.context.beginPath();
			this.context.rect(x, y1, endZoneWidth, y2-y1);
			this.context.fillStyle = fill;
			this.context.fill();
			this.context.strokeStyle = team.color;
			this.context.stroke();
		});
		
		this.context.strokeStyle = this.fieldLines;
		this.context.beginPath();
		this.context.rect(x1,y1,x2-x1, y2-y1);
		this.context.moveTo(this.canvas.width/2, y1);
		this.context.lineTo(this.canvas.width/2, y2);
		this.context.stroke();
		
		this.context.strokeStyle = this.strokeStyle;
		let scoreMarkerRadius = this.scoreMarkerRadius*this.scale;
		let scoreMarkerMarginX = (scoreMarkerRadius*3);
		let scoreMarkerMarginY = (scoreMarkerRadius*3/2);
		
		this.setInfoLabelPositions(
		{
			homeLabelPosition:{x:x1,y:y1 - scoreMarkerMarginY},
			awayLabelPosition:{x:x2,y:y1 - scoreMarkerMarginY},
			timeLabelPosition:{x:this.canvas.width/2,y:y1 - scoreMarkerMarginY}
		});
		
		for(let i=0;i<this.maxScore;i++)
		{
			this.context.beginPath();
			this.context.arc(x1 + (scoreMarkerMarginX*i) + scoreMarkerRadius, y2 + scoreMarkerRadius + scoreMarkerMarginY, scoreMarkerRadius, 0, 2 * Math.PI);
			this.context.fillStyle = this.homeTeam.score >= i+1? this.homeTeam.color : this.strokeStyle;
			this.context.closePath();
			this.context.fill();
			
			this.context.beginPath();
			this.context.arc(x2 - (scoreMarkerMarginX*i) - scoreMarkerRadius, y2 + scoreMarkerRadius + scoreMarkerMarginY, scoreMarkerRadius, 0, 2 * Math.PI);
			this.context.fillStyle = this.awayTeam.score >= i+1? this.awayTeam.color : this.strokeStyle
			this.context.closePath();
			this.context.fill();
		}
	};
	
	checkGameConditions()
	{
		if(!this.isReady) { return; }
		
		if (this.timer.hasTimedOut)
		{
			if (this.awayTeam.score==this.homeTeam.score)
			{
				this.winner = false;
			} else {
				this.winner = this.awayTeam.score>this.homeTeam.score? this.awayTeam.strategy : this.homeTeam.strategy;
			}
			CodeCollision.FinishMatch();
			return;
		}
		
		for (let team of [this.homeTeam, this.awayTeam])
		{
			let flag = this.targetFlag(team);
			if (!flag.holder)
			{
				let reach = (player) => Math.hypot(player.x - flag.x, player.y - flag.y);
				flag.holder = team.players
					.filter((player) => !player.roundsOut && reach(player) < player.radius + flag.radius)
					.sort((a, b) => reach(a) - reach(b))[0] ?? null;
			}
			this.syncFlags();
			
			if (flag.holder && this.isInOwnEndZone(flag.holder))
			{
				team.score++;
				if (team.score < this.maxScore)
				{
					this.reset();
				} else {
					this.stop();
					this.winner = team.strategy;
					CodeCollision.FinishMatch();
				}
				return;
			}
		}
	};
}
