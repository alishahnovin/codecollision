class VolleyballGame extends Game
{
	static game = CodeCollision.RegisterGameLoaded({ label: 'Volleyball', gameType: this, baseStrategy: VolleyballStrategy, playerType: VolleyballPlayer }); //REQUIRED

	isReady = false;
	// Rounds needed to take the match.
	maxScore = 2;
	gravity = 0.12;
	netWidth = 8;
	// The net rises three quarters of the way up the court.
	netHeight = 450;
	// A touched ball leaves at between minHitSpeed and maxHitSpeed, by the toucher's power.
	minHitSpeed = 6;
	maxHitSpeed = 12;
	bounce = 0.85;
	servesPerTurn = 5;
	// Serves in a round before a lead wins it.
	servesPerRound = 10;
	// A rally this long (in ticks) goes against the side holding the ball.
	maxRallyTicks = 6000;

	constructor(params)
	{
		super(params);
		this.setSize({ width:1000, height:600, marginX:100, marginY: 100});
		this.field = new RectangularField({ game:this, x:this.marginX, y:this.marginY, width:1000, height:600, isWalled:true });
		this.floor = this.field.y + this.field.height;
		this.netX = this.field.x + this.field.width / 2;
		this.netTop = this.floor - this.netHeight;

		for(let i=0;i<3;i++)
		{
			let offset = (i + 0.5) * this.field.width / 6;
			this.homeTeam.addPlayer(String(i + 1), this.field.x + offset, this.floor - 20);
			this.awayTeam.addPlayer(String(i + 1), this.field.x + this.field.width - offset, this.floor - 20);
		}
		this.ball = new GameObject({ game:this, radius:22, x:this.netX, y:this.netTop, color:"#F2C100" });
		this.objects.push(this.ball);

		this.points = [0, 0];
		this.servesTaken = 0;
		this.serve();
		this.isReady = true;
		this.redraw();
	}

	start()
	{
		this.timer = new Timer({ duration: -1, game: this });
		this.timer.start();
		this.reset();
	}

	reset()
	{
		this.homeTeam.score = 0;
		this.awayTeam.score = 0;
		this.points = [0, 0];
		this.servesTaken = 0;
		this.winner = false;
		this.serve();
		this.redraw();
	}

	// Away serves first and the sides swap every five serves, so a tie is settled by one away serve.
	servingTeam()
	{
		return Math.floor(this.servesTaken / this.servesPerTurn) % 2 === 0? this.awayTeam : this.homeTeam;
	}

	// Everyone returns to their spot and the ball is tossed between two of the server's players.
	serve()
	{
		if (this.movementArrows) { this.movementArrows.clear(); }
		this.players.forEach((player) => player.reset());
		let offset = this.field.width / 3;
		this.ball.x = this.servingTeam() === this.homeTeam? this.field.x + offset : this.field.x + this.field.width - offset;
		this.ball.y = this.netTop;
		this.ball.vx = 0;
		this.ball.vy = 0;
		this.touching = new Set();
		this.rallyTicks = 0;
		this.phase = 'rally';
		this.phaseDeadline = 0;
	}

	// Real time: there are no turns, so neither the players nor the ball ever wait on each other.
	tick(now = Date.now())
	{
		if (!this.isReady || this.paused) { return; }

		try {
			if (this.phase === 'rally')
			{
				this.nextMove();
				let winner = this.step();
				this.redraw();
				if (winner)
				{
					this.scorePoint(winner);
					this.phase = 'point';
					this.phaseDeadline = now + 1000;
				}
			}
			else if (now >= this.phaseDeadline)
			{
				this.serve();
				this.redraw();
			}
			else
			{
				// The ball is dead, but anyone still in the air comes down.
				this.players.forEach((player) => player.advance());
				this.redraw();
			}
		}
		catch (e)
		{
			CodeCollision.Log(e);
		}
	}

	// Only players on the floor get to choose; a jump cannot be steered once airborne.
	nextMove()
	{
		this.players.forEach((player) => {
			if (!player.isGrounded()) { return; }
			try {
				let vector = player.setDirection();
				this.recordMovementArrow(player, vector);
			} catch (e) {
				CodeCollision.Log(e);
			}
		});
	}

	// Moves everything one tick. Returns the team that won the rally, if it ended.
	step()
	{
		let ball = this.ball;
		this.rallyTicks++;
		this.players.forEach((player) => player.advance());

		ball.x += ball.vx;
		ball.y += ball.vy;
		ball.vy += this.gravity;

		this.playerCollision();
		this.netCollision();
		this.wallCollision();

		let onHomeSide = ball.x < this.netX;
		let landed = ball.y + ball.radius >= this.floor && ball.vy > 0;
		if (landed) { ball.y = this.floor - ball.radius; }
		if (landed || this.rallyTicks >= this.maxRallyTicks)
		{
			return onHomeSide? this.awayTeam : this.homeTeam;
		}
		return null;
	}

	// A new touch sends the ball the way the player jumped. It must part from the player to be hit again.
	playerCollision()
	{
		let ball = this.ball;
		let gap = (player) => Math.hypot(ball.x - player.x, ball.y - player.y) - player.radius - ball.radius;
		this.touching.forEach((player) => {
			if (gap(player) >= 0) { this.touching.delete(player); }
		});

		let hitter = this.players.filter((player) => !this.touching.has(player) && gap(player) < 0)
			.sort((a, b) => gap(a) - gap(b))[0];
		if (!hitter) { return; }

		let distance = Math.hypot(ball.x - hitter.x, ball.y - hitter.y);
		let nx = distance === 0? 0 : (ball.x - hitter.x) / distance;
		let ny = distance === 0? -1 : (ball.y - hitter.y) / distance;
		ball.x = hitter.x + nx * (hitter.radius + ball.radius);
		ball.y = hitter.y + ny * (hitter.radius + ball.radius);

		let speed = this.minHitSpeed + hitter.strength * (this.maxHitSpeed - this.minHitSpeed);
		ball.vx = hitter.forward * speed * Math.cos(hitter.aim);
		ball.vy = -speed * Math.sin(hitter.aim);
		this.touching.add(hitter);
	}

	// The net is a post with a rounded top.
	netCollision()
	{
		let ball = this.ball;
		let dx = ball.x - this.netX;
		let dy = ball.y - Math.max(this.netTop, Math.min(this.floor, ball.y));
		let distance = Math.hypot(dx, dy);
		let reach = ball.radius + this.netWidth / 2;
		if (distance >= reach) { return; }

		// A ball deep inside the post leaves by the side it came from.
		let nx = distance === 0? (ball.vx > 0? -1 : 1) : dx / distance;
		let ny = distance === 0? 0 : dy / distance;
		ball.x += nx * (reach - distance);
		ball.y += ny * (reach - distance);

		let approach = ball.vx * nx + ball.vy * ny;
		if (approach < 0)
		{
			ball.vx -= (1 + this.bounce) * approach * nx;
			ball.vy -= (1 + this.bounce) * approach * ny;
		}
		// Never let the ball balance on top of the net; it rolls back to the server if dead centre.
		if (ny < 0 && Math.abs(ball.vx) < 1)
		{
			ball.vx = dx === 0? (this.servingTeam() === this.homeTeam? -1 : 1) : Math.sign(dx);
		}
	}

	wallCollision()
	{
		let ball = this.ball;
		let left = this.field.x + ball.radius;
		let right = this.field.x + this.field.width - ball.radius;
		let top = this.field.y + ball.radius;
		if (ball.x < left) { ball.x = left; ball.vx = Math.abs(ball.vx) * this.bounce; }
		if (ball.x > right) { ball.x = right; ball.vx = -Math.abs(ball.vx) * this.bounce; }
		if (ball.y < top) { ball.y = top; ball.vy = Math.abs(ball.vy) * this.bounce; }
	}

	// team.score counts rounds; points counts the current round as [home, away].
	scorePoint(team)
	{
		this.points[team === this.homeTeam? 0 : 1]++;
		this.servesTaken++;
		if (this.servesTaken < this.servesPerRound || this.points[0] === this.points[1]) { return; }

		let roundWinner = this.points[0] > this.points[1]? this.homeTeam : this.awayTeam;
		roundWinner.score++;
		if (roundWinner.score >= this.maxScore)
		{
			this.stop();
			this.winner = roundWinner.strategy;
			this.redraw();
			CodeCollision.FinishMatch();
			return;
		}
		this.points = [0, 0];
		this.servesTaken = 0;
	}

	drawField()
	{
		// The base constructor draws before the court exists.
		if (!this.ball) { return; }
		let s = this.scale, field = this.field, context = this.context;
		this.canvas.style.borderWidth = '0px';

		context.strokeStyle = this.fieldLines;
		context.lineWidth = this.strokeWidth * s;
		context.strokeRect(field.x * s, field.y * s, field.width * s, field.height * s);
		context.fillStyle = this.fieldLines;
		context.fillRect((this.netX - this.netWidth / 2) * s, this.netTop * s, this.netWidth * s, this.netHeight * s);

		this.setInfoLabelPositions(
		{
			homeLabelPosition: { x: field.x * s, y: (field.y - 20) * s },
			awayLabelPosition: { x: (field.x + field.width) * s, y: (field.y - 20) * s }
		});

		context.textAlign = 'center';
		context.font = Math.round(40 * s) + 'px Didact Gothic';
		context.fillStyle = this.fieldLines;
		context.fillText(this.points[0] + ' - ' + this.points[1], this.netX * s, (field.y - 20) * s);
		context.font = Math.round(24 * s) + 'px Didact Gothic';
		context.fillText('rounds ' + this.homeTeam.score + ' - ' + this.awayTeam.score, this.netX * s, (this.floor + 35) * s);
	};
}
