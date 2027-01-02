class LaserTagGame extends Game
{
	static game = CodeCollision.RegisterGameLoaded({ label: 'Laser Tag PbP', gameType: this, baseStrategy: LaserTagStrategy, playerType: LaserTagPlayer });
	timeout = 120;
	maxScore = 2;
	drag = 1.06;
	isReady = false;

	constructor(params)
	{
		super(params);
		this.setSize({ width: 900, height: 600, marginX: 100, marginY: 100 });
		this.field = new RectangularField({ game: this, x: this.marginX, y: this.marginY, width: 900, height: 600, isWalled: true });
		this.walls = this.makeMaze();
		this.beams = [];
		this.hitOutlines = [];
		this.pendingHits = [];
		this.phase = 'decision';
		this.phaseDeadline = 0;
		for (let i = 0; i < 3; i++)
		{
			let y = this.field.y + (i + 0.5) * 150;
			this.homeTeam.addPlayer(String(i + 1), this.field.x + 75, y);
			this.awayTeam.addPlayer(String(i + 1), this.field.x + this.field.width - 75, y);
		}
		this.allPlayers = this.players.slice();
		this.isReady = true;
		this.redraw();
	}

	makeMaze()
	{
		let columns = 8, rows = 4;
		let cellWidth = this.field.width / columns, cellHeight = this.field.height / rows;
		let edges = [];
		for (let y = 0; y < rows; y++)
		{
			for (let x = 0; x < columns; x++)
			{
				let id = y * columns + x;
				if (x + 1 < columns) { edges.push({ a: id, b: id + 1, x: x + 1, y: y, vertical: true }); }
				if (y + 1 < rows) { edges.push({ a: id, b: id + columns, x: x, y: y + 1, vertical: false }); }
			}
		}
		for (let i = edges.length - 1; i > 0; i--)
		{
			let j = Math.floor(Math.random() * (i + 1));
			[edges[i], edges[j]] = [edges[j], edges[i]];
		}
		let parent = Array.from({ length: columns * rows }, (_, i) => i);
		function root(id) { while (parent[id] !== id) { id = parent[id]; } return id; }
		let remaining = [];
		edges.forEach(edge => {
			let a = root(edge.a), b = root(edge.b);
			if (a !== b) { parent[a] = b; }
			else { remaining.push(edge); }
		});
		return remaining.slice(5).map(edge => ({
			x: this.field.x + edge.x * cellWidth - (edge.vertical ? 3 : 0),
			y: this.field.y + edge.y * cellHeight - (edge.vertical ? 0 : 3),
			width: edge.vertical ? 6 : cellWidth,
			height: edge.vertical ? cellHeight : 6
		}));
	}

	start()
	{
		this.timer = new Timer({ duration: this.timeout, game: this });
		this.timer.start();
		this.reset();
	}

	canOccupy(x, y, radius)
	{
		let field = this.field;
		if (x - radius < field.x || x + radius > field.x + field.width ||
			y - radius < field.y || y + radius > field.y + field.height) { return false; }
		return !this.walls.some(wall => {
			let nearestX = Math.max(wall.x, Math.min(x, wall.x + wall.width));
			let nearestY = Math.max(wall.y, Math.min(y, wall.y + wall.height));
			return (x - nearestX) ** 2 + (y - nearestY) ** 2 < radius ** 2;
		});
	}

	drawField()
	{
		if (!this.isReady) { return; }
		let s = this.scale, field = this.field, context = this.context;
		this.canvas.style.borderRadius = '0px';
		context.strokeStyle = this.fieldLines;
		context.lineWidth = this.strokeWidth * s;
		context.strokeRect(field.x * s, field.y * s, field.width * s, field.height * s);
		context.fillStyle = this.fieldLines;
		this.walls.forEach(wall => context.fillRect(wall.x * s, wall.y * s, wall.width * s, wall.height * s));
		context.save();
		context.globalAlpha = 0.35;
		context.lineWidth = 3 * s;
		this.hitOutlines.forEach(outline => {
			context.beginPath();
			context.strokeStyle = outline.color;
			context.arc(outline.x * s, outline.y * s, outline.radius * s, 0, 2 * Math.PI);
			context.stroke();
		});
		context.restore();
		this.beams.forEach(beam => {
			context.beginPath();
			context.strokeStyle = '#FFFF00';
			context.lineWidth = 6 * s;
			context.moveTo(beam.x1 * s, beam.y1 * s);
			context.lineTo(beam.x2 * s, beam.y2 * s);
			context.stroke();
		});
		this.setInfoLabelPositions({
			homeLabelPosition: { x: field.x * s, y: (field.y - 20) * s },
			awayLabelPosition: { x: (field.x + field.width) * s, y: (field.y - 20) * s },
			timeLabelPosition: { x: (field.x + field.width / 2) * s, y: (field.y - 20) * s }
		});
		context.fillStyle = this.fieldLines;
		context.textAlign = 'center';
		context.font = Math.round(24 * s) + 'px Didact Gothic';
		context.fillText(this.homeTeam.score + ' - ' + this.awayTeam.score, (field.x + field.width / 2) * s, (field.y + field.height + 35) * s);
	}

	// Ray intersection with an axis-aligned rectangle; origin inside returns zero.
	rayRectangle(x, y, dx, dy, rect)
	{
		let near = 0, far = Infinity;
		for (let axis of [{ p: x, d: dx, min: rect.x, max: rect.x + rect.width },
			{ p: y, d: dy, min: rect.y, max: rect.y + rect.height }])
		{
			if (Math.abs(axis.d) < 1e-10)
			{
				if (axis.p < axis.min || axis.p > axis.max) { return Infinity; }
				continue;
			}
			let a = (axis.min - axis.p) / axis.d, b = (axis.max - axis.p) / axis.d;
			near = Math.max(near, Math.min(a, b));
			far = Math.min(far, Math.max(a, b));
		}
		return far >= near ? near : Infinity;
	}

	traceShots(shooters = this.players)
	{
		let victims = new Set();
		this.beams = [];
		shooters.forEach(shooter => {
			if (shooter.shot === null) { return; }
			let dx = Math.cos(shooter.shot), dy = Math.sin(shooter.shot);
			let field = this.field;
			let distance = Math.min(
				dx > 0 ? (field.x + field.width - shooter.x) / dx : dx < 0 ? (field.x - shooter.x) / dx : Infinity,
				dy > 0 ? (field.y + field.height - shooter.y) / dy : dy < 0 ? (field.y - shooter.y) / dy : Infinity
			);
			this.walls.forEach(wall => { distance = Math.min(distance, this.rayRectangle(shooter.x, shooter.y, dx, dy, wall)); });
			let target = null;
			this.players.forEach(player => {
				if (player === shooter) { return; }
				let x = player.x - shooter.x, y = player.y - shooter.y;
				let projection = x * dx + y * dy;
				let perpendicular = x * x + y * y - projection * projection;
				if (projection < 0 || perpendicular > player.radius ** 2) { return; }
				let hit = Math.max(0, projection - Math.sqrt(Math.max(0, player.radius ** 2 - perpendicular)));
				if (hit < distance) { distance = hit; target = player; }
			});
			if (target) { victims.add(target); }
			this.beams.push({ x1: shooter.x, y1: shooter.y, x2: shooter.x + dx * distance, y2: shooter.y + dy * distance });
			shooter.shot = null;
		});
		return Array.from(victims);
	}

	removeHits()
	{
		this.pendingHits.forEach(player => {
			this.hitOutlines.push({ x: player.x, y: player.y, radius: player.radius, color: player.color });
			player.team.players = player.team.players.filter(item => item !== player);
			this.players = this.players.filter(item => item !== player);
			this.objects = this.objects.filter(item => item !== player);
		});
		this.pendingHits = [];
	}

	tick(now = Date.now())
	{
		if (!this.isReady || this.paused) { return; }

		if (this.phase === 'decision')
		{
			this.checkGameConditions();
			if (this.isReady) { this.beginMove(now); }
		}
		else if (this.phase === 'preview' && now >= this.phaseDeadline)
		{
			this.phase = 'moving';
			this.redraw();
		}
		else if (this.phase === 'moving')
		{
			this.checkCollisions();
			let moving = false;
			this.objects.forEach(object => {
				object.advance();
				if (Math.abs(object.vx) >= 0.25 || Math.abs(object.vy) >= 0.25) { moving = true; }
			});
			if (!moving)
			{
				this.objects.forEach(object => { object.vx = 0; object.vy = 0; });
				this.phase = 'beforeBlast';
				this.phaseDeadline = now + 800;
			}
			this.redraw();
		}
		else if (this.phase === 'beforeBlast' && now >= this.phaseDeadline)
		{
			this.pendingHits = this.traceShots();
			this.phase = 'blasting';
			this.phaseDeadline = now + 800;
			this.redraw();
		}
		else if (this.phase === 'blasting' && now >= this.phaseDeadline)
		{
			this.removeHits();
			this.beams = [];
			this.phase = 'aftermath';
			this.phaseDeadline = now + 800;
			this.redraw();
		}
		else if (this.phase === 'aftermath' && now >= this.phaseDeadline)
		{
			this.checkGameConditions();
			if (this.isReady) { this.beginMove(now); }
		}
	}

	beginMove(now)
	{
		this.phase = 'preview';
		this.phaseDeadline = now + 800;
		super.nextMove();
	}

	checkGameConditions()
	{
		if (this.isReady && (!this.homeTeam.players.length || !this.awayTeam.players.length ||
			(this.timer && this.timer.canTimeOut && this.timer.remaining <= 0))) { this.finishRound(); }
	}

	finishRound()
	{
		let home = this.homeTeam.players.length, away = this.awayTeam.players.length;
		if (home !== away) { (home > away ? this.homeTeam : this.awayTeam).score++; }
		if (this.homeTeam.score === 2 || this.awayTeam.score === 2)
		{
			this.winner = this.homeTeam.score === 2 ? this.homeTeam.strategy : this.awayTeam.strategy;
			this.stop();
			CodeCollision.FinishMatch();
			return;
		}
		this.players = this.allPlayers.slice();
		this.objects = this.allPlayers.slice();
		this.homeTeam.players = this.allPlayers.filter(player => player.team === this.homeTeam);
		this.awayTeam.players = this.allPlayers.filter(player => player.team === this.awayTeam);
		this.walls = this.makeMaze();
		this.players.forEach(player => { player.reset(); player.shot = null; });
		this.beams = [];
		this.pendingHits = [];
		this.hitOutlines = [];
		if (this.timer)
		{
			this.timer.startTimestamp = Date.now();
			this.timer.ellapsed = 0;
			this.timer.remaining = this.timeout;
			this.timer.hasTimedOut = false;
		}
		this.redraw();
	}
}
