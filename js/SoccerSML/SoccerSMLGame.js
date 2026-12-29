class SoccerSMLGame extends SoccerGame
{
	static game = CodeCollision.RegisterGameLoaded({ label: 'Soccer SML', gameType: this, baseStrategy: SoccerSMLStrategy, playerType: SoccerSMLPlayer, teamType: SoccerTeam }); //REQUIRED
	
	constructor(params) 
	{
		super(params);
		
		for(let i=0;i<this.players.length;i++)
		{
			this.players[i].setDirection();
			// Only the three published sizes are legal.
			if (this.players[i].strategyImplementation && [SMALL, MEDIUM, LARGE].includes(this.players[i].strategyImplementation.size))
			{
				this.players[i].radius = this.players[i].strategyImplementation.size;
			}
		}
		this.redraw();
	}
}

