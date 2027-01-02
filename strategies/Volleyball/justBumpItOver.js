// When the ball is on your side, each player jumps to meet it if one jump can reach it
// from behind, which knocks it toward the net. Otherwise the player stands still.
class justBumpItOver extends VolleyballStrategy
{
	static strategy = CodeCollision.Register(this);
	execute({ position, field, ball })
	{
		// Walk the ball forward in time and take the first point a forward jump can reach.
		let x = ball.x;
		let y = ball.y;
		let vy = ball.vy;
		for (let t = 1; t <= 200; t++)
		{
			x += ball.vx;
			y += vy;
			vy -= field.gravity;
			if (x >= field.netX || y <= field.ballRadius) { break; }

			// Aim for just behind and below the ball.
			let across = (x - 25 - position.x) / t;
			let up = (y - 25 - position.y) / t + field.gravity * (t - 1) / 2;
			let speed = Math.hypot(across, up);
			let angle = Math.atan2(up, across) * 180 / Math.PI;
			if (angle >= 45 && angle <= 80 && speed <= field.maxJumpSpeed && speed >= field.maxJumpSpeed * 0.5)
			{
				return { angle: angle, power: speed / field.maxJumpSpeed * 100 };
			}
		}
		return { angle: 90, power: 0 };
	}
}
