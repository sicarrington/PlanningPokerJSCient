# Planning Poker JS Cient

Javascript library for planning poker.

[![CI](https://github.com/sicarrington/PlanningPokerJSCient/actions/workflows/ci.yml/badge.svg?branch=master)](https://github.com/sicarrington/PlanningPokerJSCient/actions/workflows/ci.yml)

[![npm version](https://badge.fury.io/js/planningpoker.svg)](https://badge.fury.io/js/planningpoker)

## Example usage
Contact me for access details

``` javascript

var planningPokerConnection = new PlanningPokerConnection(
    [websocketaddress],
    [apiaddress],
    [apikey]);

planningPokerController.startConnection({
    successCallback: webSocketOpenSuccessCallback,
    errorCallback: webSocketErrorCallback
});

```