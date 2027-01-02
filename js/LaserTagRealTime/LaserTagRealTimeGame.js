class LaserTagRealTimeGame extends LaserTagGame
{
	static game = CodeCollision.RegisterGameLoaded({ label: 'Laser Tag', gameType: this, baseStrategy: LaserTagStrategy, playerType: LaserTagPlayer });

	movingPlayers = new Set();
	shotReadyAt = new Map();
	phase = 'realtime';

	reset()
	{
		this.movingPlayers.clear();
		this.shotReadyAt.clear();
		this.phase = 'realtime';
		super.reset();
	}

	tick(now = Date.now())
	{
		if (!this.isReady || this.paused) { return; }
		try {
			this.beams = this.beams.filter(beam => beam.expires > now);
			if (this.phase === 'roundEnd')
			{
				if (now >= this.phaseDeadline)
				{
					this.finishRound();
					this.movingPlayers.clear();
					this.shotReadyAt.clear();
					if (this.movementArrows) { this.movementArrows.clear(); }
					if (this.isReady) { this.phase = 'realtime'; this.redraw(); }
				}
				else
				{
					this.checkCollisions();
					this.objects.forEach(object => object.advance());
					this.redraw();
				}
				return;
			}

			if (!this.homeTeam.players.length || !this.awayTeam.players.length ||
				(this.timer && this.timer.canTimeOut && this.timer.remaining <= 0))
			{
				this.endRoundWhenBeamsClear(now);
				return;
			}

			for (let player of this.players)
			{
				if (!this.movingPlayers.has(player) && now >= (this.shotReadyAt.get(player) || 0) &&
					Math.abs(player.vx) < 0.25 && Math.abs(player.vy) < 0.25)
				{
					let vector = player.setDirection();
					if (this.paused || !this.isReady) { return; }
					this.recordMovementArrow(player, vector);
					this.movingPlayers.add(player);
				}
			}

			this.checkCollisions();
			this.objects.forEach(object => object.advance());
			let shooters = [];
			this.movingPlayers.forEach(player => {
				if (Math.abs(player.vx) >= 0.25 || Math.abs(player.vy) >= 0.25) { return; }
				player.vx = 0;
				player.vy = 0;
				this.movingPlayers.delete(player);
				if (player.shot !== null)
				{
					shooters.push(player);
					this.shotReadyAt.set(player, now + 800);
				}
			});

			if (shooters.length)
			{
				let previousBeams = this.beams;
				this.pendingHits = this.traceShots(shooters);
				this.beams = previousBeams.concat(this.beams.map(beam => Object.assign(beam, { expires: now + 800 })));
				this.pendingHits.forEach(player => {
					this.movingPlayers.delete(player);
					this.shotReadyAt.delete(player);
					if (this.movementArrows) { this.movementArrows.delete(player); }
				});
				this.removeHits();
				if (!this.homeTeam.players.length || !this.awayTeam.players.length)
				{
					this.endRoundWhenBeamsClear(now);
					return;
				}
			}
			this.redraw();
		}
		catch (error)
		{
			CodeCollision.Log(error);
		}
	}

	endRoundWhenBeamsClear(now)
	{
		this.phase = 'roundEnd';
		this.phaseDeadline = this.beams.reduce((deadline, beam) => Math.max(deadline, beam.expires), now);
		this.redraw();
	}
}
