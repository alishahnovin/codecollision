class KingOfTheHillPlayer extends Player
{
	maxpower=10;
	radius=20;
		
	constructor(params)
	{
		super(params);
		this.strategy = params.strategy;
	}
	
	setDirection()
	{
		if (this.strategy===undefined)
		{
			return { x:this.x, vx:0, y:this.y, vy:0 };
		}
		
		let crown = this.game.crown;
		let ownTeam = this.team;
		let otherSide = ownTeam === this.game.homeTeam? this.game.awayTeam : this.game.homeTeam;
		
		var teamMates = [];
		var otherTeam = [];
		for(let i=0;i<this.game.players.length;i++)
		{
			let other = this.game.players[i];
			if (other === this)
			{
				continue;
			}
			
			let playerVector = this.getVectorToPoint(other);
			let crownVector = other.getVectorToPoint(crown);
			playerVector.crown = { angle: crownVector.angle, distance: crownVector.distance };
			playerVector.isKing = crown.holder === other;
			(other.team === ownTeam? teamMates : otherTeam).push(playerVector);
		}
		
		let position = this.getVectorToPoint(this);
		
		var strategy = new this.strategy();
		var strategyResult = Strategy.Sanitize(strategy.execute({
			id:this.id,
			position: { x: position.x, y: position.y },
			field: { width:this.game.field.width, height:this.game.field.height }, //zero origin everything
			teamMates: teamMates,
			otherTeam: otherTeam,
			crown: Object.assign(this.getVectorToPoint(crown), { held: !!crown.holder }),
			isKing: crown.holder === this,
			ownTime: ownTeam.score,
			otherTime: otherSide.score
		}));
		var power = Math.max(0, Math.min(this.maxpower, strategyResult.power/10));
		
		this.angle = this.isMirrored? 180+strategyResult.angle : strategyResult.angle*-1;
		this.vx = (power * Math.cos(this.angle * Math.PI / 180));
		this.vy = (power * Math.sin(this.angle * Math.PI / 180));
		
		return { x:this.x, vx:this.vx, y:this.y, vy:this.vy };
	};
}
