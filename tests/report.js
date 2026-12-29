Promise.all(pendingTests).then(function() {
	var resultList = document.getElementById("results");
	var summary = document.getElementById("summary");
	resultList.replaceChildren();
	startupErrors.forEach(function(error) {
		testResults.push({ name: "Uncaught script or resource error", passed: false, error: error });
	});

	for (var i = 0; i < testResults.length; i++)
	{
		var item = document.createElement("li");
		var result = testResults[i];
		item.className = result.passed ? "pass" : "fail";
		item.appendChild(document.createTextNode((result.passed ? "PASS: " : "FAIL: ") + result.name));
		if (!result.passed)
		{
			var details = document.createElement("pre");
			details.textContent = result.error && result.error.stack ? result.error.stack : String(result.error);
			item.appendChild(details);
		}
		resultList.appendChild(item);
	}

	var passedCount = testResults.filter(function(result) { return result.passed; }).length;
	var failedCount = testResults.length - passedCount;
	summary.textContent = passedCount + " passed, " + failedCount + " failed (" + testResults.length + " total)";
	summary.className = failedCount ? "fail" : "pass";
	document.getElementById("next-steps").hidden = !failedCount;
	document.title = (failedCount ? "FAIL" : "PASS") + " - Code Collision tests";
});
