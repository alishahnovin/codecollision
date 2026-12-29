// A rink-shaped loop: the area between two rounded rectangles. The track is every
// point between innerRadius and outerRadius away from a central "core" rectangle,
// which makes those radii the corner radii of the inner and outer walls.
// Skaters race counter-clockwise on screen. Track distance is measured along the
// middle of the track, from the start/finish line at the bottom center.
class RollerDerbyField extends Field
{
	constructor({ game, centerX, centerY, coreHalfWidth, coreHalfHeight, innerRadius, outerRadius })
	{
		super({ game: game, isWalled: true });
		this.centerX = centerX;
		this.centerY = centerY;
		this.coreHalfWidth = coreHalfWidth;
		this.coreHalfHeight = coreHalfHeight;
		this.innerRadius = innerRadius;
		this.outerRadius = outerRadius;
		this.width = (coreHalfWidth + outerRadius) * 2;
		this.height = (coreHalfHeight + outerRadius) * 2;
		this.middleRadius = (innerRadius + outerRadius) / 2;
		this.length = 4 * (coreHalfWidth + coreHalfHeight) + 2 * Math.PI * this.middleRadius;
	}
	
	static wrapDegrees(angle)
	{
		return angle - 360 * Math.floor((angle + 180) / 360);
	}
	
	// Shortest signed difference between two track distances.
	wrapDistance(distance)
	{
		return distance - this.length * Math.floor(distance / this.length + 0.5);
	}
	
	// The distance from the core (negative inside it) and the unit direction away from it.
	getNormal(point)
	{
		const dx = point.x - this.centerX;
		const dy = point.y - this.centerY;
		const overX = Math.abs(dx) - this.coreHalfWidth;
		const overY = Math.abs(dy) - this.coreHalfHeight;
		
		if (overX > 0 || overY > 0)
		{
			const x = Math.sign(dx) * Math.max(0, overX);
			const y = Math.sign(dy) * Math.max(0, overY);
			const distance = Math.hypot(x, y);
			return { x: x / distance, y: y / distance, distance: distance };
		}
		if (overX > overY) { return { x: Math.sign(dx) || 1, y: 0, distance: overX }; }
		return { x: 0, y: Math.sign(dy) || 1, distance: overY };
	}
	
	// Screen direction, in degrees counter-clockwise, pointing away from the core.
	getNormalAngle(point)
	{
		const normal = this.getNormal(point);
		return Math.atan2(-normal.y, normal.x) * 180 / Math.PI;
	}
	
	// The loop in order, starting at the start/finish line. Straights have a start
	// point; corners have a center and the angle at which the turn begins.
	getSections()
	{
		const w = this.coreHalfWidth;
		const h = this.coreHalfHeight;
		const r = this.middleRadius;
		const arc = r * Math.PI / 2;
		return [
			{ length: w, angle: -90, x: 0, y: h },
			{ length: arc, angle: -90, x: w, y: h, turn: true },
			{ length: 2 * h, angle: 0, x: w, y: h },
			{ length: arc, angle: 0, x: w, y: -h, turn: true },
			{ length: 2 * w, angle: 90, x: w, y: -h },
			{ length: arc, angle: 90, x: -w, y: -h, turn: true },
			{ length: 2 * h, angle: 180, x: -w, y: -h },
			{ length: arc, angle: 180, x: -w, y: h, turn: true },
			{ length: w, angle: 270, x: -w, y: h }
		];
	}
	
	// The point at a track distance, a given radius away from the core.
	getPoint(distance, radius)
	{
		let remaining = distance - this.length * Math.floor(distance / this.length);
		const sections = this.getSections();
		let section = sections[0];
		for (section of sections)
		{
			if (remaining <= section.length) { break; }
			remaining -= section.length;
		}
		const angle = (section.angle + (section.turn ? remaining / section.length * 90 : 0)) * Math.PI / 180;
		const along = section.turn ? 0 : remaining;
		return {
			x: this.centerX + section.x + radius * Math.cos(angle) - along * Math.sin(angle),
			y: this.centerY + section.y - radius * Math.sin(angle) - along * Math.cos(angle)
		};
	}
	
	// The inverse of getPoint: how far along the loop a point on the track is.
	getTrackDistance(point)
	{
		const normal = this.getNormal(point);
		const angle = Math.atan2(-normal.y, normal.x) * 180 / Math.PI;
		const x = point.x - this.centerX - normal.x * normal.distance;
		const y = point.y - this.centerY - normal.y * normal.distance;
		const isCorner = Math.abs(normal.x) > 1e-12 && Math.abs(normal.y) > 1e-12;
		let distance = 0;
		
		for (const section of this.getSections())
		{
			const turned = RollerDerbyField.wrapDegrees(angle - section.angle);
			if (section.turn)
			{
				if (isCorner && turned >= 0 && turned <= 90) { return distance + section.length * turned / 90; }
			}
			else if (!isCorner && Math.abs(turned) < 1e-9)
			{
				const radians = section.angle * Math.PI / 180;
				const along = -(x - section.x) * Math.sin(radians) - (y - section.y) * Math.cos(radians);
				if (along >= -1e-9 && along <= section.length + 1e-9) { return distance + along; }
			}
			distance += section.length;
		}
		return 0;
	}
	
	// Keeps an object on the track, rebounding it off the inner or outer wall.
	confine(object)
	{
		const normal = this.getNormal(object);
		const min = this.innerRadius + object.radius;
		const max = this.outerRadius - object.radius;
		
		if (normal.distance >= min && normal.distance <= max) { return false; }
		
		const isOuter = normal.distance > max;
		const correction = (isOuter ? max : min) - normal.distance;
		
		object.x += normal.x * correction;
		object.y += normal.y * correction;
		
		const normalSpeed = object.vx * normal.x + object.vy * normal.y;
		if (isOuter ? normalSpeed > 0 : normalSpeed < 0)
		{
			object.vx -= 2 * normalSpeed * normal.x;
			object.vy -= 2 * normalSpeed * normal.y;
		}
		return true;
	}
}
