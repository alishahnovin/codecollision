class AimAtOpponents extends LaserTagStrategy
{
	static strategy = CodeCollision.Register(this);

	wallBlocks(position, target, wall)
	{
		let near = 0, far = 1;
		for (let axis of [
			{ start: position.x, delta: target.x - position.x, min: wall.x, max: wall.x + wall.width },
			{ start: position.y, delta: target.y - position.y, min: wall.y, max: wall.y + wall.height }
		])
		{
			if (Math.abs(axis.delta) < 1e-10)
			{
				if (axis.start < axis.min || axis.start > axis.max) { return false; }
				continue;
			}
			let a = (axis.min - axis.start) / axis.delta;
			let b = (axis.max - axis.start) / axis.delta;
			near = Math.max(near, Math.min(a, b));
			far = Math.min(far, Math.max(a, b));
		}
		return near <= far;
	}

	friendBlocks(position, target, friend, radius)
	{
		let dx = target.x - position.x, dy = target.y - position.y;
		let distance = Math.hypot(dx, dy);
		if (distance === 0) { return false; }
		let x = friend.x - position.x, y = friend.y - position.y;
		let along = (x * dx + y * dy) / distance;
		return along >= 0 && along < distance &&
			x * x + y * y - along * along <= radius * radius;
	}

	execute({ position, field, walls, teamMates, otherTeam })
	{
		let target = null;
		for (let opponent of otherTeam)
		{
			if ((!target || opponent.distance < target.distance) &&
				!walls.some(wall => this.wallBlocks(position, opponent, wall)) &&
				!teamMates.some(friend => this.friendBlocks(position, opponent, friend, field.playerRadius)))
			{
				target = opponent;
			}
		}
		if (target)
		{
			return { angle: target.angle, power: 0, blastLaser: true, blastAngle: target.angle };
		}
		return { angle: Math.random() * 360 - 180, power: Math.random() * 100, blastLaser: false };
	}
}
