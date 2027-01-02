// The baseline opponent: random jumps with just enough sense to go after its own ball.
// It does not predict where the ball is heading.
class RandomVolleyball extends VolleyballStrategy
{
	static strategy = CodeCollision.Register(this);
	execute({ position, field, ball })
	{
		// Not our ball, so stay put.
		if (ball.x >= field.netX) { return { angle: 90, power: 0 }; }
		// Hop back to get behind the ball.
		if (ball.x < position.x) { return { angle: 140 + Math.random() * 20, power: 30 + Math.random() * 40 }; }
		// Jump up and forward, which also sends a touched ball toward the net.
		return { angle: 45 + Math.random() * 35, power: 40 + Math.random() * 60 };
	}
}
