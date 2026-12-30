class CaptureTheFlagPlayer extends Player
{
	maxpower=10;
	radius=20;
		
	constructor(params)
	{
		super(params);
		this.id = params.id;
		this.strategy = params.strategy;
	}
	
	reset()
	{
		this.roundsOut = 0;
		super.reset();
	}
	
	setDirection()
	{
		if (this.strategy===undefined || this.roundsOut)
		{
			return { x:this.x, vx:0, y:this.y, vy:0 };
		}
		
		let ownFlag = this.team==this.game.homeTeam? this.game.homeTeam.flag : this.game.awayTeam.flag;
		let otherFlag = this.team==this.game.homeTeam? this.game.awayTeam.flag : this.game.homeTeam.flag;
		
		var teamMates = [];
		var otherTeam = [];
		for(let i=0;i<this.game.players.length;i++)
		{
			if (this.game.players[i]==this)
			{
				continue;
			}
			
			let playerVector = this.getVectorToPoint(this.game.players[i]);
			let ownFlagVector = this.game.players[i].getVectorToPoint(ownFlag);
			let otherFlagVector = this.game.players[i].getVectorToPoint(otherFlag);
			playerVector.ownFlag = { angle: ownFlagVector.angle, distance: ownFlagVector.distance };
			playerVector.otherFlag = { angle: otherFlagVector.angle, distance: otherFlagVector.distance };
			playerVector.hasFlag = ownFlag.holder === this.game.players[i] || otherFlag.holder === this.game.players[i];
			playerVector.roundsOut = this.game.players[i].roundsOut ?? 0;
			if (this.game.players[i].team == this.team)
			{
				teamMates.push(playerVector);
			}
			else 
			{
				otherTeam.push(playerVector);
			}
		}
		
		let ownScore = this.team==this.game.homeTeam? this.game.homeTeam.score : this.game.awayTeam.score;
		let otherScore = this.team==this.game.homeTeam? this.game.awayTeam.score : this.game.homeTeam.score;
		let position = this.getVectorToPoint(this);
		
		var strategy = new this.strategy();
		var strategyResult = Strategy.Sanitize(strategy.execute({
			id:this.id,
			position: { x: position.x, y: position.y },
			field: { width:this.game.field.width, height:this.game.field.height, endZone:this.game.endZoneWidth }, //zero origin everything
			teamMates: teamMates,
			otherTeam: otherTeam,
			hasFlag: otherFlag.holder === this,
			ownFlag: Object.assign(this.getVectorToPoint(ownFlag), { carried: !!ownFlag.holder }),
			otherFlag : Object.assign(this.getVectorToPoint(otherFlag), { carried: !!otherFlag.holder }),
			ownScore : ownScore,
			otherScore : otherScore
		}));
		var power = Math.max(0, Math.min(this.maxpower, strategyResult.power/10));
		
		this.angle = this.isMirrored? 180+strategyResult.angle : strategyResult.angle*-1;
		this.vx = (power * Math.cos(this.angle * Math.PI / 180));
		this.vy = (power * Math.sin(this.angle * Math.PI / 180));
		
		return { x:this.x, vx:this.vx, y:this.y, vy:this.vy };
	};
	
	
}
