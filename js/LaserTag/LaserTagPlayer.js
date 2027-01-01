class LaserTagPlayer extends GameObject
{
	radius = 12;
	maxpower = 10;

	constructor(params)
	{
		super(params);
		this.id = params.id;
		this.strategy = params.strategy;
		this.shot = null;
	}

	setDirection()
	{
		if (!this.strategy) { return { x: this.x, y: this.y, vx: 0, vy: 0 }; }
		let field = this.game.field;
		let point = this.getVectorToPoint(this);
		let others = this.game.players.filter(player => player !== this);
		let vector = player => Object.assign(this.getVectorToPoint(player), { id: player.id });
		let result = new this.strategy().execute({
			id: this.id,
			position: { x: point.x, y: point.y },
			field: { width: field.width, height: field.height, playerRadius: this.radius },
			walls: this.game.walls.map(wall => ({
				x: this.isMirrored ? field.width - (wall.x - field.x) - wall.width : wall.x - field.x,
				y: wall.y - field.y,
				width: wall.width,
				height: wall.height
			})),
			teamMates: others.filter(player => player.team === this.team).map(vector),
			otherTeam: others.filter(player => player.team !== this.team).map(vector),
			ownScore: this.team.score,
			otherScore: this.otherTeam.score
		});
		if ((result.blastLaser !== undefined && typeof result.blastLaser !== "boolean") ||
			(result.blastLaser === true && !Number.isFinite(result.blastAngle)))
		{
			throw new Error("Laser Tag requires a boolean blastLaser and a finite blastAngle when firing");
		}
		let movement = Strategy.Sanitize(result);
		let direction = (this.isMirrored ? 180 + movement.angle : -movement.angle) * Math.PI / 180;
		let power = Math.max(0, Math.min(this.maxpower, movement.power / 10));
		this.vx = power * Math.cos(direction);
		this.vy = power * Math.sin(direction);
		this.shot = result.blastLaser === true && Number.isFinite(result.blastAngle) ?
			(this.isMirrored ? 180 + result.blastAngle : -result.blastAngle) * Math.PI / 180 : null;
		return { x: this.x, y: this.y, vx: this.vx, vy: this.vy };
	}

	advance()
	{
		let steps = Math.max(1, Math.ceil(Math.max(Math.abs(this.vx), Math.abs(this.vy)) / 3));
		for (let i = 0; i < steps; i++)
		{
			let x = this.x + this.vx / steps;
			if (this.game.canOccupy(x, this.y, this.radius)) { this.x = x; }
			else { this.vx *= -1; }
			let y = this.y + this.vy / steps;
			if (this.game.canOccupy(this.x, y, this.radius)) { this.y = y; }
			else { this.vy *= -1; }
		}
		this.vx /= this.game.drag;
		this.vy /= this.game.drag;
	}

	boundaryCollision() {}

	objectCollision(other)
	{
		let before = { x: this.x, y: this.y, otherX: other.x, otherY: other.y };
		super.objectCollision(other);
		if (!this.game.canOccupy(this.x, this.y, this.radius))
		{
			this.x = before.x;
			this.y = before.y;
		}
		if (!this.game.canOccupy(other.x, other.y, other.radius))
		{
			other.x = before.otherX;
			other.y = before.otherY;
		}
	}
}
