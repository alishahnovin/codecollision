class CrokinolePlayer extends Player
{
	maxpower=10;
	radius=20;
		
	constructor(params)
	{
		super(params);
		this.id = params.id;
		this.strategy = params.strategy;
	}
	
	// Canvas direction, in radians, from this piece to the hole.
	getHeading()
	{
		return Math.atan2(this.game.field.centerY - this.y, this.game.field.centerX - this.x);
	}
	
	// Positions are measured from the board's top-left, turned half way round for the away team.
	getBoardPosition(point)
	{
		let field = this.game.field;
		let side = this.isMirrored? -1 : 1;
		return {
			x: field.radius + side * (point.x - field.centerX),
			y: field.radius + side * (point.y - field.centerY)
		};
	}
	
	getShotVector(point)
	{
		let bearing = Math.atan2(point.y - this.y, point.x - this.x);
		let turn = (this.getHeading() - bearing) * 180 / Math.PI;
		return Object.assign({
			angle: ((turn + 540) % 360) - 180,
			distance: Math.hypot(point.x - this.x, point.y - this.y)
		}, this.getBoardPosition(point));
	}
	
	setDirection()
	{
		if (this.strategy===undefined)
		{
			return { x:this.x, vx:0, y:this.y, vy:0 };
		}
		
		let game = this.game;
		let field = game.field;
		let center = { x: field.centerX, y: field.centerY };
		
		var teamMates = [];
		var otherTeam = [];
		for(let i=0;i<game.players.length;i++)
		{
			let other = game.players[i];
			if (other === this)
			{
				continue;
			}
			
			let vector = this.getShotVector(other);
			vector.id = other.id;
			vector.holeDistance = Math.hypot(other.x - center.x, other.y - center.y);
			(other.team === this.team? teamMates : otherTeam).push(vector);
		}
		
		var strategy = new this.strategy();
		var strategyResult = Strategy.Sanitize(strategy.execute({
			id:this.id,
			position: this.getBoardPosition(this),
			field: { radius:field.radius, holeRadius:game.holeRadius, pieceRadius:this.radius, pegRadius:game.pegRadius },
			hole: Object.assign(this.getShotVector(center), { angle: 0 }),
			// Peg order turns with the board, so both teams read the same list.
			pegs: game.pegs.map((peg, i) => this.getShotVector(game.pegs[(i + (this.isMirrored? 4 : 0)) % game.pegs.length])),
			teamMates: teamMates,
			otherTeam: otherTeam,
			ownScore: this.team.score,
			otherScore: (this.team === game.homeTeam? game.awayTeam : game.homeTeam).score
		}));
		var power = Math.max(0, Math.min(this.maxpower, strategyResult.power/10));
		
		let direction = this.getHeading() - strategyResult.angle * Math.PI / 180;
		this.angle = direction * 180 / Math.PI;
		this.vx = power * Math.cos(direction);
		this.vy = power * Math.sin(direction);
		
		return { x:this.x, vx:this.vx, y:this.y, vy:this.vy };
	};
}
