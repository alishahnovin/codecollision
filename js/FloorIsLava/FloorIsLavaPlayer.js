class FloorIsLavaPlayer extends GameObject
{
	maxpower=10;
	radius=20;
		
	constructor(params)
	{
		super(params);
		this.id = params.id;
		this.strategy = params.strategy;
	}
	
	setDirection()
	{
		if (this.strategy===undefined)
		{
			return { x:this.x, vx:0, y:this.y, vy:0 };
		}
		
		var teamMates = [];
		var otherTeam = [];
		for(var i=0;i<this.game.players.length;i++)
		{
			if (this.game.players[i]==this)
			{
				continue;
			}
			
			if (this.game.players[i].team == this.team)
			{
				teamMates.push(this.getVectorToPoint(this.game.players[i]));
			}
			else 
			{
				otherTeam.push(this.getVectorToPoint(this.game.players[i]));
			}
		}
		
		var holes = [];// [ {angle, distance, x, y, radius} ]
		for(let i=0;i<this.game.holes.length;i++)
		{
			let holeX = this.game.field.centerX + this.game.holes[i].x;
			let holeY = this.game.field.centerY + this.game.holes[i].y;
			let hole = this.getVectorToPoint({ x:holeX, y:holeY });
			hole.radius = this.game.holes[i].radius;
			holes.push(hole);
		}
		
		var strategy = new this.strategy();
		let position = this.getVectorToPoint(this);
		var strategyResult = Strategy.Sanitize(strategy.execute({
			id:this.id,
			position: { x: position.x, y: position.y },
			field: { radius:this.game.field.radius }, //zero origin everything,
			holes: holes,
			teamMates: teamMates,
			otherTeam: otherTeam,
		}));
		var power = Math.max(0, Math.min(this.maxpower, strategyResult.power/10));

		this.angle = this.isMirrored? 180+strategyResult.angle : strategyResult.angle*-1;
		this.vx = (power * Math.cos(this.angle * Math.PI / 180));
		this.vy = (power * Math.sin(this.angle * Math.PI / 180));
		
		return { x:this.x, vx:this.vx, y:this.y, vy:this.vy };
	};
	
	boundaryCollision()
	{
		return;
	}
}
