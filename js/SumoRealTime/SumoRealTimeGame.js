class SumoRealTimeGame extends SumoGame
{
	static game = CodeCollision.RegisterGameLoaded({ label: 'Sumo', gameType: this, baseStrategy: SumoStrategy, playerType: SumoPlayer });

	tick()
	{
		if (!this.isReady || this.paused) { return; }
		try {
			this.checkGameConditions();
			if (this.movementArrows)
			{
				for (let player of this.movementArrows.keys())
				{
					if (!this.players.includes(player)) { this.movementArrows.delete(player); }
				}
			}
			if (!this.isReady || this.paused) { return; }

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
