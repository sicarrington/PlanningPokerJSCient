'use strict';

import UserDetailCache from './UserDetailCache';
import PlanningPokerService from './PlanningPokerService';
import { ErrorCodes, PlanningPokerError } from './PlanningPokerError';

export default class PlanningPokerConnection {

    constructor(connectionUrl, apiUrl, apiKey) {
        this.connectionUrl = connectionUrl;
        this.planningPokerService = new PlanningPokerService(apiUrl, apiKey);
        this.apiKey = apiKey;

        this.createSessionSuccessCallback = null;
        this.createSessionErrorCallback = null;

        this.joinSessionSuccessCallback = null;
        this.joinSessionErrorCallback = null;

        this.subscribeSuccessCallback = null;
        this.subscribeErrorCallback = null;

        this.leaveSessionSuccessCallback = null;
        this.leaveSessionErrorCallback = null;

        this.removeUserSuccessCallback = null;
        this.removeUserErrorCallback = null;

        this.userDetailCache = new UserDetailCache();
    }

    startConnection({
        successCallback = null,
        errorCallback = null,
        closeCallback = null,
        // messageCallback = null,
        sessionStaleCallback = null,
        sessionEndedCallback = null
    } = {}) {
        if ('WebSocket' in window) {
            var self = this;

            var reportError = function (error) {
                if (errorCallback !== null) {
                    errorCallback(error);
                }
            };

            // The session is gone (server said so, or the REST API returned 404). The server has detached this
            // connection: close it without triggering closeCallback (which callers use to reconnect), and forget
            // the user's details for the session.
            var sessionEnded = function (sessionId) {
                if (self._connection) {
                    self._connection.onclose = function () { };
                    self._connection.close();
                }
                localStorage.removeItem(sessionId);
                if (sessionEndedCallback !== null) {
                    sessionEndedCallback(sessionId);
                }
            };

            var sessionRefreshed = function (session) {
                self.userDetailCache.sessionWasRefreshed(session);
                if (sessionStaleCallback !== null) {
                    sessionStaleCallback(session);
                }
            };

            // Loads the session over REST. Two-argument then: errors thrown by the caller's callbacks are not
            // reported as lookup failures.
            var refreshFromApi = function (sessionId) {
                self.planningPokerService.getSessionDetails(sessionId).then(function (session) {
                    if (session === null) {
                        sessionEnded(sessionId);
                    } else {
                        sessionRefreshed(session);
                    }
                }, function (error) {
                    reportError(error instanceof PlanningPokerError ? error : new PlanningPokerError(
                        ErrorCodes.SESSION_LOOKUP_FAILED, 'Session lookup failed', { sessionId: sessionId, cause: error }));
                });
            };

            this._connection = new WebSocket(this.connectionUrl);
            this._connection.onopen = function () {
                if (successCallback !== null) {
                    successCallback();
                }
            }
            this._connection.onerror = function (event) {
                reportError(new PlanningPokerError(ErrorCodes.CONNECTION_ERROR, 'WebSocket error', { cause: event }));
            }
            this._connection.onclose = function () {
                if (closeCallback !== null) {
                    closeCallback();
                }
            },
                this._connection.onmessage = function (e) {
                    var server_message = e.data;

                    // A whole-line field, e.g. field("ErrorMessage"). Undefined if it's missing.
                    var field = function (name) {
                        var fieldMatch = server_message.match(new RegExp("^" + name + ":(.*)$", "im"));
                        return fieldMatch ? fieldMatch[1].trim() : undefined;
                    };

                    var match = server_message.match(/MessageType:(.*)$/im);
                    var messageType = match[1];

                    if (messageType === "NewSessionResponse") {
                        var successMatch = server_message.match(/Success:(.*)$/im);
                        var success = successMatch[1];
                        if (success === "true") {
                            var sessionIdMatch = server_message.match(/SessionId:(.*)$/im);
                            var sessionId = sessionIdMatch[1];

                            var userIdMatch = server_message.match(/UserId:(.*)$/im);
                            var userId = userIdMatch[1];
                            userId = userId.replace(/"/g, "");

                            var tokenMatch = server_message.match(/Token:(.*)$/im);
                            var token = tokenMatch[1];
                            token = token.replace(/"/g, "");

                            self.userDetailCache.cacheUserDetail(sessionId, userId, '', true, false, token);

                            if (self.createSessionSuccessCallback !== null) {
                                self.createSessionSuccessCallback(sessionId);
                            }
                        } else {
                            if (self.createSessionErrorCallback !== null) {
                                self.createSessionErrorCallback();
                            }
                        }
                    } else if (messageType === "JoinSessionResponse") {

                        var successMatch = server_message.match(/Success:(.*)$/im);
                        var success = successMatch[1];
                        if (success === "true") {

                            var sessionIdMatch = server_message.match(/SessionId:(.*)$/im);
                            sessionId = sessionIdMatch[1];

                            var userIdMatch = server_message.match(/UserId:(.*)$/im);
                            userId = userIdMatch[1];
                            userId = userId.replace(/"/g, "");

                            var tokenMatch = server_message.match(/Token:(.*)$/im);
                            token = tokenMatch[1];
                            token = token.replace(/"/g, "");

                            self.userDetailCache.cacheUserDetail(sessionId, userId, '', false, false, token);

                            if (self.joinSessionSuccessCallback !== null) {
                                self.joinSessionSuccessCallback(sessionId);
                            }
                        } else {
                            if (self.joinSessionErrorCallback !== null) {
                                var failedSessionIdMatch = server_message.match(/SessionId:(.*)$/im);
                                self.joinSessionErrorCallback(failedSessionIdMatch ? failedSessionIdMatch[1] : undefined);
                            }
                        }
                    } else if (messageType === "RefreshSession") {
                        var sessionIdMatch = server_message.match(/SessionId:(.*)$/im);
                        var sId = sessionIdMatch[1];

                        var sessionInformationMatch = server_message.match(/SessionInformation:(.*)$/im);
                        // The server sends an empty SessionInformation when the session no longer exists.
                        if (!sessionInformationMatch || sessionInformationMatch[1].trim() === '') {
                            refreshFromApi(sId);
                        } else {
                            sessionRefreshed(JSON.parse(atob(sessionInformationMatch[1])));
                        }
                    } else if (messageType === "LeaveSessionResponse") {
                        var successMatch = server_message.match(/Success:(.*)$/im);
                        var success = successMatch[1];

                        var sessionIdMatch = server_message.match(/SessionId:(.*)$/im);
                        sessionId = sessionIdMatch[1];

                        var userIdMatch = server_message.match(/UserId:(.*)$/im);
                        userId = userIdMatch[1];
                        userId = userId.replace(/"/g, "");

                        if (success === "true") {

                            self.userDetailCache.removeUserToken(sessionId);

                            if (self.leaveSessionSuccessCallback !== null) {
                                self.leaveSessionSuccessCallback(sessionId, userId);
                            }
                        } else {
                            if (self.leaveSessionErrorCallback !== null) {
                                self.leaveSessionErrorCallback(sessionId, userId, field("ErrorMessage"));
                            }
                        }
                    } else if (messageType === "SubscribeSessionResponse") {
                        var successMatch = server_message.match(/Success:(.*)$/im);
                        var success = successMatch[1];

                        var sessionIdMatch = server_message.match(/SessionId:(.*)$/im);
                        var sId = sessionIdMatch[1];

                        if (success === "true") {
                            if (self.subscribeSuccessCallback != null) {
                                self.subscribeSuccessCallback(sId);
                            }

                            // The server sends no refresh after subscribing, so load the session.
                            refreshFromApi(sId);
                        } else {
                            if (self.subscribeErrorCallback != null) {
                                self.subscribeErrorCallback(sId, field("ErrorMessage"));
                            }
                        }
                    } else if (messageType === "RemoveUserFromSessionResponse") {
                        if (field("Success") === "true") {
                            if (self.removeUserSuccessCallback !== null) {
                                self.removeUserSuccessCallback(field("SessionId"), field("UserToRemoveId"));
                            }
                        } else if (self.removeUserErrorCallback !== null) {
                            self.removeUserErrorCallback(field("SessionId"), field("UserToRemoveId"), field("ErrorMessage"));
                        }
                    } else if (messageType === "SessionEndedMessage") {
                        sessionEnded(server_message.match(/SessionId:(.*)$/im)[1]);
                    } else if (messageType === "InvalidMessage") {
                        reportError(new PlanningPokerError(ErrorCodes.INVALID_MESSAGE, 'The server rejected a message'));
                    }
                }
        }
    }

    createSession(userName, {
        createSessionSuccessCallback = null,
        createSessionErrorCallback = null
    } = {}) {

        this.createSessionSuccessCallback = createSessionSuccessCallback;
        this.createSessionErrorCallback = createSessionErrorCallback;

        var message = "PP 1.0\nMessageType:NewSession\nUserName:" + userName;
        this._connection.send(message);
    }

    joinSession(sessionId, userName, isObserver, {
        joinSessionSuccessCallback = null,
        joinSessionErrorCallback = null
    } = {}) {
        this.joinSessionSuccessCallback = joinSessionSuccessCallback;
        this.joinSessionErrorCallback = joinSessionErrorCallback;

        var message = "PP 1.0\nMessageType:JoinSession\nUserName:" + userName + "\nSessionId:" + sessionId + "\nIsObserver:" + isObserver;
        this._connection.send(message);
    }
    leaveSession(sessionId, userId, {
        leaveSessionSuccessCallback = null,
        leaveSessionErrorCallback = null
    } = {}) {
        this.leaveSessionSuccessCallback = leaveSessionSuccessCallback;
        this.leaveSessionErrorCallback = leaveSessionErrorCallback;

        this._connection.onclose = function () { };

        var message = "PP 1.0\nMessageType:LeaveSessionMessage\nUserId:" + userId + "\nSessionId:" + sessionId + "\nToken:" + this.userDetailCache.getUserToken(sessionId);
        this._connection.send(message);
    }
    subscribeSession(sessionId, userId, {
        subscribeSuccessCallback = null,
        subscribeErrorCallback = null
    } = {}) {
        this.subscribeSuccessCallback = subscribeSuccessCallback;
        this.subscribeErrorCallback = subscribeErrorCallback;

        var message = "PP 1.0\nMessageType:SubscribeMessage\nUserId:" + userId + "\nSessionId:" + sessionId + "\nToken:" + this.userDetailCache.getUserToken(sessionId);
        this._connection.send(message);
    }
    castVote(sessionId, userId, userName, vote) {
        var userCache = this.userDetailCache.getUserDetail(sessionId);

        var message = "PP 1.0\nMessageType:UpdateSessionMemberMessage\nSessionId:" + sessionId + "\nUserToUpdateId:" + userId + "\nUserId:" + userId + "\nUserName:" + userName + "\nVote:" + vote + "\nIsHost:" + userCache.isHost + "\nIsObserver:" + userCache.isObserver + "\nToken:" + this.userDetailCache.getUserToken(sessionId);
        this._connection.send(message);
    }
    becomeVoter(sessionId, userId) {
        var userCache = this.userDetailCache.getUserDetail(sessionId);

        var message = "PP 1.0\nMessageType:UpdateSessionMemberMessage\nSessionId:" + sessionId + "\nUserToUpdateId:" + userId + "\nUserId:" + userId + "\nUserName:" + userCache.name + "\nVote:0\nIsHost:" + userCache.isHost + "\nIsObserver:false\nToken:" + this.userDetailCache.getUserToken(sessionId);
        this._connection.send(message);
    }
    becomeObserver(sessionId, userId) {
        var userCache = this.userDetailCache.getUserDetail(sessionId);

        var message = "PP 1.0\nMessageType:UpdateSessionMemberMessage\nSessionId:" + sessionId + "\nUserToUpdateId:" + userId + "\nUserId:" + userId + "\nUserName:" + userCache.name + "\nVote:0\nIsHost:" + userCache.isHost + "\nIsObserver:true\nToken:" + this.userDetailCache.getUserToken(sessionId);
        this._connection.send(message);
    }
    resetVote(sessionId, userId) {
        var message = "PP 1.0\nMessageType:ResetVotesMessage\nSessionId:" + sessionId + "\nUserId:" + userId + "\nToken:" + this.userDetailCache.getUserToken(sessionId);
        this._connection.send(message);
    }
    updateSessionProperties(sessionId, userId, storyPointType) {
        var message = "PP 1.0\nMessageType:UpdateSessionPropertiesMessage\nStoryPointType:" + storyPointType + "\nSessionId:" + sessionId + "\nUserId:" + userId + "\nToken:" + this.userDetailCache.getUserToken(sessionId);
        this._connection.send(message);
    }
    endSession(sessionId, userId) {
        var message = "PP 1.0\nMessageType:EndSessionMessage\nSessionId:" + sessionId + "\nUserId:" + userId + "\nToken:" + this.userDetailCache.getUserToken(sessionId);
        this._connection.send(message);
    }
    removeUserFromSession(sessionId, userId, userToRemoveId, {
        removeUserSuccessCallback = null,
        removeUserErrorCallback = null
    } = {}) {
        this.removeUserSuccessCallback = removeUserSuccessCallback;
        this.removeUserErrorCallback = removeUserErrorCallback;

        var message = "PP 1.0\nMessageType:RemoveUserFromSessionMessage\nSessionId:" + sessionId + "\nUserId:" + userId + "\nUserToRemoveId:" + userToRemoveId + "\nToken:" + this.userDetailCache.getUserToken(sessionId);
        this._connection.send(message);
    }
    close() {
        this._connection.onclose = function () { };
        this._connection.close();
    }
    // Loads a session from the REST API. Calls resultsSuccessCallback with the session, or null if it doesn't
    // exist, or errorCallback with a PlanningPokerError. Also returns the promise.
    getSessionDetails(sessionId, {
        resultsSuccessCallback = null,
        errorCallback = null
    } = {}) {
        const lookup = this.planningPokerService.getSessionDetails(sessionId);
        lookup.then(session => {
            if (resultsSuccessCallback !== null) {
                resultsSuccessCallback(session);
            }
        }, error => {
            if (errorCallback !== null) {
                errorCallback(error);
            }
        });
        return lookup;
    }
}

PlanningPokerConnection.ErrorCodes = ErrorCodes;
PlanningPokerConnection.PlanningPokerError = PlanningPokerError;