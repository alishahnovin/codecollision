class VolleyballPlayer extends Player
{
	radius=20;
	// Launch speed at power 100.
	maxJumpSpeed=9;

	constructor(params)
	{
		super(params);
		this.id = params.id;
		this.strategy = params.strategy;
		this.isSliding = false;
		// The angle (radians, 0 toward the net) and power (0-1) a touched ball leaves with.
		this.aim = Math.PI / 2;
		this.strength = 0;
	}

	reset()
	{
		super.reset();
		this.isSliding = false;
		this.aim = Math.PI / 2;
		this.strength = 0;
	}

	// 1 when this player's team plays toward the right of the screen, -1 toward the left.
	get forward()
	{
		return this.isMirrored? -1 : 1;
	}

	isGrounded()
	{
		return this.vx === 0 && this.vy === 0 && this.y >= this.game.floor - this.radius;
	}

	jump(angle, strength)
	{
		this.aim = angle;
		this.strength = strength;
		let speed = strength * this.maxJumpSpeed;
		this.vx = this.forward * speed * Math.cos(angle);
		this.vy = -speed * Math.sin(angle);
		// Too flat to leave the ground, so the player slides along it instead.
		this.isSliding = this.vy > -1;
		if (this.isSliding) { this.vy = 0; }
	}

	// Gravity, the walls of this player's own half, and the floor.
	advance()
	{
		if (this.isGrounded()) { return; }
		let game = this.game;
		let field = game.field;
		this.x += this.vx;
		this.y += this.vy;

		let netEdge = game.netX - this.forward * (game.netWidth / 2 + this.radius);
		let left = this.isMirrored? netEdge : field.x + this.radius;
		let right = this.isMirrored? field.x + field.width - this.radius : netEdge;
		if (this.x < left) { this.x = left; this.vx = Math.abs(this.vx); }
		if (this.x > right) { this.x = right; this.vx = -Math.abs(this.vx); }

		if (this.isSliding)
		{
			this.vx /= 1.05;
			if (Math.abs(this.vx) < 0.25) { this.vx = 0; }
			return;
		}

		this.vy += game.gravity;
		if (this.y >= game.floor - this.radius && this.vy > 0)
		{
			this.y = game.floor - this.radius;
			this.vx = 0;
			this.vy = 0;
		}
	}

	// Team-relative coordinates: x from the back wall, y up from the floor.
	getCourtPosition(point)
	{
		let field = this.game.field;
		return {
			x: this.isMirrored? field.x + field.width - point.x : point.x - field.x,
			y: this.game.floor - point.y
		};
	}

	getCourtVector(point)
	{
		let dx = (point.x - this.x) * this.forward;
		let dy = this.y - point.y;
		return Object.assign({
			angle: Math.atan2(dy, dx) * 180 / Math.PI,
			distance: Math.hypot(dx, dy)
		}, this.getCourtPosition(point));
	}

	setDirection()
	{
		if (this.strategy===undefined)
		{
			return { x:this.x, vx:0, y:this.y, vy:0 };
		}

		let game = this.game;
		let teamMates = [];
		let otherTeam = [];
		game.players.forEach((other) => {
			if (other === this) { return; }
			(other.team === this.team? teamMates : otherTeam).push(Object.assign(this.getCourtVector(other), { id: other.id }));
		});

		let other = this.team === game.homeTeam? game.awayTeam : game.homeTeam;
		let strategy = new this.strategy();
		let result = Strategy.Sanitize(strategy.execute({
			id: this.id,
			position: this.getCourtPosition(this),
			field: {
				width: game.field.width,
				height: game.field.height,
				netX: game.netX - game.field.x,
				netHeight: game.netHeight,
				gravity: game.gravity,
				playerRadius: this.radius,
				ballRadius: game.ball.radius,
				maxJumpSpeed: this.maxJumpSpeed
			},
			ball: Object.assign(this.getCourtVector(game.ball), { vx: game.ball.vx * this.forward, vy: 0 - game.ball.vy }),
			teamMates: teamMates,
			otherTeam: otherTeam,
			ownScore: game.points[this.isMirrored? 1 : 0],
			otherScore: game.points[this.isMirrored? 0 : 1],
			ownRounds: this.team.score,
			otherRounds: other.score,
			isServing: game.servingTeam() === this.team
		}));

		let degrees = ((result.angle + 180) % 360 + 360) % 360 - 180;
		if (degrees < 0) { degrees = degrees >= -90? 0 : 180; }
		this.jump(degrees * Math.PI / 180, Math.max(0, Math.min(1, result.power / 100)));

		return { x:this.x, vx:this.vx, y:this.y, vy:this.vy };
	};
}
