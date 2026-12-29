var CodeCollision = {
	finishCount: 0,
	registeredGames: [],
	GetIsFullScreen: function() { return false; },
	RegisterGameLoaded: function(gameInfo) {
		this.registeredGames.push(gameInfo);
		return gameInfo;
	},
	FinishMatch: function() { this.finishCount++; },
	Register: function() {},
	Log: function(error) { throw error; }
};
