class SoccerRealTimeGame extends SoccerGame
{
	static game = CodeCollision.RegisterGameLoaded({ label: 'Soccer', gameType: this, baseStrategy: SoccerStrategy, playerType: SoccerPlayer, teamType: SoccerTeam });

	tick()
	{
		if (!this.isReady || this.paused) { return; }
		try {
			this.checkGameConditions();
			if (!this.isReady || this.paused || this.timer.hasTimedOut) { return; }

			for (let player of this.players)
			{
				if (Math.abs(player.vx) < 0.25 && Math.abs(player.vy) < 0.25)
				{
					let vector = player.setDirection();
					if (this.paused || !this.isReady) { return; }
					this.recordMovementArrow(player, vector);
				}
			}
			this.checkCollisions();
			for (let object of this.objects) { object.advance(); }
			this.redraw();
		}
		catch (error)
		{
			CodeCollision.Log(error);
		}
	}
}
