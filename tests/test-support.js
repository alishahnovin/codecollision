Object.keys(CodeCollision.GameTypes).forEach(function(label) {
	CodeCollision.RegisterGameType(label, CodeCollision.GameTypes[label]);
});
CodeCollision.GameType = CodeCollision.GameTypes["Soccer"];
CodeCollision.IsDemo = true;
CodeCollision.finishCount = 0;
CodeCollision.FinishMatch = function() { this.finishCount++; };
CodeCollision.Log = function(error) { throw error; };
// A modal dialog would hang a headless run.
window.alert = function(message) { console.error(message); };
