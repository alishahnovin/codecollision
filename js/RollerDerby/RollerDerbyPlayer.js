class RollerDerbyPlayer extends GameObject
{
	maxpower=10;
	radius=20;
	
	constructor(params)
	{
		super(params);
		this.id = params.id;
		this.strategy = params.strategy;
		this.resetProgress();
	}
	
	reset()
	{
		super.reset();
		this.resetProgress();
	}
	
	// Progress is measured in laps: below 0 is behind the start line, 1 finishes.
	resetProgress()
	{
		const field = this.game.field;
		this.lastTrackDistance = field.getTrackDistance(this);
		this.progress = field.wrapDistance(this.lastTrackDistance) / field.length;
	}
	
	trackProgress()
	{
		const field = this.game.field;
		const distance = field.getTrackDistance(this);
		this.progress += field.wrapDistance(distance - this.lastTrackDistance) / field.length;
		this.lastTrackDistance = distance;
	}
	
	// The physical direction that a strategy angle of 0 points to.
	getHeading()
	{
		return this.game.field.getNormalAngle(this) + 90;
	}
	
	getPosition(player)
	{
		const field = this.game.field;
		const distance = field.getNormal(player).distance;
		const laneWidth = field.outerRadius - field.innerRadius - player.radius * 2;
		return {
			x: player.x - (field.centerX - field.width / 2),
			y: player.y - (field.centerY - field.height / 2),
			progress: player.progress,
			lane: Math.max(0, Math.min(1, (distance - field.innerRadius - player.radius) / laneWidth))
		};
	}
	
	getVectorToPlayer(player)
	{
		const bearing = Math.atan2(this.y - player.y, player.x - this.x) * 180 / Math.PI;
		return Object.assign({
			id: player.id,
			isTeamMate: player.team === this.team,
			angle: RollerDerbyField.wrapDegrees(bearing - this.getHeading()),
			distance: Math.hypot(player.x - this.x, player.y - this.y)
		}, this.getPosition(player));
	}
	
	setDirection()
	{
		if (this.strategy===undefined)
		{
			return { x:this.x, vx:0, y:this.y, vy:0 };
		}
		
		const others = this.game.players.filter(player => player !== this).map(player => this.getVectorToPlayer(player));
		const byDistance = others.slice().sort((a, b) => a.distance - b.distance);
		const byProgress = others.slice().sort((a, b) => b.progress - a.progress);
		const field = this.game.field;
		
		var strategy = new this.strategy();
		var strategyResult = Strategy.Sanitize(strategy.execute({
			id: this.id,
			position: this.getPosition(this),
			field: { width: field.width, height: field.height, innerRadius: field.innerRadius,
				outerRadius: field.outerRadius, length: field.length, playerRadius: this.radius },
			teamMates: others.filter(other => other.isTeamMate),
			otherTeam: others.filter(other => !other.isTeamMate),
			closest: byDistance[0],
			furthest: byDistance[byDistance.length - 1],
			leader: byProgress[0]
		}));
		var power = Math.max(0, Math.min(this.maxpower, strategyResult.power/10));
		
		this.angle = this.getHeading() + strategyResult.angle;
		this.vx = (power * Math.cos(this.angle * Math.PI / 180));
		this.vy = -(power * Math.sin(this.angle * Math.PI / 180));
		
		return { x:this.x, vx:this.vx, y:this.y, vy:this.vy };
	}
	
	advance()
	{
		super.advance();
		this.game.field.confine(this);
	}
	
	boundaryCollision()
	{
		this.game.field.confine(this);
	}
}
