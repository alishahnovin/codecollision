var startupErrors = [];
window.addEventListener("error", function(event) {
	// Set only while a test deliberately compiles broken code.
	if (window.expectingScriptError) { return; }
	var error = event.error || new Error("Failed to load " + (event.target.src || event.message || "a test resource"));
	startupErrors.push(error);
	var summary = document.getElementById("summary");
	if (summary)
	{
		summary.className = "fail";
		summary.textContent = "A test script failed to load or start. See the failure details below and ask your agent to fix them before running a match.";
	}
	var nextSteps = document.getElementById("next-steps");
	if (nextSteps) { nextSteps.hidden = false; }
	var results = document.getElementById("results");
	if (results)
	{
		var item = document.createElement("li");
		item.className = "fail";
		item.textContent = "FAIL: " + error.message;
		results.appendChild(item);
	}
	document.title = "FAIL - Code Collision tests";
}, true);
